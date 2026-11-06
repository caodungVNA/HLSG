import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../core/i18n.dart';
import '../core/location.dart';
import '../core/models.dart';
import '../core/services.dart';
import '../ui/glass.dart';
import '../ui/theme.dart';
import '../widgets/forms.dart';
import '../widgets/trt_map.dart';

/// Contributor editor: precise point / road-stretch drawing, all report types incl. map edits,
/// and the community confirmation queue. Anonymous by default.
class EditorScreen extends StatefulWidget {
  const EditorScreen({super.key});
  @override
  State<EditorScreen> createState() => _EditorScreenState();
}

class _EditorScreenState extends State<EditorScreen> {
  final _map = MapController();
  final Map<String, Report> _reports = {};
  /// 'gps' = right where I am (follows the GPS), 'point' = a spot tapped on the map, 'line' = a road stretch
  /// (tapped points and/or GPS positions added while moving along it).
  String _tool = 'gps';
  LatLng? _point;
  final List<LatLng> _line = [];
  int _tab = 0;
  int _formKey = 0;
  Report? _focus;
  String? _bbox;
  final _subs = <StreamSubscription<dynamic>>[];
  bool _ready = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_ready) return;
    _ready = true;
    final services = ServicesScope.of(context);
    _loc = services.location;
    _loc!.fix.addListener(_onFix);
    if (_loc!.fix.value == null) _loc!.start(); // the default "my GPS" spot needs a position (asks permission if needed)
    final rt = services.realtime;
    _subs.addAll([
      rt.upserts.listen((r) => setState(() => _reports[r.id] = r)),
      rt.removals.listen((r) => setState(() => _reports.remove(r.id))),
    ]);
  }

  LocationService? _loc;

  /// The GPS spot follows the device while it is the chosen location.
  void _onFix() {
    if (mounted && _tool == 'gps' && _tab == 0) setState(() {});
  }

  LatLng? get _gps => _loc?.fix.value?.point;

  /// Adds where I am now to the stretch (start it here, walk/drive, add again at the end).
  Future<void> _addGpsPoint() async {
    var p = _gps;
    if (p == null && _loc != null && await _loc!.start()) p = (await _loc!.firstFix())?.point;
    if (!mounted) return;
    if (p == null) {
      toast(context, ServicesScope.of(context).settings.s.t('geoDenied'), error: true);
      return;
    }
    setState(() => _line.add(p!));
  }

  void _setTool(String t) {
    setState(() => _tool = t);
    if (t == 'gps' && _gps == null) _loc?.start();
  }

  @override
  void dispose() {
    _loc?.fix.removeListener(_onFix);
    for (final s in _subs) {
      s.cancel();
    }
    super.dispose();
  }

  Future<void> _load() async {
    final b = _bbox;
    if (b == null) return;
    try {
      final list = await ServicesScope.of(context).api.reports(b, community: true);
      if (mounted) {
        setState(() {
          _reports
            ..clear()
            ..addEntries(list.map((r) => MapEntry(r.id, r)));
        });
      }
    } catch (_) {}
  }

  LatLng? get _location => switch (_tool) {
        'gps' => _gps,
        'line' => _line.length >= 2 ? _line[_line.length ~/ 2] : null,
        _ => _point,
      };

  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    final s = services.settings.s;
    final wide = MediaQuery.of(context).size.width >= 900;
    final pad = MediaQuery.of(context).padding;
    final active = _reports.values.where((r) => r.status == 'active').toList();
    final pending = _reports.values.where((r) => r.status != 'active').toList();

    final keyboard = MediaQuery.viewInsetsOf(context).bottom;

    final panelBody = ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * (wide ? 0.8 : 0.55)),
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(s.t('editorIntro'), style: const TextStyle(fontSize: 13.5)),
              const SizedBox(height: 10),
              SegmentedButton<int>(
                showSelectedIcon: false,
                segments: [
                  ButtonSegment(value: 0, label: Text(s.t('report'))),
                  ButtonSegment(value: 1, label: Text('${s.t('communityQueue')} (${pending.length})', overflow: TextOverflow.ellipsis)),
                ],
                selected: {_tab},
                onSelectionChanged: (v) => setState(() => _tab = v.first),
              ),
              const SizedBox(height: 12),
              if (_tab == 0) ...[
                SegmentedButton<String>(
                  showSelectedIcon: false,
                  segments: [
                    ButtonSegment(value: 'gps', label: Text(s.t('gpsHere'), maxLines: 1), icon: const Icon(Icons.my_location_rounded)),
                    ButtonSegment(value: 'point', label: Text(s.t('point'), maxLines: 1), icon: const Icon(Icons.place_rounded)),
                    ButtonSegment(value: 'line', label: Text(s.t('line'), maxLines: 1), icon: const Icon(Icons.timeline_rounded)),
                  ],
                  selected: {_tool},
                  onSelectionChanged: (v) => _setTool(v.first),
                ),
                // stretch tools on their own row, so the three modes keep their full width
                if (_tool == 'line')
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Row(
                      children: [
                        Expanded(
                          child: FilledButton.tonalIcon(
                            onPressed: _addGpsPoint,
                            icon: const Icon(Icons.add_location_alt_rounded),
                            label: Text(s.t('addGpsShort'), maxLines: 1, overflow: TextOverflow.ellipsis),
                          ),
                        ),
                        IconButton(
                            tooltip: s.t('undo'),
                            onPressed: _line.isEmpty ? null : () => setState(() => _line.removeLast()),
                            icon: const Icon(Icons.undo_rounded)),
                        IconButton(
                            tooltip: s.t('clear'),
                            onPressed: _line.isEmpty ? null : () => setState(_line.clear),
                            icon: const Icon(Icons.delete_outline_rounded)),
                      ],
                    ),
                  ),
                const SizedBox(height: 6),
                Text(_tool == 'gps' ? (_gps == null ? s.t('waitingGps') : s.t('gpsHint')) : _tool == 'point' ? s.t('tapMap') : s.t('drawMapGps'), style: TextStyle(color: Theme.of(context).hintColor)),
                const SizedBox(height: 10),
                ReportForm(
                  key: ValueKey(_formKey),
                  location: _location,
                  line: _tool == 'line' ? List.of(_line) : const [],
                  reporterPos: services.location.fix.value?.point,
                  types: const [...kQuickTypes, 'map_edit'],
                  onDone: (r) => setState(() {
                    _point = null;
                    _line.clear();
                    _formKey++;
                  }),
                ),
              ] else if (pending.isEmpty)
                Padding(padding: const EdgeInsets.all(20), child: Text(s.t('noAlerts'), textAlign: TextAlign.center))
              else
                for (final r in pending)
                  ListTile(
                    contentPadding: const EdgeInsets.symmetric(horizontal: 4),
                    leading: Icon(Brand.typeIcon(r.type), color: Brand.typeColor(r.type)),
                    title: Text(r.titleFor(s.lang), maxLines: 1, overflow: TextOverflow.ellipsis),
                    subtitle: Text('${s.t(r.status)} · ${fmtAgo(r.createdAt, s.lang)} · ▲${r.upvotes} ▼${r.downvotes}'),
                    onTap: () {
                      _map.move(r.point, 17);
                      setState(() => _focus = r);
                    },
                  ),
            ],
          ),
        ),
    );

    return Stack(
      children: [
        Positioned.fill(
          child: TrtMap(
            controller: _map,
            center: services.config.value?.center ?? const LatLng(10.7769, 106.7009),
            reports: active,
            pending: pending,
            user: services.location.fix.value,
            draftPoint: _tool == 'point' ? _point : (_tool == 'gps' ? _gps : null),
            draftLine: _tool == 'line' ? _line : const [],
            onMoved: (b) {
              _bbox = b;
              services.realtime.setViewport(b);
              _load();
            },
            onReportTap: (r) => setState(() => _focus = r),
            onTap: (p) {
              if (_tab != 0) return;
              // in GPS mode a tap means "no, over there": switch to a tapped point
              setState(() {
                if (_tool == 'line') {
                  _line.add(p);
                } else {
                  _tool = 'point';
                  _point = p;
                }
              });
            },
          ),
        ),
        Positioned(
          left: wide ? 12 : 0,
          right: wide ? null : 0,
          width: wide ? 420 : null,
          top: wide ? pad.top + 12 : null,
          // on the tab bar, or on the keyboard while typing (the tab bar hides then, and the shell has already made room)
          bottom: wide ? null : (keyboard > 0 ? 0 : pad.bottom + kTabBarHeight),
          child: wide ? Glass(radius: Radii.sheet, child: panelBody) : DockedSheet(child: panelBody),
        ),
        if (_focus != null)
          Positioned(
            right: 12,
            left: wide ? null : 12,
            width: wide ? 380 : null,
            top: wide ? null : pad.top + 12,
            bottom: wide ? pad.bottom + kTabBarHeight + 12 : null,
            child: Glass(
              child: ReportCard(
                report: _reports[_focus!.id] ?? _focus!,
                myPos: services.location.fix.value?.point,
                onClose: () => setState(() => _focus = null),
                onUpdated: (r) => setState(() {
                  _reports[r.id] = r;
                  _focus = r;
                }),
              ),
            ),
          ),
      ],
    );
  }
}
