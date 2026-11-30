import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart' show TargetPlatform, defaultTargetPlatform, kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show SystemUiOverlayStyle;
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:latlong2/latlong.dart' hide Path;
import 'package:url_launcher/url_launcher.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../core/api.dart';
import '../core/i18n.dart';
import '../core/location.dart';
import '../core/models.dart';
import '../core/navigation.dart';
import '../core/services.dart';
import '../ui/glass.dart';
import '../ui/metro_icon.dart';
import '../ui/theme.dart';
import '../widgets/city_camera_view.dart';
import '../widgets/forms.dart';
import '../widgets/metro_progress.dart';
import '../widgets/quick_place_editor.dart';
import '../widgets/trt_map.dart';

enum MapMode { explore, directions, navigate }

class LiveMapScreen extends StatefulWidget {
  const LiveMapScreen({super.key, required this.navigating});
  final ValueNotifier<bool> navigating;
  @override
  State<LiveMapScreen> createState() => LiveMapScreenState();
}

class LiveMapScreenState extends State<LiveMapScreen> {
  final _map = MapController();
  final Map<String, Report> _reports = {};
  String? _bbox;
  MapMode _mode = MapMode.explore;
  bool _panelOpen = false;
  // direction A: dragging, zooming or tapping the map tucks the panel down to the search row; touching it brings it back
  bool _mapActive = false;
  bool _follow = false;

  LatLng? _from; // null = my location
  String _fromText = '';
  LatLng? _to;
  String _toText = '';
  String _profile = 'motorbike';
  PlanResult? _plan;
  int _selected = 0;
  bool _routing = false;

  RouteTracker? _tracker;
  NavProgress? _progress;
  Report? _focus;
  DateTime _lastReroute = DateTime.fromMillisecondsSinceEpoch(0);
  bool _rerouting = false; // one reroute at a time: a second request on top of a slow one only piles up
  LatLng? _lastPanelPos;

  final _subs = <StreamSubscription<dynamic>>[];
  Timer? _resync;
  FlutterTts? _tts;
  bool? _ttsHasVi; // whether this device can say Vietnamese itself (checked once)
  AudioPlayer? _voicePlayer; // plays the server's Vietnamese recording when it cannot
  late Services _services;
  bool _ready = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_ready) return;
    _ready = true;
    _services = ServicesScope.of(context);
    final rt = _services.realtime;
    _subs.addAll([
      rt.upserts.listen((r) => setState(() => r.status == 'active' ? _reports[r.id] = r : _reports.remove(r.id))),
      rt.removals.listen((r) => setState(() => _reports.remove(r.id))),
      rt.reroute.listen((_) {
        if (_mode == MapMode.navigate) _reroute(hazard: true);
      }),
      rt.reviewed.listen(_onReviewed),
    ]);
    _services.location.fix.addListener(_onFix);
    _services.location.start();
    // Safety net against missed realtime events: full resync every 60 s.
    _resync = Timer.periodic(const Duration(seconds: 60), (_) => _loadReports());
    // Light start: metro / bus lines join once the map is up, not during the first frames.
    Future<void>.delayed(const Duration(milliseconds: 1800), () {
      if (mounted) _loadTransit();
    });
    _services.config.addListener(_onConfig);
    // the cameras from the last copy at once, then the fresh list
    try {
      final copy = _services.settings.cityCamerasCopy;
      if (copy != null) _cityCams = cityCamerasFromJson(jsonDecode(copy) as Map);
    } catch (_) {/* an older format */}
    _loadCityCameras();
    try {
      _tts = FlutterTts();
    } catch (_) {
      _tts = null; // platform without TTS backend
    }
  }

  @override
  void dispose() {
    for (final s in _subs) {
      s.cancel();
    }
    _resync?.cancel();
    _navRefresh?.cancel();
    _reportsDebounce?.cancel();
    _streetDebounce?.cancel();
    _voicePlayer?.dispose();
    _highlightTimer?.cancel();
    _services.location.fix.removeListener(_onFix);
    _services.config.removeListener(_onConfig);
    WakelockPlus.disable();
    super.dispose();
  }

  Fix? get _fix => _services.location.fix.value;
  LatLng? get _me => _fix?.point;

  void _onFix() {
    final f = _fix;
    if (f == null) return;
    _services.realtime.sendLocation(f.point.latitude, f.point.longitude, f.speed, f.heading);
    if (_mode == MapMode.navigate && _tracker != null) {
      final p = _tracker!.update(f.point, f.accuracy);
      setState(() => _progress = p);
      if (_services.settings.voice) {
        final phrase = _tracker!.prompt(p, _services.settings.lang);
        if (phrase != null) _speak(phrase);
      }
      if (p.offRoute) _reroute();
      // speed / red-light camera ahead: one spoken warning per camera, ~300 m before it
      final cam = _cameraAhead();
      if (cam != null && cam.$2 <= 320 && _warnedCams.add(cam.$1.id) && _services.settings.voice) {
        final s = _services.settings.s;
        _speak('${_camLabel(s, cam.$1.kind)}${cam.$1.maxspeed != null ? ', ${s.t('camLimit').replaceAll('{n}', '${cam.$1.maxspeed}')}' : ''}');
      }
      if (p.arrived) {
        toast(context, _services.settings.s.t('arrived'));
        stopNav();
      }
    } else {
      // Outside navigation the position dot updates on its own (TrtMap.userListenable);
      // the panel (distances to alerts) only needs a rebuild after moving ~30 m.
      final last = _lastPanelPos;
      if (last == null || const Distance().as(LengthUnit.Meter, last, f.point) > 30) {
        _lastPanelPos = f.point;
        setState(() {});
      }
    }
    if (_follow) {
      _map.move(_progress?.snapped ?? f.point, _mode == MapMode.navigate ? 17.5 : _map.camera.zoom);
    }
  }

  /// Can the device's speech engine say Vietnamese? Samsung's own engine and many others cannot, and then reads
  /// Vietnamese text with an English accent. On Android, Google's engine is tried when the default one has no Vietnamese.
  Future<bool> _deviceSpeaksVi() async {
    final known = _ttsHasVi;
    if (known != null) return known;
    final tts = _tts;
    var ok = false;
    if (tts != null) {
      try {
        ok = await tts.isLanguageAvailable('vi-VN') == true;
        if (!ok && !kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
          final engines = ((await tts.getEngines) as List?)?.map((e) => '$e').toList() ?? const <String>[];
          if (engines.contains('com.google.android.tts')) {
            await tts.setEngine('com.google.android.tts');
            ok = await tts.isLanguageAvailable('vi-VN') == true;
          }
        }
      } catch (_) {
        ok = false;
      }
    }
    return _ttsHasVi = ok;
  }

  /// Says [text]: with the device's voice when it speaks the language, otherwise (Vietnamese on a device without a
  /// Vietnamese voice) the server's recording (/api/tts); the device's voice is the last resort.
  Future<void> _speak(String text) async {
    final vi = _services.settings.lang == 'vi';
    final spoken = vi ? text.replaceAll('km/h', 'ki lô mét một giờ') : text;
    try {
      await _voicePlayer?.stop();
      await _tts?.stop();
    } catch (_) {}
    if (vi && !await _deviceSpeaksVi()) {
      try {
        final player = _voicePlayer ??= AudioPlayer();
        await player.play(UrlSource('${_services.api.base}/api/tts?lang=vi&q=${Uri.encodeQueryComponent(spoken)}'));
        return;
      } catch (_) {
        // offline: fall back to the device's voice
      }
    }
    try {
      await _tts?.setLanguage(vi ? 'vi-VN' : 'en-US');
      await _tts?.speak(spoken);
    } catch (_) {
      // TTS unavailable on this platform
    }
  }

  Future<void> _loadReports() async {
    final b = _bbox;
    if (b == null) return;
    try {
      final list = await _services.api.reports(b);
      if (!mounted) return;
      setState(() {
        _reports
          ..clear()
          ..addEntries(list.map((r) => MapEntry(r.id, r)));
      });
    } catch (_) {
      // offline: keep last known data
    }
  }

  void _onMoved(String bbox) {
    _bbox = bbox;
    _services.realtime.setViewport(bbox);
    // a few quick pans in a row load the reports once, not once per pan (each load rebuilds the screen)
    _reportsDebounce?.cancel();
    _reportsDebounce = Timer(const Duration(milliseconds: 250), _loadReports);
    _streetDebounce?.cancel();
    _streetDebounce = Timer(const Duration(milliseconds: 400), _loadStreetLayers);
  }

  Timer? _reportsDebounce;

  // Street zoom: bus stops (when buses are on) and speed-limit signs of the area in view.
  Timer? _streetDebounce;
  List<TransitStop> _busStops = const [];
  List<SpeedSign> _signs = const [];
  Future<void> _loadStreetLayers() async {
    final z = _map.camera.zoom.round();
    if (z != _cityCamsZ) setState(() => _cityCamsZ = z);
    final b = _bbox;
    final st = _services.settings;
    final street = b != null && _map.camera.zoom >= 15 && _mode != MapMode.navigate;
    if (!street || !st.showBus) {
      if (_busStops.isNotEmpty) setState(() => _busStops = const []);
    } else {
      _services.api.transitStops(b).then((r) {
        if (mounted && b == _bbox) setState(() => _busStops = r);
      }).catchError((_) {});
    }
    if (!street || !st.showSigns) {
      if (_signs.isNotEmpty) setState(() => _signs = const []);
    } else {
      _services.api.speedSigns(b).then((r) {
        if (mounted && b == _bbox) setState(() => _signs = r);
      }).catchError((_) {});
    }
  }

  Future<void> _infoSheet(String title, List<Widget> children) => showGlassSheet<void>(
        context,
        title: title,
        builder: (_) => Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: children),
      );

  void _openLine(TransitLine l) {
    final s = _services.settings.s;
    _infoSheet('${s.t('transitLine')} ${l.ref.isNotEmpty ? l.ref : ''}'.trim(), [
      Text(l.name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
      if (metroStatusNames[l.status] case final st?)
        Padding(
          padding: const EdgeInsets.only(top: 6),
          child: Text(_services.settings.lang == 'vi' ? st.$1 : st.$2, style: TextStyle(fontWeight: FontWeight.w700, color: l.colour ?? TrtMap.metroColour)),
        ),
      if (l.from != null || l.to != null)
        Padding(padding: const EdgeInsets.only(top: 6), child: Text('${l.from ?? '?'} → ${l.to ?? '?'}', style: const TextStyle(fontSize: 15))),
    ]);
  }

  void _openStop(TransitStop st) {
    final s = _services.settings.s;
    _infoSheet(st.name.isNotEmpty ? st.name : '—', [
      Text(st.mode == 'bus' ? s.t('transitStop') : s.t('transitStation'), style: TextStyle(color: Theme.of(context).hintColor)),
      const SizedBox(height: 8),
      Wrap(spacing: 6, runSpacing: 6, children: [
        for (final l in st.lines)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(color: st.mode == 'bus' ? const Color(0xFF0284C7) : TrtMap.metroColour, borderRadius: BorderRadius.circular(6)),
            child: Text(l, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
          ),
      ]),
    ]);
  }

  void _openSign(SpeedSign sg) {
    final s = _services.settings.s;
    _infoSheet(s.t('signLimit').replaceAll('{n}', '${sg.limit}'), [
      Row(children: [
        SpeedSignBadge(limit: sg.limit, size: 48),
        const SizedBox(width: 12),
        Expanded(child: Text(sg.road ?? '', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700))),
      ]),
      const SizedBox(height: 8),
      Text(s.t('signSource'), style: TextStyle(color: Theme.of(context).hintColor)),
    ]);
  }

  // The city's traffic cameras: the list loads once a visit; icons once a district fills the view. Moderators can
  // turn the layer off for everyone (config.cityCameras, re-read every 10 minutes).
  ({String viewer, List<CityCamera> cameras})? _cityCams;
  bool _cityCamsBusy = false;
  bool _cityCamsFresh = false;
  int _cityCamsZ = 13;
  List<CityCamera> _cityCamsThin = const [];
  List<CityCamera>? _cityCamsThinOf;
  int _cityCamsThinZ = -1;
  void _loadCityCameras() {
    if (_cityCamsFresh || _cityCamsBusy || _services.config.value?.cityCameras != true || !_services.settings.showCityCameras) return;
    _cityCamsBusy = true;
    _services.api.cityCamerasJson().then((j) {
      _cityCamsFresh = true;
      _services.settings.cityCamerasCopy = jsonEncode(j);
      if (mounted) setState(() => _cityCams = cityCamerasFromJson(j));
    }).catchError((_) {}).whenComplete(() => _cityCamsBusy = false);
  }

  void _onConfig() {
    if (!mounted) return;
    setState(() {});
    _loadCityCameras();
  }

  // At city zoom one camera per cell of the screen, so the icons never pile up over the metro; all of them from neighbourhood zoom.
  List<CityCamera> get _cityCamsOnMap {
    final all = _cityCams?.cameras;
    if (all == null || _mode == MapMode.navigate || _cityCamsZ < 12 || !_services.settings.showCityCameras || _services.config.value?.cityCameras != true) return const [];
    if (_cityCamsZ >= 14) return all;
    if (!identical(_cityCamsThinOf, all) || _cityCamsThinZ != _cityCamsZ) {
      _cityCamsThinOf = all;
      _cityCamsThinZ = _cityCamsZ;
      final cell = _cityCamsZ == 13 ? 32 : 40;
      const crs = Epsg3857();
      final seen = <String>{};
      _cityCamsThin = [
        for (final c in all)
          if (seen.add(() {
            final p = crs.latLngToPoint(c.point, _cityCamsZ.toDouble());
            return '${p.x ~/ cell},${p.y ~/ cell}';
          }()))
            c,
      ];
    }
    return _cityCamsThin;
  }

  void _openCityCamera(CityCamera c) {
    final s = _services.settings.s;
    final url = '${_cityCams?.viewer ?? ''}${c.id}';
    _infoSheet(c.name, [
      CityCameraView(url: url, waiting: s.t('cityCamWait'), failed: s.t('cityCamFail')),
      const SizedBox(height: 10),
      Text(s.t('cityCamNote'), style: TextStyle(color: Theme.of(context).hintColor, fontSize: 13)),
      TextButton.icon(
        icon: const Icon(Icons.open_in_new_rounded, size: 16),
        label: Text(s.t('cityCamOpen')),
        onPressed: () => launchUrl(Uri.parse(url), mode: LaunchMode.inAppBrowserView),
      ),
    ]);
  }


  // Public transport: each mode downloaded once, when first switched on.
  final _transit = <String, ({List<TransitLine> lines, List<TransitStop> stops})>{};
  void _loadTransit() {
    final st = _services.settings;
    for (final (key, on, modes) in [('metro', st.showMetro, ['metro', 'rail']), ('bus', st.showBus, ['bus'])]) {
      if (!on || _transit.containsKey(key)) continue;
      _transit[key] = (lines: const [], stops: const []);
      _services.api.transit(modes).then((r) {
        if (mounted) setState(() => _transit[key] = r);
      }).catchError((_) {
        _transit.remove(key);
      });
    }
  }

  // The lists handed to the map keep their identity while nothing changed: the map then keeps its layers instead of
  // projecting every bus and metro point again on each rebuild of this screen (see TrtMap).
  (Object?, Object?, List<TransitLine>, List<TransitStop>)? _transitMemo;
  void _transitLists() {
    final bus = _services.settings.showBus ? _transit['bus'] : null, metro = _services.settings.showMetro ? _transit['metro'] : null;
    final m = _transitMemo;
    if (m != null && identical(m.$1, bus) && identical(m.$2, metro)) return;
    _transitMemo = (bus, metro, [...?bus?.lines, ...?metro?.lines], [...?metro?.stops]);
  }

  List<TransitLine> get _transitLines {
    _transitLists();
    return _transitMemo!.$3;
  }

  List<TransitStop> get _transitStops {
    _transitLists();
    return _transitMemo!.$4;
  }

  // the reports as one list, rebuilt only when one of them was added, replaced or removed
  List<Report> _reportList = const [];
  int _reportSig = 0;
  List<Report> get _reportsOnMap {
    final sig = Object.hash(_reports.length, Object.hashAll(_reports.values.map(identityHashCode)));
    if (sig != _reportSig) {
      _reportSig = sig;
      _reportList = _reports.values.toList(growable: false);
    }
    return _reportList;
  }

    final _warnedCams = <String>{};
  Timer? _navRefresh;

  // ---------------- routing ----------------
  Future<void> _computeRoute({bool fit = true}) async {
    final dest = _to;
    if (dest == null) return;
    setState(() => _routing = true);
    try {
      var origin = _from ?? _me;
      if (origin == null) {
        // Starting from "my location" without a fix yet: ask for it instead of silently doing nothing.
        final loc = _services.location;
        if (await loc.start()) origin = (await loc.firstFix())?.point;
        if (!mounted) return;
        if (origin == null) {
          _locationHelp();
          return;
        }
      }
      final res = await _services.api.route(origin, dest, _profile);
      if (!mounted) return;
      setState(() {
        _plan = res;
        _selected = res.routes.isEmpty ? 0 : res.recommendedIndex.clamp(0, res.routes.length - 1);
      });
      if (res.routes.isEmpty) {
        toast(context, _services.settings.s.t('noRoute'), error: true);
      } else if (fit) {
        _fitRoute(res.routes[_selected]);
      }
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message, error: true);
    } catch (_) {
      if (mounted) toast(context, _services.settings.s.t('networkError'), error: true);
    } finally {
      if (mounted) setState(() => _routing = false);
    }
  }

  // A line picked in the metro progress panel: the metro layer comes on and the map frames the line, which glows for a
  // few seconds. Lines with no alignment on the open map (OpenStreetMap) say so instead.
  List<List<LatLng>> _highlight = const [];
  Color? _highlightColour;
  Timer? _highlightTimer;
  Future<void> _showMetroLine(String projectId, Color colour) async {
    final s = _services.settings.s;
    try {
      var metro = _transit['metro'];
      if (metro == null || metro.lines.isEmpty) {
        metro = await _services.api.transit(['metro', 'rail']);
        _transit['metro'] = metro;
      }
      final segs = [for (final l in metro.lines) if (l.project == projectId) ...l.segs];
      if (!mounted) return;
      if (segs.isEmpty) {
        toast(context, s.vi ? 'Tuyến này chưa có hướng tuyến trên bản đồ mở (OpenStreetMap), nên chưa vẽ được.' : 'This line has no alignment on the open map (OpenStreetMap) yet.');
        return;
      }
      if (!_services.settings.showMetro) _services.settings.showMetro = true;
      final wide = MediaQuery.of(context).size.width >= 900;
      _map.fitCamera(CameraFit.bounds(
        bounds: LatLngBounds.fromPoints([for (final seg in segs) ...seg]),
        padding: wide ? const EdgeInsets.fromLTRB(440, 100, 60, 120) : const EdgeInsets.fromLTRB(30, 110, 30, 300),
        maxZoom: 15,
      ));
      setState(() {
        _highlight = segs;
        _highlightColour = colour;
      });
      _highlightTimer?.cancel();
      _highlightTimer = Timer(const Duration(milliseconds: 3600), () {
        if (mounted) setState(() => _highlight = const []);
      });
    } catch (_) {
      if (mounted) toast(context, s.t('networkError'));
    }
  }

  void _fitRoute(PlannedRoute r) {
    final wide = MediaQuery.of(context).size.width >= 900;
    _map.fitCamera(CameraFit.bounds(
      bounds: LatLngBounds.fromPoints(r.geometry),
      padding: wide ? const EdgeInsets.fromLTRB(440, 100, 60, 120) : const EdgeInsets.fromLTRB(30, 110, 30, 380),
      maxZoom: 17,
    ));
  }

  /// The automatic check of my own report finished: tell the sender right away.
  void _onReviewed(Map<String, dynamic> d) {
    if (!mounted) return;
    final s = _services.settings.s;
    final r = Report.fromJson(d);
    final title = r.titleFor(s.lang);
    final reasons = ((s.vi ? d['reasons'] : (d['reasons_en'] as List?)?.isNotEmpty == true ? d['reasons_en'] : d['reasons']) as List?) ?? const [];
    if (r.status == 'active') {
      setState(() => _reports[r.id] = r);
      toast(context, s.vi ? 'Báo cáo "$title" đã được duyệt và hiện trên bản đồ.' : 'Your report "$title" was approved and is on the map.');
    } else if (r.status == 'rejected') {
      final why = reasons.isNotEmpty ? ': ${reasons.first}' : '';
      toast(context, s.vi ? 'Báo cáo "$title" không được đăng$why' : 'Your report "$title" was not published$why', error: true);
    } else {
      toast(context, s.vi ? 'AI chưa chắc chắn về "$title" – đã chuyển người duyệt xem ngay.' : 'AI was not sure about "$title" – a moderator will look at it now.');
    }
  }

  Future<void> _reroute({bool hazard = false}) async {
    final me = _me;
    if (me == null || _to == null || _rerouting || DateTime.now().difference(_lastReroute).inSeconds < 4) return;
    _rerouting = true;
    _lastReroute = DateTime.now();
    final s = _services.settings.s;
    toast(context, hazard ? s.t('rerouteHazard') : s.t('offRoute'));
    try {
      final res = await _services.api.route(me, _to!, _profile, alternatives: 1);
      if (!mounted || res.routes.isEmpty) return;
      final r = res.routes[res.recommendedIndex];
      setState(() {
        _plan = res;
        _selected = res.recommendedIndex;
        _tracker = RouteTracker(r);
      });
      _services.realtime.startNav(r.id);
    } catch (_) {
      // keep the current route if rerouting fails; the next off-route check tries again after 4 s
    } finally {
      _rerouting = false;
      _lastReroute = DateTime.now();
    }
  }

  /// Next camera on the route within 400 m, with the distance to it.
  (Camera, double)? _cameraAhead() {
    final t = _tracker;
    final p = _progress;
    if (t == null || p == null) return null;
    final travelled = (t.route.distance - p.remainingDistance).clamp(0, double.infinity);
    for (final c in t.route.cameras) {
      final d = c.at - travelled;
      if (d >= -10) return d <= 400 ? (c, d < 0 ? 0 : d) : null;
    }
    return null;
  }

  String _camLabel(S s, String kind) => kind == 'speed' ? s.t('camSpeed') : kind == 'red_light' ? s.t('camRedLight') : s.t('camTraffic');

  /// While navigating, the route (traffic colours, time, cameras) is refreshed every 2 minutes.
  Future<void> _refreshNavRoute() async {
    final me = _me;
    if (_mode != MapMode.navigate || me == null || _to == null) return;
    try {
      final res = await _services.api.route(me, _to!, _profile);
      if (!mounted || _mode != MapMode.navigate || res.routes.isEmpty) return;
      final r = res.routes[res.recommendedIndex];
      setState(() {
        _plan = res;
        _selected = res.recommendedIndex;
        _tracker = RouteTracker(r);
      });
      _services.realtime.startNav(r.id);
      _onFix();
    } catch (_) {
      // keep the current route
    }
  }

  Future<void> startNav() async {
    final routes = _plan?.routes ?? const <PlannedRoute>[];
    if (routes.isEmpty) return;
    final r = routes[_selected.clamp(0, routes.length - 1)];
    if (_me == null) {
      // navigation follows the live position: get one first (asks for permission if needed)
      final loc = _services.location;
      if (await loc.start()) await loc.firstFix();
      if (!mounted) return;
      if (_me == null) return _locationHelp();
    }
    if (_mode == MapMode.navigate) return;
    _services.realtime.startNav(r.id);
    WakelockPlus.enable();
    setState(() {
      _tracker = RouteTracker(r);
      _mode = MapMode.navigate;
      _follow = true;
      _panelOpen = false;
    });
    widget.navigating.value = true;
    _warnedCams.clear();
    _navRefresh?.cancel();
    _navRefresh = Timer.periodic(const Duration(minutes: 2), (_) => _refreshNavRoute());
    _onFix();
  }

  void stopNav() {
    _navRefresh?.cancel();
    _services.realtime.stopNav();
    WakelockPlus.disable();
    try {
      _tts?.stop();
      _voicePlayer?.stop();
    } catch (_) {}
    setState(() {
      _mode = MapMode.directions;
      _tracker = null;
      _progress = null;
      _follow = false;
      _panelOpen = true;
    });
    widget.navigating.value = false;
  }

  void openDirections({LatLng? to, String? toText}) {
    setState(() {
      _mode = MapMode.directions;
      _panelOpen = true;
      if (to != null) {
        _to = to;
        _toText = toText ?? '';
      }
    });
    _computeRoute();
  }

  /// Called by the shell's round report button.
  void openReport([LatLng? at]) {
    final s = _services.settings.s;
    final loc = at ?? _me ?? _map.camera.center;
    showGlassSheet<void>(
      context,
      title: s.t('reportTitle'),
      builder: (ctx) => ReportForm(location: loc, reporterPos: _me, onDone: (_) => Navigator.of(ctx).pop()),
    );
  }

  Future<void> _locate() async {
    var me = _me;
    if (me == null) {
      final loc = _services.location;
      // Asks for permission if needed, then waits a moment for the first fix.
      if (await loc.start()) me = (await loc.firstFix())?.point;
      if (!mounted) return;
      if (me == null) return _locationHelp();
    }
    _map.move(me, 16.5);
    setState(() => _follow = _mode == MapMode.navigate);
  }

  /// Why there is no position and a button to the right settings page.
  void _locationHelp() {
    final s = _services.settings.s;
    final loc = _services.location;
    final err = loc.error.value;
    final text = switch (err) {
      'disabled' => s.t('geoHelpServices'),
      'deniedForever' => s.t('geoHelpForever'),
      'denied' => s.t('geoHelpDeniedApp'),
      _ => s.t('geoHelpSignal'),
    };
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        icon: const Icon(Icons.location_off_rounded),
        title: Text(s.t('geoHelpTitle')),
        content: Text(text),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: Text(s.t('cancel'))),
          if (err == 'disabled' || err == 'deniedForever')
            FilledButton(
              onPressed: () {
                Navigator.pop(ctx);
                loc.openSettings();
              },
              child: Text(s.t('geoOpenSettings')),
            )
          else
            FilledButton(
              onPressed: () {
                Navigator.pop(ctx);
                _locate();
              },
              child: Text(s.t('geoTryAgain')),
            ),
        ],
      ),
    );
  }

  // ---------------- UI ----------------
  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    final s = services.settings.s;
    final cfg = services.config.value;
    final wide = MediaQuery.of(context).size.width >= 900;
    final pad = MediaQuery.of(context).padding;
    final kb = MediaQuery.viewInsetsOf(context).bottom;
    final reports = _reportsOnMap;

    return Stack(
      children: [
        Positioned.fill(
          child: TrtMap(
            controller: _map,
            center: cfg?.center ?? const LatLng(10.7769, 106.7009),
            reports: reports,
            // enforcement cameras of the route, announced while navigating
            cameras: _mode == MapMode.navigate ? (_tracker?.route.cameras ?? const []) : const [],
            transitLines: _mode == MapMode.navigate ? const [] : _transitLines,
            highlight: _mode == MapMode.navigate ? const [] : _highlight,
            highlightColour: _highlightColour,
            transitStops: _mode == MapMode.navigate ? const [] : _transitStops,
            busStops: _mode == MapMode.navigate ? const [] : _busStops,
            speedSigns: _mode == MapMode.navigate ? const [] : _signs,
            cityCameras: _cityCamsOnMap,
            cityCameraIconsBig: _cityCamsZ >= 14,
            onCityCameraTap: _mode == MapMode.navigate ? null : _openCityCamera,
            onLineTap: _mode == MapMode.navigate ? null : _openLine,
            onStopTap: _mode == MapMode.navigate ? null : _openStop,
            onSignTap: _mode == MapMode.navigate ? null : _openSign,
            overlays: [
              for (final o in cfg?.trafficLayers ?? const <TrafficOverlayInfo>[])
                if (services.settings.trafficOverlayOn(o.id)) o,
            ],
            routes: _mode == MapMode.explore ? const [] : (_plan?.routes ?? const []),
            selectedRoute: _selected,
            navigating: _mode == MapMode.navigate,
            user: _mode == MapMode.navigate ? _fix : null,
            userListenable: _mode == MapMode.navigate ? null : _services.location.fix,
            userOverride: _progress?.snapped,
            from: _mode == MapMode.directions ? (_from ?? _me) : null,
            to: _mode == MapMode.explore ? null : _to,
            onMoved: _onMoved,
            onUserGesture: () {
              if (_mode == MapMode.navigate) return;
              if (_follow || !_mapActive || _panelOpen) {
                setState(() {
                  _follow = false;
                  _mapActive = true;
                  _panelOpen = false;
                });
              }
            },
            onReportTap: (r) => setState(() => _focus = r),
            onLongPress: (p) => _showPointMenu(p),
          ),
        ),
        if (_mode != MapMode.navigate) _topBar(s, pad),
        if (_mode != MapMode.navigate && (cfg?.trafficLayers ?? const <TrafficOverlayInfo>[]).any((o) => services.settings.trafficOverlayOn(o.id)))
          Positioned(
            top: pad.top + kTopBarHeight + 8,
            left: wide ? 424 : 12,
            right: wide ? null : 12,
            child: Align(
                alignment: wide ? Alignment.centerLeft : Alignment.center, child: _TrafficLegend(s: s)),
          ),
        if (_mode == MapMode.navigate && _tracker != null) ..._navOverlay(s, pad),
        if (_mode != MapMode.navigate)
          if (wide)
            Positioned(left: 12, width: 400, top: pad.top + kTopBarHeight + 12, child: _panel(s, wide))
          else
            Positioned(
              left: 0,
              right: 0,
              // on the tab bar, or on the keyboard while typing (the tab bar hides then)
              bottom: kb > 0 ? kb : pad.bottom + kTabBarHeight,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  // the map buttons ride on the panel, and step aside whenever it, a report card or the keyboard needs the room
                  if (kb == 0 && !_panelOpen && _mode == MapMode.explore && _focus == null)
                    Padding(padding: const EdgeInsets.fromLTRB(0, 0, 12, 12), child: _mapButtons(s)),
                  SizedBox(width: double.infinity, child: _panel(s, wide)),
                ],
              ),
            ),
        if (wide || _mode == MapMode.navigate)
          Positioned(
            right: 12,
            bottom: pad.bottom + (_mode == MapMode.navigate ? 104 : kTabBarHeight + 16),
            child: _mapButtons(s),
          ),
        if (_focus != null)
          Positioned(
            left: wide ? 424 : 0,
            right: wide ? null : 0,
            width: wide ? 380 : null,
            bottom: pad.bottom + (_mode == MapMode.navigate ? 88 : kTabBarHeight) + (wide ? 12 : 0),
            child: () {
              final card = ReportCard(
                report: _reports[_focus!.id] ?? _focus!,
                myPos: _me,
                onClose: () => setState(() => _focus = null),
                onUpdated: (r) => setState(() {
                  r.status == 'active' ? _reports[r.id] = r : _reports.remove(r.id);
                  _focus = r.status == 'active' ? r : null;
                }),
              );
              return wide ? Glass(child: card) : DockedSheet(child: card);
            }(),
          ),
      ],
    );
  }

  /// The map's buttons: one card, a hairline between them.
  Widget _mapButtons(S s) {
    final line = Divider(height: 1, thickness: 1, color: Theme.of(context).colorScheme.outlineVariant);
    return Glass(
      radius: Radii.fab,
      child: SizedBox(
        width: 48,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (_mode != MapMode.navigate) ...[
              GlassIconButton(
                glyph: const MetroProgressIcon(size: 24),
                tooltip: s.vi ? 'Tiến độ các tuyến metro' : 'Metro construction progress',
                onPressed: () => showGlassSheet<void>(context,
                    title: s.vi ? 'Tiến độ các tuyến metro' : 'Metro construction progress', builder: (_) => MetroProgress(onShow: _showMetroLine)),
              ),
              line,
            ],
            GlassIconButton(icon: Icons.layers_rounded, tooltip: s.t('mapSource'), onPressed: _showLayers),
            line,
            GlassIconButton(icon: Icons.my_location_rounded, tooltip: s.t('myLocation'), onPressed: _locate, active: _follow),
            if (_mode != MapMode.navigate) ...[
              line,
              GlassIconButton(
                icon: Icons.forum_rounded,
                tooltip: s.t('feedback'),
                onPressed: () => showGlassSheet<void>(context,
                    title: s.t('feedback'), builder: (ctx) => FeedbackForm(at: _me, onDone: () => Navigator.of(ctx).pop())),
              ),
            ],
          ],
        ),
      ),
    );
  }

  /// Docked to the top edge, behind the status bar.
  Widget _topBar(S s, EdgeInsets pad) {
    final cs = Theme.of(context).colorScheme;
    return Positioned(
      top: 0,
      left: 0,
      right: 0,
      child: DecoratedBox(
        decoration: BoxDecoration(color: cs.surface, border: Border(bottom: BorderSide(color: cs.outlineVariant))),
        child: Padding(
          padding: EdgeInsets.fromLTRB(12, pad.top, 12, 0),
          child: SizedBox(
            height: kTopBarHeight,
            child: Row(
              children: [
                const _Logo(),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Text('HLSG', maxLines: 1, style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17, letterSpacing: -0.3, height: 1.2)),
                      Text(s.t('appTagline'), maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 11.5, color: Theme.of(context).hintColor)),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _openPanel() {
    if ((!_panelOpen || _mapActive) && mounted) {
      setState(() {
        _panelOpen = true;
        _mapActive = false;
      });
    }
  }

  Widget _panel(S s, bool wide) {
    final mq = MediaQuery.of(context);
    final kb = mq.viewInsets.bottom;
    // While typing the panel opens and takes the room left above the keyboard, so the field and its results stay visible.
    var maxH = wide ? mq.size.height * 0.78 : (_panelOpen || kb > 0 ? mq.size.height * 0.62 : (_mapActive ? 140.0 : math.max(mq.size.height * 0.2, 260.0)));
    if (kb > 0) maxH = math.max(140.0, mq.size.height - kb - mq.padding.top - (wide ? 100 : 24));
    final body = AnimatedSize(
      duration: const Duration(milliseconds: 220),
      curve: Curves.easeOutCubic,
      alignment: Alignment.bottomCenter,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: maxH),
        child: SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(16, wide ? 14 : 4, 16, wide ? 14 : 8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (!wide)
                Center(
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => setState(() => _panelOpen = !_panelOpen),
                    onVerticalDragEnd: (d) => setState(() => _panelOpen = (d.primaryVelocity ?? 0) < 0),
                    child: const Padding(
                      padding: EdgeInsets.symmetric(vertical: 8, horizontal: 48),
                      child: SheetGrip(),
                    ),
                  ),
                ),
              if (_mode == MapMode.explore) ..._explorePanel(s, wide) else ..._directionsPanel(s),
            ],
          ),
        ),
      ),
    );
    final panel = wide ? Glass(radius: Radii.sheet, child: body) : DockedSheet(child: body);
    // a touch on the panel brings back what handling the map tucked away
    return Listener(onPointerDown: (_) => _mapActive ? setState(() => _mapActive = false) : null, child: panel);
  }

  /// "Đi nhanh" (direction A): Home and School are saved on this device (the first tap saves where the map is, a long
  /// press forgets it), Airport opens directions to Tân Sơn Nhất, Report opens the report form.
  Widget _quickPlaces(S s) {
    final st = _services.settings;
    Widget tile(String label, String sub, IconData icon, Color bg, Color fg, VoidCallback onTap, [VoidCallback? onLong]) => Expanded(
          child: InkWell(
            borderRadius: BorderRadius.circular(Radii.card),
            onTap: onTap,
            onLongPress: onLong,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Container(
                  width: 54,
                  height: 54,
                  decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
                  child: Icon(icon, color: fg, size: 26),
                ),
                const SizedBox(height: 6),
                Text(label, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13.5)),
                Text(sub,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 12, color: Theme.of(context).hintColor)),
              ]),
            ),
          ),
        );
    Widget own(String key, String label, IconData icon, Color bg, Color fg) {
      final saved = st.quickPlace(key);
      final sub = saved == null ? s.t('quickAdd') : (saved.name.isNotEmpty ? saved.name : s.t('quickSaved'));
      return tile(label, sub, icon, bg, fg, () {
        if (saved == null) {
          _editQuickPlace(key);
          return;
        }
        openDirections(to: saved.point, toText: saved.name.isNotEmpty ? saved.name : label);
      }, () => _editQuickPlace(key));
    }

    final dark = Theme.of(context).brightness == Brightness.dark;
    final cs = Theme.of(context).colorScheme;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(4, 10, 4, 6),
        child: Row(children: [
          Expanded(
            child: Text(s.t('quickGo'), style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: Theme.of(context).hintColor)),
          ),
          InkWell(
            borderRadius: BorderRadius.circular(8),
            onTap: () => _editQuickPlace(st.quickPlace('home') != null || st.quickPlace('school') == null ? 'home' : 'school'),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
              child: Text(s.t('quickEdit'),
                  style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: Theme.of(context).colorScheme.primary)),
            ),
          ),
        ]),
      ),
      Row(children: [
        own('home', s.t('quickHome'), Icons.home_rounded, dark ? const Color(0x2E6087FF) : const Color(0xFFE8EEFF),
            dark ? const Color(0xFF9DB4FF) : const Color(0xFF2F5BD8)),
        own('school', s.t('quickSchool'), Icons.school_rounded, dark ? const Color(0x2EF5A524) : const Color(0xFFFFF1D6),
            dark ? const Color(0xFFFFC46B) : const Color(0xFFB45309)),
        tile(s.t('quickAirport'), 'Tân Sơn Nhất', Icons.flight_rounded, cs.primary.withValues(alpha: 0.14), cs.primary,
            () => openDirections(to: const LatLng(10.8148, 106.6636), toText: s.t('quickAirportName'))),
        tile(s.t('report'), s.t('quickReportSub'), Icons.add_rounded, cs.surfaceContainer, cs.onSurface, () => openReport()),
      ]),
    ]);
  }

  /// Opens the Home / School editor; the tiles show the new name when it closes.
  Future<void> _editQuickPlace(String key) async {
    await showGlassSheet<void>(context,
        title: _services.settings.s.t('quickEditTitle'),
        builder: (_) => QuickPlaceEditor(initialKey: key, here: _map.camera.center, me: _me));
    if (mounted) setState(() {});
  }

  List<Widget> _explorePanel(S s, bool wide) {
    final me = _me;
    final list = _reports.values.toList();
    // Phone, closed: the search and the count, never a row cut in half. The list comes with the open panel.
    final listShown = (wide && !_mapActive) || _panelOpen || MediaQuery.viewInsetsOf(context).bottom > 0;
    if (me != null) {
      const d = Distance();
      list.sort((a, b) => d.as(LengthUnit.Meter, me, a.point).compareTo(d.as(LengthUnit.Meter, me, b.point)));
    }
    return [
      Row(
        crossAxisAlignment: CrossAxisAlignment.start, // the button stays beside the field while results open below it
        children: [
          Expanded(
            child: PlaceSearchField(
              hint: s.t('search'),
              near: me,
              onActive: _openPanel,
              onPick: (p) {
                _map.move(p.point, 16);
                openDirections(to: p.point, toText: p.name);
              },
            ),
          ),
          const SizedBox(width: 8),
          IconButton.filled(
            onPressed: () => openDirections(),
            icon: const Icon(Icons.directions_rounded),
            tooltip: s.t('directions'),
            style: IconButton.styleFrom(backgroundColor: Brand.accent, foregroundColor: Colors.white, minimumSize: const Size(50, 50)),
          ),
        ],
      ),
      if (!_mapActive) _quickPlaces(s),
      const SizedBox(height: 4),
      InkWell(
        borderRadius: BorderRadius.circular(Radii.row),
        onTap: wide ? null : () => setState(() => _panelOpen = !_panelOpen),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Row(
            children: [
              Text(s.t('nearby'),
                  style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: Theme.of(context).hintColor)),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 1),
                decoration: BoxDecoration(color: Brand.accent.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(Radii.pill)),
                child: Text('${list.length}',
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Brand.accent, fontFeatures: [FontFeature.tabularFigures()])),
              ),
              const Spacer(),
              if (!wide) Icon(_panelOpen ? Icons.expand_more_rounded : Icons.expand_less_rounded, size: 20, color: Theme.of(context).hintColor),
            ],
          ),
        ),
      ),
      if (listShown && list.isEmpty)
        Padding(padding: const EdgeInsets.all(18), child: Text(s.t('noAlerts'), textAlign: TextAlign.center))
      else if (listShown)
        for (final r in list.take(30))
          ListTile(
            contentPadding: const EdgeInsets.symmetric(horizontal: 4),
            leading: Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(color: Brand.typeColor(r.type).withValues(alpha: 0.16), borderRadius: BorderRadius.circular(Radii.control)),
              child: Icon(Brand.typeIcon(r.type), color: Brand.typeColor(r.type), size: 20),
            ),
            title: Text(r.titleFor(s.lang), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text(
              '${_services.config.value?.reportTypes[r.type]?.localized(s.lang) ?? r.type} · ${fmtAgo(r.createdAt, s.lang)}'
              '${me != null ? ' · ${fmtDistance(const Distance().as(LengthUnit.Meter, me, r.point), s.lang)}' : ''}',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
            trailing: r.severity == 'high' ? const Icon(Icons.circle, size: 9, color: Brand.danger) : null,
            onTap: () {
              _map.move(r.point, 16.5);
              setState(() {
                _focus = r;
                _panelOpen = false;
              });
            },
          ),
    ];
  }

  List<Widget> _directionsPanel(S s) {
    final plan = _plan;
    return [
      Row(
        children: [
          Text(s.t('directions'), style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800)),
          const Spacer(),
          TextButton(
            onPressed: () => setState(() {
              _mode = MapMode.explore;
              _plan = null;
              _panelOpen = false;
            }),
            child: Text(s.t('close')),
          ),
        ],
      ),
      PlaceSearchField(
        hint: s.t('from'),
        initial: _from == null ? s.t('myLocation') : _fromText,
        near: _me,
        onActive: _openPanel,
        leading: const Icon(Icons.radio_button_checked_rounded, color: Brand.blue),
        trailing: IconButton(
          icon: const Icon(Icons.my_location_rounded),
          onPressed: () {
            setState(() => _from = null);
            _computeRoute();
          },
        ),
        onPick: (p) {
          setState(() {
            _from = p.point;
            _fromText = p.name;
          });
          _computeRoute();
        },
      ),
      const SizedBox(height: 8),
      PlaceSearchField(
        hint: s.t('to'),
        initial: _toText,
        near: _me,
        onActive: _openPanel,
        leading: const Icon(Icons.location_on_rounded, color: Brand.danger),
        onPick: (p) {
          setState(() {
            _to = p.point;
            _toText = p.name;
          });
          _computeRoute();
        },
      ),
      const SizedBox(height: 10),
      SegmentedButton<String>(
        showSelectedIcon: false,
        segments: [
          ButtonSegment(value: 'motorbike', icon: const Icon(Icons.two_wheeler_rounded), tooltip: s.t('motorbike')),
          ButtonSegment(value: 'car', icon: const Icon(Icons.directions_car_rounded), tooltip: s.t('car')),
          ButtonSegment(value: 'bicycle', icon: const Icon(Icons.pedal_bike_rounded), tooltip: s.t('bicycle')),
          ButtonSegment(value: 'foot', icon: const Icon(Icons.directions_walk_rounded), tooltip: s.t('foot')),
        ],
        selected: {_profile},
        onSelectionChanged: (v) {
          setState(() => _profile = v.first);
          _computeRoute();
        },
      ),
      if (_routing)
        Padding(
            padding: const EdgeInsets.all(12),
            child: Row(children: [
              const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)),
              const SizedBox(width: 10),
              Text(s.t('computing'))
            ])),
      if (plan != null) ...[
        const SizedBox(height: 10),
        for (var i = 0; i < plan.routes.length; i++) _routeCard(s, plan, i),
        if (plan.recommendedIndex != 0)
          Padding(
              padding: const EdgeInsets.only(top: 4),
              child: Text(s.t('suggestedWhy'), style: const TextStyle(color: Brand.blue, fontSize: 13))),
        const SizedBox(height: 10),
        FilledButton.icon(
          style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52)),
          onPressed: startNav,
          icon: const Icon(Icons.navigation_rounded),
          label: Text(s.t('start')),
        ),
        const SizedBox(height: 8),
        for (final st in plan.routes[_selected].steps)
          ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            leading: Icon(Brand.maneuverIcon(st.maneuver), color: Brand.blue),
            title: Text(st.instruction),
            trailing: st.distance > 0 ? Text(fmtDistance(st.distance, s.lang)) : null,
          ),
      ],
    ];
  }

  Widget _routeCard(S s, PlanResult plan, int i) {
    final r = plan.routes[i];
    final on = i == _selected;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: InkWell(
        borderRadius: BorderRadius.circular(Radii.card),
        onTap: () {
          setState(() => _selected = i);
          _fitRoute(r);
        },
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(Radii.card),
            color: on ? Theme.of(context).colorScheme.primary.withValues(alpha: 0.05) : null,
            border: Border.all(color: on ? Theme.of(context).colorScheme.primary : Colors.grey.withValues(alpha: 0.25), width: 2),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text(fmtDuration(r.duration, s.lang),
                      style: TextStyle(
                          fontSize: 28,
                          height: 1.05,
                          letterSpacing: -0.6,
                          fontWeight: FontWeight.w800,
                          color: on ? Theme.of(context).colorScheme.primary : null,
                          fontFeatures: const [FontFeature.tabularFigures()])),
                  const SizedBox(width: 10),
                  Text(fmtDistance(r.distance, s.lang), style: TextStyle(color: Theme.of(context).hintColor, fontWeight: FontWeight.w600)),
                  const Spacer(),
                  if (i == plan.recommendedIndex)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                      decoration: BoxDecoration(color: Brand.mint.withValues(alpha: 0.22), borderRadius: BorderRadius.circular(99)),
                      child: Text(s.t('suggested'),
                          style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: Color(0xFF0A7A55))),
                    ),
                ],
              ),
              Text(r.label, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
              if (r.traffic.isNotEmpty) ...[
                const SizedBox(height: 6),
                _TrafficBar(route: r, s: s),
                if (r.cameras.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: Row(children: [
                      Icon(Icons.photo_camera_rounded, size: 14, color: Theme.of(context).hintColor),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text('${r.cameras.length} ${s.t('camerasOnRoute')}',
                            style: TextStyle(fontSize: 12.5, color: Theme.of(context).hintColor, fontWeight: FontWeight.w600)),
                      ),
                    ]),
                  ),
              ],
              Wrap(
                spacing: 10,
                children: [
                  if (r.othersOnRoute > 0) Text('${r.othersOnRoute} ${s.t('othersOnRoute')}', style: const TextStyle(fontSize: 12.5)),
                  if (r.hazardIds.isNotEmpty)
                    Text('${r.hazardIds.length} ${s.t('alertsOnRoute')}',
                        style: const TextStyle(fontSize: 12.5, color: Brand.warn, fontWeight: FontWeight.w700)),
                  if (r.passesClosure)
                    Text(s.t('passesClosure'), style: const TextStyle(fontSize: 12.5, color: Brand.danger, fontWeight: FontWeight.w700)),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _navOverlay(S s, EdgeInsets pad) {
    final p = _progress;
    final route = _tracker!.route;
    final cam = _cameraAhead();
    final step = p?.nextStep ?? (route.steps.isNotEmpty ? route.steps.first : null);
    final remaining = p?.remainingDuration ?? route.duration;
    return [
      if (cam != null)
        Positioned(
          top: pad.top + 112,
          left: 24,
          right: 24,
          child: Center(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: BoxDecoration(color: cam.$1.kind == 'speed' ? const Color(0xFFB91C1C) : const Color(0xFF111827), borderRadius: BorderRadius.circular(Radii.pill)),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                const Icon(Icons.photo_camera_rounded, size: 16, color: Colors.white),
                const SizedBox(width: 6),
                Flexible(
                  child: Text(
                '${s.t('camAhead').replaceAll('{kind}', _camLabel(s, cam.$1.kind)).replaceAll('{d}', fmtDistance(cam.$2, s.lang))}${cam.$1.maxspeed != null ? ' · ${s.t('camLimit').replaceAll('{n}', '${cam.$1.maxspeed}')}' : ''}',
                style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                  ),
                ),
              ]),
            ),
          ),
        ),
      // Both bands are docked to the edges of the screen, like the bars they replace while navigating.
      Positioned(
        top: 0,
        left: 0,
        right: 0,
        child: AnnotatedRegion<SystemUiOverlayStyle>(
          value: SystemUiOverlayStyle.light.copyWith(statusBarColor: Colors.transparent),
          child: Center(
            heightFactor: 1,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 560),
              child: Glass(
                corners: Radii.sheetBottom,
                hairline: false,
                tint: const Color(0xFF0B1220),
                padding: EdgeInsets.fromLTRB(14, pad.top + 12, 14, 14),
                child: Row(
                  children: [
                    Container(
                      width: 62,
                      height: 62,
                      decoration: BoxDecoration(color: Brand.blue, borderRadius: BorderRadius.circular(Radii.field)),
                      child: Icon(Brand.maneuverIcon(step?.maneuver ?? 'straight'), color: Colors.white, size: 40),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(p == null ? '—' : fmtDistance(p.distToManeuver, s.lang),
                              style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 28,
                                  fontWeight: FontWeight.w800,
                                  fontFeatures: [FontFeature.tabularFigures()])),
                          Text(step?.instruction ?? '',
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w600)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
      Positioned(
        left: 0,
        right: 0,
        bottom: 0,
        child: Center(
          heightFactor: 1,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 560),
            child: DockedSheet(
              child: Padding(
                padding: EdgeInsets.fromLTRB(20, 12, 12, 12 + pad.bottom),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(fmtDuration(remaining, s.lang),
                              style: const TextStyle(
                                  fontSize: 23, fontWeight: FontWeight.w800, color: Brand.ok, fontFeatures: [FontFeature.tabularFigures()])),
                          Text(
                            '${fmtDistance(p?.remainingDistance ?? route.distance, s.lang)} · ${s.t('arrive')} ${fmtClock(DateTime.now().add(Duration(seconds: remaining.round())))}',
                            style: TextStyle(color: Theme.of(context).hintColor),
                          ),
                        ],
                      ),
                    ),
                    IconButton.filledTonal(
                      onPressed: () => _services.settings.voice = !_services.settings.voice,
                      icon: Icon(_services.settings.voice ? Icons.volume_up_rounded : Icons.volume_off_rounded),
                      tooltip: s.t('voice'),
                    ),
                    const SizedBox(width: 8),
                    FilledButton(
                      style: FilledButton.styleFrom(backgroundColor: Brand.danger, foregroundColor: Colors.white),
                      onPressed: stopNav,
                      child: Text(s.t('end')),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    ];
  }

  void _showLayers() {
    final services = _services;
    final s = services.settings.s;
    final cfg = services.config.value;
    showGlassSheet<void>(
      context,
      title: s.t('mapSource'),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _MapTypePicker(
              providers: cfg?.providers ?? const [],
              current: services.provider(Theme.of(context).brightness),
              s: s,
              onPick: (id) {
                services.settings.providerId = id;
                setLocal(() {});
                setState(() {});
              },
            ),
            const SizedBox(height: 8),
            for (final p in cfg?.providers ?? <TileProviderInfo>[])
              ListTile(
                leading: Icon(
                  services.provider(Theme.of(context).brightness)?.id == p.id
                      ? Icons.radio_button_checked_rounded
                      : Icons.radio_button_off_rounded,
                  color: services.provider(Theme.of(context).brightness)?.id == p.id ? Brand.blue : null,
                ),
                title: Text(p.name),
                onTap: () {
                  services.settings.providerId = p.id;
                  setLocal(() {});
                  setState(() {});
                },
              ),
            const Divider(height: 24),
            Text(s.t('trafficLayers').toUpperCase(),
                style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, letterSpacing: 0.8, color: Theme.of(context).hintColor)),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              value: services.settings.showMetro,
              secondary: const Icon(Icons.subway_rounded),
              title: Text(s.t('transitMetro')),
              subtitle: Text(s.t('transitMetroHint')),
              onChanged: (v) {
                services.settings.showMetro = v;
                _loadTransit();
                setLocal(() {});
                setState(() {});
              },
            ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              value: services.settings.showBus,
              secondary: const Icon(Icons.directions_bus_rounded),
              title: Text(s.t('transitBus')),
              subtitle: Text(s.t('transitBusHint')),
              onChanged: (v) {
                services.settings.showBus = v;
                _loadTransit();
                _loadStreetLayers();
                setLocal(() {});
                setState(() {});
              },
            ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              value: services.settings.showSigns,
              secondary: const Icon(Icons.speed_rounded),
              title: Text(s.t('signsLayer')),
              subtitle: Text(s.t('signsLayerHint')),
              onChanged: (v) {
                services.settings.showSigns = v;
                _loadStreetLayers();
                setLocal(() {});
                setState(() {});
              },
            ),
            if (cfg?.cityCameras == true)
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                value: services.settings.showCityCameras,
                secondary: const Icon(Icons.photo_camera_rounded),
              title: Text(s.t('cityCamLayer')),
                subtitle: Text(s.t('cityCamLayerHint')),
                onChanged: (v) {
                  services.settings.showCityCameras = v;
                  _loadCityCameras();
                  setLocal(() {});
                  setState(() {});
                },
              ),
            for (final o in cfg?.trafficLayers ?? const <TrafficOverlayInfo>[])
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                value: services.settings.trafficOverlayOn(o.id),
                secondary: const Icon(Icons.traffic_rounded),
                title: Text(o.name),
                subtitle: Text(o.attribution),
                onChanged: (v) {
                  services.settings.setTrafficOverlay(o.id, v);
                  setLocal(() {});
                  setState(() {});
                },
              ),
            if ((cfg?.trafficLayers ?? const []).isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Text(s.t('trafficProvidersHint'), style: TextStyle(color: Theme.of(context).hintColor)),
              ),
          ],
        ),
      ),
    );
  }

  void _showPointMenu(LatLng p) {
    final s = _services.settings.s;
    showGlassSheet<void>(
      context,
      title: '${p.latitude.toStringAsFixed(5)}, ${p.longitude.toStringAsFixed(5)}',
      builder: (ctx) => Column(
        children: [
          ListTile(
            leading: const Icon(Icons.trip_origin_rounded, color: Brand.blue),
            title: Text(s.vi ? 'Đi từ đây' : 'Directions from here'),
            onTap: () {
              Navigator.of(ctx).pop();
              setState(() {
                _from = p;
                _fromText = '${p.latitude.toStringAsFixed(5)}, ${p.longitude.toStringAsFixed(5)}';
              });
              openDirections();
            },
          ),
          ListTile(
            leading: const Icon(Icons.location_on_rounded, color: Brand.danger),
            title: Text(s.vi ? 'Đi đến đây' : 'Directions to here'),
            onTap: () {
              Navigator.of(ctx).pop();
              openDirections(to: p, toText: '${p.latitude.toStringAsFixed(5)}, ${p.longitude.toStringAsFixed(5)}');
            },
          ),
          ListTile(
            leading: const Icon(Icons.add_alert_rounded, color: Brand.amber),
            title: Text(s.vi ? 'Báo cáo tại đây' : 'Report here'),
            onTap: () {
              Navigator.of(ctx).pop();
              openReport(p);
            },
          ),
          ListTile(
            leading: const Icon(Icons.add_business_rounded, color: Brand.blue),
            title: Text(s.vi ? 'Thêm địa điểm ở đây' : 'Add a place here'),
            onTap: () {
              Navigator.of(ctx).pop();
              showGlassSheet<void>(context,
                  title: s.vi ? 'Thêm địa điểm còn thiếu' : 'Add a missing place',
                  builder: (c) => PlaceSuggestForm(at: p, onDone: () => Navigator.of(c).pop()));
            },
          ),
        ],
      ),
    );
  }
}

class _Logo extends StatelessWidget {
  const _Logo();
  @override
  Widget build(BuildContext context) {
    // the HLSG mark (web/scripts/hlsg-mark.mjs): Ben Thanh Market in coral, on its paper tile –
    // the same picture as the launcher icon
    return ClipRRect(
      borderRadius: BorderRadius.circular(Radii.control),
      child: Image.asset('assets/icon.png', width: 36, height: 36, filterQuality: FilterQuality.medium),
    );
  }
}

/// Two big tiles: street map / satellite.
class _MapTypePicker extends StatelessWidget {
  const _MapTypePicker({required this.providers, required this.current, required this.s, required this.onPick});
  final List<TileProviderInfo> providers;
  final TileProviderInfo? current;
  final S s;
  final ValueChanged<String> onPick;

  @override
  Widget build(BuildContext context) {
    final sats = providers.where((p) => p.satellite).toList();
    final maps = providers.where((p) => !p.satellite).toList();
    final isSat = current?.satellite ?? false;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final defaultMap = maps.where((p) => p.id == (dark ? 'osm-dark' : 'osm')).firstOrNull ?? maps.firstOrNull;
    Widget tile(String label, bool on, List<Color> colors, VoidCallback? onTap) => Expanded(
          child: InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: onTap,
            child: Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(14),
                border: Border.all(width: 2, color: on ? Theme.of(context).colorScheme.primary : Theme.of(context).dividerColor),
              ),
              child: Column(children: [
                Container(
                  height: 64,
                  decoration: BoxDecoration(borderRadius: BorderRadius.circular(9), gradient: LinearGradient(colors: colors)),
                ),
                const SizedBox(height: 6),
                Text(label, style: TextStyle(fontWeight: FontWeight.w700, color: on ? Theme.of(context).colorScheme.primary : null)),
              ]),
            ),
          ),
        );
    return Row(children: [
      tile(
          s.t('mapTypeMap'), !isSat, const [Color(0xFFE9EEF3), Color(0xFFFFE3A8)], defaultMap == null ? null : () => onPick(defaultMap.id)),
      if (sats.isNotEmpty) const SizedBox(width: 10),
      // The last satellite provider is the best one configured (Google > Mapbox > Esri).
      if (sats.isNotEmpty) tile(s.t('mapTypeSatellite'), isSat, const [Color(0xFF3D4F3A), Color(0xFF8A8574)], () => onPick(sats.last.id)),
    ]);
  }
}

/// Green / yellow / red legend for the live traffic colours.
class _TrafficLegend extends StatelessWidget {
  const _TrafficLegend({required this.s});
  final S s;

  @override
  Widget build(BuildContext context) {
    Widget item(Color c, String label) => Row(mainAxisSize: MainAxisSize.min, children: [
          Container(width: 14, height: 4, decoration: BoxDecoration(color: c, borderRadius: BorderRadius.circular(Radii.pill))),
          const SizedBox(width: 5),
          Text(label, maxLines: 1, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12, height: 1.25)),
        ]);
    // Always one line: on a narrow phone or with large text it shrinks a little, it never wraps into an uneven second row.
    return Glass(
      radius: Radii.pill,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            item(FlowSegment.colors[0], s.t('flowGreen')),
            const SizedBox(width: 12),
            item(FlowSegment.colors[1], s.t('flowYellow')),
            const SizedBox(width: 12),
            item(FlowSegment.colors[2], s.t('flowRed')),
          ],
        ),
      ),
    );
  }
}

/// Share of the route that is clear / busier than usual / jammed (live, or the usual pattern for this hour).
class _TrafficBar extends StatelessWidget {
  const _TrafficBar({required this.route, required this.s});
  final PlannedRoute route;
  final S s;

  @override
  Widget build(BuildContext context) {
    const dist = Distance();
    double len(List<LatLng> p) {
      var m = 0.0;
      for (var i = 1; i < p.length; i++) {
        m += dist.as(LengthUnit.Meter, p[i - 1], p[i]);
      }
      return m;
    }

    final parts = [for (final r in route.traffic) (level: r.level, m: len(r.points))];
    final total = parts.fold<double>(0, (a, b) => a + b.m);
    if (total <= 0) return const SizedBox.shrink();
    int share(int l) => (parts.where((p) => p.level == l).fold<double>(0, (a, b) => a + b.m) / total * 100).round();
    final live = route.traffic.any((r) => r.live);
    final notes = [
      if (share(2) > 0) '${share(2)}% ${s.t('flowRed').toLowerCase()}',
      if (share(1) > 0) '${share(1)}% ${s.t('flowYellow').toLowerCase()}',
      live ? s.t('trafficNow') : s.t('flowPredicted'),
    ];
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      ClipRRect(
        borderRadius: BorderRadius.circular(3),
        child: SizedBox(
          height: 6,
          child: Row(children: [
            for (final p in parts)
              if (p.m > 0) Expanded(flex: (p.m * 10).round().clamp(1, 1 << 30), child: ColoredBox(color: FlowSegment.colors[p.level])),
          ]),
        ),
      ),
      const SizedBox(height: 4),
      Text(notes.join(' · '), style: TextStyle(fontSize: 12, color: Theme.of(context).hintColor)),
    ]);
  }
}
