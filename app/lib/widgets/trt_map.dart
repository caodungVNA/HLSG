import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart' hide Path;

import '../core/location.dart';
import '../core/models.dart';
import '../core/services.dart';
import '../core/tile_cache.dart';
import '../ui/theme.dart';

/// Shared map used by the live map, editor and moderator screens.
/// Whether fingers are zooming this map right now (kept per controller: TrtMap itself is rebuilt all the time).
class _Gesture {
  final zooming = ValueNotifier<bool>(false);
  double zoom = -1;
}

final _gestures = Expando<_Gesture>();

class TrtMap extends StatelessWidget {
  const TrtMap({
    super.key,
    required this.controller,
    required this.center,
    this.zoom = 13,
    this.reports = const [],
    this.pending = const [],
    this.heat = const [],
    this.flow,
    this.predicted,
    this.cameras = const [],
    this.transitLines = const [],
    this.transitStops = const [],
    this.busStops = const [],
    this.speedSigns = const [],
    this.cityCameras = const [],
    this.cityCameraIconsBig = true,
    this.onCityCameraTap,
    this.onLineTap,
    this.onStopTap,
    this.onSignTap,
    this.overlays = const [],
    this.routes = const [],
    this.selectedRoute = 0,
    this.navigating = false,
    this.user,
    this.userListenable,
    this.userOverride,
    this.from,
    this.to,
    this.draftPoint,
    this.draftLine = const [],
    this.highlight = const [],
    this.highlightColour,
    this.onTap,
    this.onLongPress,
    this.onMoved,
    this.onReportTap,
    this.onRouteTap,
    this.onUserGesture,
  });

  final MapController controller;
  final LatLng center;
  final double zoom;
  final List<Report> reports;
  final List<Report> pending;
  final List<HeatCell> heat;

  /// Roads coloured from live GPS; only the coloured layer rebuilds when it changes.
  final ValueListenable<List<FlowSegment>>? flow;

  /// Traffic cameras (badge; speed cameras show their limit like a road sign).
  final List<Camera> cameras;

  /// Metro (thick, own colour) and bus lines (thin), drawn under the traffic colours; metro stations as rings.
  final List<TransitLine> transitLines;
  final List<TransitStop> transitStops;

  /// Street zoom: bus stops and speed-limit signs in view; taps open their info.
  final List<TransitStop> busStops;
  final List<SpeedSign> speedSigns;

  /// The city's traffic cameras: camera icons stamped by one painter (no widget per camera); a tap near one opens it.
  final List<CityCamera> cityCameras;

  /// Full-size icons at neighbourhood zoom; smaller while a whole district is in view.
  final bool cityCameraIconsBig;
  final void Function(CityCamera)? onCityCameraTap;
  final void Function(TransitLine)? onLineTap;
  final void Function(TransitStop)? onStopTap;
  final void Function(SpeedSign)? onSignTap;

  /// Usual traffic for this hour where nothing is measured live: thinner and lighter than live colours.
  final ValueListenable<List<FlowSegment>>? predicted;

  /// Third-party live traffic tiles (Google / TomTom) drawn over the base map.
  final List<TrafficOverlayInfo> overlays;
  final List<PlannedRoute> routes;
  final int selectedRoute;
  final bool navigating;
  final Fix? user;

  /// Preferred over [user]: only the position marker rebuilds on each GPS fix, not the whole map.
  final ValueListenable<Fix?>? userListenable;
  final LatLng? userOverride;
  final LatLng? from;
  final LatLng? to;
  final LatLng? draftPoint;
  final List<LatLng> draftLine;

  /// A metro line picked in the progress panel: a soft glow drawn under the lines for a few seconds.
  final List<List<LatLng>> highlight;
  final Color? highlightColour;
  final void Function(LatLng)? onTap;
  final void Function(LatLng)? onLongPress;
  final void Function(String bbox)? onMoved;
  final void Function(Report)? onReportTap;
  final void Function(int)? onRouteTap;
  final VoidCallback? onUserGesture;

  static String bboxOf(MapCamera c) {
    final b = c.visibleBounds;
    return [b.west, b.south, b.east, b.north].map((v) => v.toStringAsFixed(5)).join(',');
  }

  /// Bus lines thin. Metro in the colours of the progress panel (clear of the traffic colours), drawn by the status of its
  /// project: running = solid with a white casing; being built = dashes over a pale band of the same colour; planned =
  /// dots. A tap picks the line under the finger.
  Widget _transitLayer() {
    final hit = ValueNotifier<LayerHitResult<TransitLine>?>(null);
    return GestureDetector(
      onTap: () {
        final r = hit.value;
        if (r != null && r.hitValues.isNotEmpty) onLineTap?.call(r.hitValues.first);
      },
      child: PolylineLayer<TransitLine>(
        hitNotifier: hit,
        minimumHitbox: 12,
        polylines: [
          for (final l in transitLines)
            if (l.mode == 'bus')
              for (final seg in l.segs) Polyline(points: seg, strokeWidth: 2.5, color: const Color(0x730284C7), hitValue: l),
          for (final l in transitLines)
            if (l.mode != 'bus')
              for (final seg in l.segs) ..._metroLine(l, seg),
        ],
      ),
    );
  }

  /// The nearest traffic camera within a finger's reach of a tap on the map.
  CityCamera? _cityCameraAt(LatLng p) {
    if (cityCameras.isEmpty || onCityCameraTap == null) return null;
    final cam = controller.camera;
    final tap = cam.latLngToScreenPoint(p);
    CityCamera? best;
    final reach = cityCameraIconsBig ? 24.0 : 16.0;
    var bestD = reach * reach;
    for (final c in cityCameras) {
      final q = cam.latLngToScreenPoint(c.point);
      final d = (q.x - tap.x) * (q.x - tap.x) + (q.y - tap.y) * (q.y - tap.y);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  /// Metro line 1's colour (metro-projects.ts): stations and lines without a colour of their own.
  static const metroColour = Color(0xFFC026D3);

  List<Polyline<TransitLine>> _metroLine(TransitLine l, List<LatLng> seg) {
    final c = l.colour ?? (l.mode == 'rail' ? const Color(0xFF64748B) : metroColour);
    switch (l.status) {
      case 'planned':
      case 'preparing':
        return [Polyline(points: seg, strokeWidth: 3.5, color: c.withValues(alpha: 0.85), pattern: const StrokePattern.dotted(spacingFactor: 2.2), hitValue: l)];
      case 'construction':
        return [
          Polyline(points: seg, strokeWidth: 6, color: c.withValues(alpha: 0.3), borderStrokeWidth: 2, borderColor: Colors.white, hitValue: l),
          Polyline(points: seg, strokeWidth: 6, color: c, pattern: StrokePattern.dashed(segments: const [10, 8]), hitValue: l),
        ];
      default:
        return [Polyline(points: seg, strokeWidth: 5, color: c, borderStrokeWidth: 2, borderColor: Colors.white, hitValue: l)];
    }
  }

  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    // Performance mode (Settings): the heavy layers also step aside while the map is dragged, plain-density tiles,
    // simpler traffic lines without their white casing
    final lite = services.settings.performanceMode;
    final brightness = Theme.of(context).brightness;
    final provider = services.provider(brightness);
    final sel = routes.isEmpty ? null : routes[selectedRoute.clamp(0, routes.length - 1)];
    final cfg = services.config.value;
    final regionBounds = cfg?.regionBounds;
    final outline = cfg?.regionOutline ?? const <List<LatLng>>[];
    final gesture = _gestures[controller] ??= _Gesture();
    // Thousands of traffic lines and the world-sized mask around the city were redrawn on every frame of a pinch; they
    // hide while two fingers zoom, with the report pins, cameras and signs (tiles, routes and your position stay), and come
    // back the moment the gesture ends.
    Widget calm(Widget layer) => ValueListenableBuilder<bool>(
        valueListenable: gesture.zooming, builder: (_, zooming, child) => zooming ? const SizedBox.shrink() : child!, child: layer);

    return FlutterMap(
      mapController: controller,
      options: MapOptions(
        initialCenter: center,
        initialZoom: zoom,
        minZoom: regionBounds == null ? 3 : 8,
        // Service area: keep the camera over Ho Chi Minh City.
        cameraConstraint: regionBounds == null
            ? const CameraConstraint.unconstrained()
            : CameraConstraint.containCenter(
                bounds: LatLngBounds(
                  LatLng(regionBounds.south - 0.35, regionBounds.west - 0.35),
                  LatLng(regionBounds.north + 0.35, regionBounds.east + 0.35),
                ),
              ),
        // Zoom past the provider's last level by scaling its sharpest tiles (maxNativeZoom below).
        maxZoom: 21,
        backgroundColor: brightness == Brightness.dark ? const Color(0xFF0E1525) : const Color(0xFFE8ECF4),
        interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
        onTap: onTap == null && onCityCameraTap == null
            ? null
            : (_, p) {
                final cam = _cityCameraAt(p);
                if (cam != null) {
                  onCityCameraTap!(cam);
                } else {
                  onTap?.call(p);
                }
              },
        onLongPress: onLongPress == null ? null : (_, p) => onLongPress!(p),
        onMapReady: () => onMoved?.call(bboxOf(controller.camera)),
        onPositionChanged: (camera, hasGesture) {
          if (hasGesture) onUserGesture?.call();
          // a pinch or double-tap zoom in progress: the heavy layers step aside until it ends
          if (hasGesture && gesture.zoom >= 0 && (lite || (camera.zoom - gesture.zoom).abs() > 0.001)) gesture.zooming.value = true;
          gesture.zoom = camera.zoom;
        },
        onMapEvent: (e) {
          if (e is MapEventMoveEnd || e is MapEventFlingAnimationEnd || e is MapEventDoubleTapZoomEnd || e is MapEventScrollWheelZoom) {
            gesture.zooming.value = false;
            onMoved?.call(bboxOf(e.camera));
          }
        },
      ),
      children: [
        if (provider != null)
          // dark tiles: one colour filter over the whole tile layer, not one per tile (a separate offscreen layer for
          // every tile on every frame of a pan or pinch)
          _darkened(
              provider.dark,
              TileLayer(
                key: ValueKey(provider.id),
                urlTemplate: provider.url,
                // kept on the phone: a return visit draws the map from disk
                tileProvider: baseMapTileProvider(),
                subdomains: provider.subdomains.isEmpty ? const ['a', 'b', 'c'] : provider.subdomains,
                userAgentPackageName: 'vn.trackerrt.app',
                maxNativeZoom: provider.maxZoom.toInt(),
                tileSize: provider.tileSize,
                zoomOffset: provider.zoomOffset,
                // "{r}" providers serve @2x tiles: crisp street names on high-density screens
                retinaMode: !lite && provider.url.contains('{r}') && RetinaMode.isHighDensity(context),
                keepBuffer: lite ? 1 : 2,
                panBuffer: 0,
                // no fade-in animation per tile: noticeably smoother panning on low-end phones
                tileDisplay: const TileDisplay.instantaneous(),
              )),
        for (final o in overlays)
          // opacity applied when painting each tile, not by an Opacity widget (which re-composites the whole layer
          // every frame while the map moves)
          TileLayer(
            key: ValueKey(o.id),
            urlTemplate: o.url,
            userAgentPackageName: 'vn.trackerrt.app',
            maxNativeZoom: o.maxZoom.clamp(1, 20).toInt(),
            tileDisplay: TileDisplay.instantaneous(opacity: o.opacity.clamp(0.0, 1.0)),
          ),
        if (outline.isNotEmpty)
          calm(PolygonLayer(
            polygons: [
              Polygon(
                points: const [LatLng(-85, -180), LatLng(-85, 180), LatLng(85, 180), LatLng(85, -180)],
                holePointsList: outline,
                color: const Color(0x470B1220),
              ),
            ],
          )),
        if (outline.isNotEmpty)
          calm(PolylineLayer(polylines: [for (final ring in outline) Polyline(points: ring, strokeWidth: 2, color: const Color(0xCCFFB020))])),
        if (heat.isNotEmpty)
          CircleLayer(
            circles: [
              for (final c in heat)
                CircleMarker(
                  point: c.point,
                  radius: 90 + (c.count.clamp(0, 20) * 6).toDouble(),
                  useRadiusInMeter: true,
                  color: c.color.withValues(alpha: 0.28),
                ),
            ],
          ),
        if (highlight.isNotEmpty)
          PolylineLayer(polylines: [
            for (final seg in highlight) Polyline(points: seg, strokeWidth: 18, color: (highlightColour ?? metroColour).withValues(alpha: 0.35)),
          ]),
        if (transitLines.isNotEmpty) _transitLayer(),
        if (transitStops.isNotEmpty || busStops.isNotEmpty)
          MarkerLayer(markers: [
            for (final st in transitStops)
              Marker(
                point: st.point,
                width: 28,
                height: 28,
                child: GestureDetector(
                  onTap: onStopTap == null ? null : () => onStopTap!(st),
                  child: const _StopBadge(metro: true),
                ),
              ),
            for (final st in busStops)
              if (st.mode == 'bus')
                Marker(
                  point: st.point,
                  width: 24,
                  height: 24,
                  child: GestureDetector(
                    onTap: onStopTap == null ? null : () => onStopTap!(st),
                    child: const Center(child: _StopBadge(metro: false)),
                  ),
                ),
          ]),
        if (predicted != null)
          calm(ValueListenableBuilder<List<FlowSegment>>(
            valueListenable: predicted!,
            builder: (_, segs, __) => PolylineLayer(
              // fewer points per road while zooming out: thousands of roads redraw on every frame of a pinch
              simplificationTolerance: lite ? 2.5 : 1.2,
              polylines: [
                for (final f in segs)
                  // solid and thin: dashes cost a lot to draw for thousands of roads
                  Polyline(points: f.points, strokeWidth: f.level == 0 ? 2.5 : 3.5, color: f.color.withValues(alpha: f.level == 0 ? 0.5 : 0.75)),
              ],
            ),
          )),
        if (flow != null)
          calm(ValueListenableBuilder<List<FlowSegment>>(
            valueListenable: flow!,
            builder: (_, segs, __) => PolylineLayer(
              simplificationTolerance: lite ? 2.5 : 1.2,
              polylines: [
                if (!lite)
                  for (final f in segs) Polyline(points: f.points, strokeWidth: 9, color: const Color(0xCCFFFFFF)),
                for (final f in segs) Polyline(points: f.points, strokeWidth: 5, color: f.color),
              ],
            ),
          )),
        PolylineLayer(
          polylines: [
            for (final r in reports)
              if (r.line != null && r.line!.length >= 2) Polyline(points: r.line!, strokeWidth: 6, color: Brand.typeColor(r.type).withValues(alpha: 0.8)),
            for (var i = 0; i < routes.length; i++)
              if (i != selectedRoute)
                Polyline(
                  points: routes[i].geometry,
                  strokeWidth: 6,
                  color: const Color(0xFF94A3B8),
                  borderStrokeWidth: 2,
                  borderColor: const Color(0x55000000),
                ),
            if (sel != null)
              Polyline(
                points: sel.geometry,
                strokeWidth: navigating ? 9 : 7,
                color: Brand.blue,
                borderStrokeWidth: 3,
                borderColor: const Color(0xAA0B1220),
              ),
            // Busy / jammed stretches of the selected route drawn over the blue line.
            if (sel != null)
              for (final run in sel.traffic)
                if (run.level > 0 && run.points.length >= 2)
                  Polyline(points: run.points, strokeWidth: navigating ? 9 : 7, color: FlowSegment.colors[run.level]),
            if (draftLine.length >= 2) Polyline(points: draftLine, strokeWidth: 5, color: Brand.amber),
          ],
        ),
        // Street names on top of the traffic colours and routes (and of satellite imagery), below the markers.
        if (provider != null)
          for (final url in provider.labels)
            TileLayer(
              key: ValueKey(url),
              urlTemplate: url,
              subdomains: provider.subdomains.isEmpty ? const ['a', 'b', 'c'] : provider.subdomains,
              userAgentPackageName: 'vn.trackerrt.app',
              maxNativeZoom: provider.maxZoom.clamp(1, 20).toInt(),
              retinaMode: url.contains('{r}') && RetinaMode.isHighDensity(context),
            ),
        if (cityCameras.isNotEmpty) calm(_CityCameraLayer(cameras: cityCameras, big: cityCameraIconsBig)),
        if (speedSigns.isNotEmpty)
          calm(MarkerLayer(markers: [
            for (final sg in speedSigns)
              Marker(
                point: sg.point,
                width: 26,
                height: 26,
                child: GestureDetector(
                  onTap: onSignTap == null ? null : () => onSignTap!(sg),
                  child: SpeedSignBadge(limit: sg.limit, size: 24),
                ),
              ),
          ])),
        if (cameras.isNotEmpty)
          calm(MarkerLayer(markers: [
            for (final c in cameras)
              Marker(
                point: c.point,
                width: 26,
                height: 26,
                child: Container(
                  decoration: BoxDecoration(
                    color: c.kind == 'speed' ? Colors.white : (c.kind == 'red_light' ? const Color(0xFF7F1D1D) : const Color(0xFF111827)),
                    shape: BoxShape.circle,
                    border: Border.all(color: c.kind == 'speed' ? const Color(0xFFDC2626) : Colors.white, width: c.kind == 'speed' ? 3 : 2),
                    boxShadow: const [BoxShadow(color: Color(0x59000000), blurRadius: 6, offset: Offset(0, 2))],
                  ),
                  alignment: Alignment.center,
                  child: c.kind == 'speed' && c.maxspeed != null
                      ? Text('${c.maxspeed}', style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Color(0xFF111827)))
                      : Icon(Icons.photo_camera_rounded, size: 14, color: c.kind == 'speed' ? const Color(0xFF111827) : Colors.white),
                ),
              ),
          ])),
        // report pins (each with a shadow) step aside during a pinch too, as on the web
        if (reports.isNotEmpty || pending.isNotEmpty)
          calm(MarkerLayer(markers: [
            for (final r in pending) _reportMarker(r, pending: true),
            for (final r in reports) _reportMarker(r),
          ])),
        MarkerLayer(
          markers: [
            for (final p in draftLine)
              Marker(
                point: p,
                width: 14,
                height: 14,
                child: Container(
                  decoration: BoxDecoration(color: Brand.amber, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 2)),
                ),
              ),
            if (draftPoint != null)
              Marker(
                  point: draftPoint!,
                  width: 40,
                  height: 48,
                  alignment: Alignment.topCenter,
                  child: const _Pin(color: Brand.amber, icon: Icons.add_location_alt_rounded)),
            if (from != null) Marker(point: from!, width: 24, height: 24, child: const _Endpoint(color: Brand.blue)),
            if (to != null) Marker(point: to!, width: 24, height: 24, child: const _Endpoint(color: Brand.danger)),
            if (user != null && userListenable == null)
              Marker(
                point: userOverride ?? user!.point,
                width: 48,
                height: 48,
                child: _UserDot(heading: user!.heading),
              ),
          ],
        ),
        if (userListenable != null)
          ValueListenableBuilder<Fix?>(
            valueListenable: userListenable!,
            builder: (_, fix, __) => fix == null
                ? const SizedBox.shrink()
                : MarkerLayer(markers: [
                    Marker(point: userOverride ?? fix.point, width: 48, height: 48, child: _UserDot(heading: fix.heading)),
                  ]),
          ),
        RichAttributionWidget(
          alignment: AttributionAlignment.bottomLeft,
          attributions: [TextSourceAttribution(provider?.attribution ?? '© OpenStreetMap contributors')],
        ),
      ],
    );
  }

  Marker _reportMarker(Report r, {bool pending = false}) => Marker(
        point: r.point,
        width: 40,
        height: 48,
        alignment: Alignment.topCenter,
        child: GestureDetector(
          onTap: () => onReportTap?.call(r),
          child: _Pin(color: pending ? const Color(0xFF94A3B8) : Brand.typeColor(r.type), icon: Brand.typeIcon(r.type), ring: r.severity == 'high'),
        ),
      );
}

/// Dark basemap from standard tiles: invert → hue-rotate(180°) → saturate(0.6) → brightness(0.9).
/// Same recipe as the web app's `.tiles-dark` CSS filter, so both clients look alike.
final ColorFilter _darkFilter = ColorFilter.matrix(_buildDarkMatrix());

List<double> _buildDarkMatrix() {
  // Hue-rotate(180°) per the CSS filter spec; rows sum to 1.
  const h = [
    [-0.574, 1.430, 0.144],
    [0.426, 0.430, 0.144],
    [0.426, 1.430, -0.856],
  ];
  const s = 0.6;
  final sat = [
    [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
  ];
  const brightness = 0.9;
  // M = brightness * sat * h * invert, where invert(x) = 255 - x  =>  linear part -(sat*h), offset 255*(row sums).
  final out = <double>[];
  for (var r = 0; r < 3; r++) {
    final row = List<double>.filled(3, 0);
    for (var c = 0; c < 3; c++) {
      for (var k = 0; k < 3; k++) {
        row[c] += sat[r][k] * h[k][c];
      }
    }
    final rowSum = row.reduce((a, b) => a + b);
    out.addAll([-row[0] * brightness, -row[1] * brightness, -row[2] * brightness, 0, 255 * rowSum * brightness]);
  }
  out.addAll([0, 0, 0, 1, 0]);
  return out;
}

Widget _darkened(bool dark, Widget tiles) => dark ? ColorFiltered(colorFilter: _darkFilter, child: tiles) : tiles;

class _Pin extends StatelessWidget {
  const _Pin({required this.color, required this.icon, this.ring = false});
  final Color color;
  final IconData icon;
  final bool ring;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(
            color: color,
            shape: BoxShape.circle,
            border: Border.all(color: Colors.white, width: 2.5),
            boxShadow: [
              if (ring) BoxShadow(color: color.withValues(alpha: 0.45), spreadRadius: 4),
              const BoxShadow(color: Color(0x55000000), blurRadius: 8, offset: Offset(0, 3)),
            ],
          ),
          child: Icon(icon, color: Colors.white, size: 19),
        ),
        CustomPaint(size: const Size(12, 8), painter: _TipPainter(color)),
      ],
    );
  }
}

class _TipPainter extends CustomPainter {
  _TipPainter(this.color);
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..moveTo(0, 0)
      ..lineTo(size.width, 0)
      ..lineTo(size.width / 2, size.height)
      ..close();
    canvas.drawPath(path, Paint()..color = Colors.white);
    final inner = Path()
      ..moveTo(2.5, 0)
      ..lineTo(size.width - 2.5, 0)
      ..lineTo(size.width / 2, size.height - 3)
      ..close();
    canvas.drawPath(inner, Paint()..color = color);
  }

  @override
  bool shouldRepaint(_TipPainter old) => old.color != color;
}

class _Endpoint extends StatelessWidget {
  const _Endpoint({required this.color});
  final Color color;
  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
          color: color,
          shape: BoxShape.circle,
          border: Border.all(color: Colors.white, width: 4),
          boxShadow: const [BoxShadow(color: Color(0x66000000), blurRadius: 8)],
        ),
      );
}

class _UserDot extends StatelessWidget {
  const _UserDot({required this.heading});
  final double heading;
  @override
  Widget build(BuildContext context) {
    return Stack(
      alignment: Alignment.center,
      children: [
        if (heading > 0)
          Transform.rotate(
            angle: heading * 3.1415926 / 180,
            child: const Icon(Icons.navigation_rounded, size: 44, color: Color(0x552563EB)),
          ),
        Container(
          width: 20,
          height: 20,
          decoration: BoxDecoration(
            color: Brand.blue,
            shape: BoxShape.circle,
            border: Border.all(color: Colors.white, width: 3),
            boxShadow: [BoxShadow(color: Brand.blue.withValues(alpha: 0.25), spreadRadius: 7)],
          ),
        ),
      ],
    );
  }
}

/// Round speed-limit sign: white disc, red ring, the number.
/// The city's traffic cameras: one badge image stamped in one draw call, only those in view.
class _CityCameraLayer extends StatelessWidget {
  const _CityCameraLayer({required this.cameras, required this.big});
  final List<CityCamera> cameras;
  final bool big;

  @override
  Widget build(BuildContext context) {
    final camera = MapCamera.of(context);
    return MobileLayerTransformer(
      child: CustomPaint(
        painter: _CityCameraPainter(cameras, camera, big ? 26 : 17, MediaQuery.devicePixelRatioOf(context)),
        size: Size(camera.size.x, camera.size.y),
        isComplex: true,
      ),
    );
  }
}

class _CityCameraPainter extends CustomPainter {
  _CityCameraPainter(this.cameras, this.camera, this.size, this.ratio);
  final List<CityCamera> cameras;
  final MapCamera camera;
  final double size;
  final double ratio;

  static final _badges = <String, ui.Image>{};

  /// White camera on slate with a white ring, as on the website.
  static ui.Image _badge(double size, double ratio) => _badges.putIfAbsent('$size@$ratio', () {
        final recorder = ui.PictureRecorder();
        final c = Canvas(recorder)..scale(ratio);
        final r = size / 2;
        c.drawCircle(Offset(r, r), r, Paint()..color = Colors.white);
        c.drawCircle(Offset(r, r), r - (size * 0.07 < 1 ? 1 : size * 0.07), Paint()..color = const Color(0xFF334155));
        final k = size * 0.66 / 24;
        c.translate(r - 12 * k, r - 12.2 * k);
        c.scale(k);
        final body = Path()
          ..moveTo(4, 7)
          ..lineTo(7, 7)
          ..lineTo(8.5, 5)
          ..lineTo(15.5, 5)
          ..lineTo(17, 7)
          ..lineTo(20, 7)
          ..arcToPoint(const Offset(21, 8), radius: const Radius.circular(1))
          ..lineTo(21, 18)
          ..arcToPoint(const Offset(20, 19), radius: const Radius.circular(1))
          ..lineTo(4, 19)
          ..arcToPoint(const Offset(3, 18), radius: const Radius.circular(1))
          ..lineTo(3, 8)
          ..arcToPoint(const Offset(4, 7), radius: const Radius.circular(1))
          ..close()
          ..addOval(Rect.fromCircle(center: const Offset(12, 13.5), radius: 3.5))
          ..fillType = PathFillType.evenOdd;
        c.drawPath(body, Paint()..color = Colors.white);
        final picture = recorder.endRecording();
        final px = (size * ratio).ceil();
        final image = picture.toImageSync(px, px);
        picture.dispose();
        return image;
      });

  @override
  void paint(Canvas canvas, Size canvasSize) {
    final badge = _badge(size, ratio);
    final half = badge.width / 2;
    final source = Rect.fromLTWH(0, 0, badge.width.toDouble(), badge.height.toDouble());
    final transforms = <RSTransform>[];
    final rects = <Rect>[];
    for (final c in cameras) {
      final o = camera.getOffsetFromOrigin(c.point);
      if (o.dx < -size || o.dy < -size || o.dx > canvasSize.width + size || o.dy > canvasSize.height + size) continue;
      transforms.add(RSTransform.fromComponents(rotation: 0, scale: 1 / ratio, anchorX: half, anchorY: half, translateX: o.dx, translateY: o.dy));
      rects.add(source);
    }
    if (transforms.isEmpty) return;
    canvas.drawAtlas(badge, transforms, rects, null, null, null, Paint()..filterQuality = FilterQuality.medium);
  }

  @override
  bool shouldRepaint(_CityCameraPainter old) => true;
}

class SpeedSignBadge extends StatelessWidget {
  const SpeedSignBadge({super.key, required this.limit, this.size = 24});
  final int limit;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: Colors.white,
          shape: BoxShape.circle,
          border: Border.all(color: const Color(0xFFDC2626), width: size / 8),
          boxShadow: const [BoxShadow(color: Color(0x59000000), blurRadius: 4, offset: Offset(0, 1))],
        ),
        child: Text('$limit', style: TextStyle(fontSize: size * 0.42, fontWeight: FontWeight.w800, color: const Color(0xFF111827), height: 1)),
      );
}

/// Bus stop (blue, bus) or metro station (magenta, train) badge.
class _StopBadge extends StatelessWidget {
  const _StopBadge({required this.metro});
  final bool metro;

  @override
  Widget build(BuildContext context) {
    final size = metro ? 26.0 : 20.0;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        // metro: line 1's colour (metro-projects.ts), clear of the traffic red
        color: metro ? TrtMap.metroColour : const Color(0xFF0284C7),
        borderRadius: BorderRadius.circular(metro ? 8 : 6),
        border: Border.all(color: Colors.white, width: 2),
        boxShadow: const [BoxShadow(color: Color(0x59000000), blurRadius: 4, offset: Offset(0, 1))],
      ),
      alignment: Alignment.center,
      child: Icon(metro ? Icons.subway_rounded : Icons.directions_bus_rounded, size: size * 0.62, color: Colors.white),
    );
  }
}
