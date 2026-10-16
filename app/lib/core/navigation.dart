import 'dart:math' as math;

import 'package:latlong2/latlong.dart';

import 'models.dart';

const _distance = Distance();

class Projection {
  const Projection(this.dist, this.index, this.along, this.point);
  final double dist; // meters from the line
  final int index; // segment index
  final double along; // meters from line start
  final LatLng point; // closest point on line
}

/// Closest point on a polyline (local equirectangular projection; accurate at city scale).
Projection projectOnLine(LatLng p, List<LatLng> line) {
  final k = math.cos(p.latitude * math.pi / 180);
  var best = Projection(double.infinity, 0, 0, line.first);
  var acc = 0.0;
  for (var i = 0; i + 1 < line.length; i++) {
    final a = line[i], b = line[i + 1];
    final ax = (a.longitude - p.longitude) * k, ay = a.latitude - p.latitude;
    final bx = (b.longitude - p.longitude) * k, by = b.latitude - p.latitude;
    final dx = bx - ax, dy = by - ay;
    final len2 = dx * dx + dy * dy;
    var t = len2 > 0 ? -(ax * dx + ay * dy) / len2 : 0.0;
    t = t.clamp(0.0, 1.0);
    final cx = ax + t * dx, cy = ay + t * dy;
    final d = math.sqrt(cx * cx + cy * cy) * 111195.0;
    final segLen = _distance.as(LengthUnit.Meter, a, b);
    if (d < best.dist) {
      best = Projection(
          d, i, acc + segLen * t, LatLng(a.latitude + (b.latitude - a.latitude) * t, a.longitude + (b.longitude - a.longitude) * t));
    }
    acc += segLen;
  }
  return best;
}

double lineLength(List<LatLng> line) {
  var acc = 0.0;
  for (var i = 0; i + 1 < line.length; i++) {
    acc += _distance.as(LengthUnit.Meter, line[i], line[i + 1]);
  }
  return acc;
}

class NavProgress {
  const NavProgress({
    required this.stepIndex,
    required this.nextStep,
    required this.distToManeuver,
    required this.remainingDistance,
    required this.remainingDuration,
    required this.offRoute,
    required this.arrived,
    required this.snapped,
  });
  final int stepIndex;
  final RouteStep? nextStep;
  final double distToManeuver;
  final double remainingDistance;
  final double remainingDuration;
  final bool offRoute;
  final bool arrived;
  final LatLng? snapped;
}

/// Turn-by-turn progress tracker with hysteresis for off-route detection and one-shot voice prompts.
class RouteTracker {
  RouteTracker(this.route)
      : _stepAlong = route.steps.map((s) => projectOnLine(s.point, route.geometry).along).toList(),
        _total = lineLength(route.geometry);

  final PlannedRoute route;
  final List<double> _stepAlong;
  final double _total;
  int _offCount = 0;
  final Set<String> _spoken = {};

  static const offRouteMeters = 45.0;
  static const offRouteFixes = 3;
  static const arriveMeters = 25.0;

  NavProgress update(LatLng pos, double accuracy) {
    final proj = projectOnLine(pos, route.geometry);
    final tolerance = offRouteMeters + math.min(50, accuracy * 0.5);
    _offCount = proj.dist > tolerance ? _offCount + 1 : 0;
    final off = _offCount >= offRouteFixes;
    if (off) _offCount = 0;

    var stepIndex = 0;
    for (var i = 0; i < _stepAlong.length; i++) {
      if (_stepAlong[i] <= proj.along + 5) stepIndex = i;
    }
    final next = math.min(stepIndex + 1, route.steps.length - 1);
    final remaining = math.max(0.0, _total - proj.along);
    final end = route.geometry.last;
    final arrived = _distance.as(LengthUnit.Meter, pos, end) < arriveMeters || remaining < arriveMeters;
    return NavProgress(
      stepIndex: stepIndex,
      nextStep: route.steps.isEmpty ? null : route.steps[next],
      distToManeuver: math.max(0, _stepAlong.isEmpty ? 0 : _stepAlong[next] - proj.along),
      remainingDistance: remaining,
      remainingDuration: route.duration * (remaining / math.max(1, _total)),
      offRoute: off,
      arrived: arrived,
      snapped: proj.dist < tolerance ? proj.point : null,
    );
  }

  /// Returns a phrase to speak (once per threshold), or null.
  String? prompt(NavProgress p, String lang) {
    String? once(String key, String text) => _spoken.add(key) ? text : null;
    if (p.arrived) return once('arrive', lang == 'vi' ? 'Bạn đã đến nơi' : 'You have arrived');
    final s = p.nextStep;
    if (s == null) return null;
    final idx = route.steps.indexOf(s);
    String lower(String x) => x.isEmpty ? x : x[0].toLowerCase() + x.substring(1);
    String inM(int m) => lang == 'vi' ? 'Sau $m mét, ' : 'In $m meters, ';
    if (p.distToManeuver < 40) return once('$idx:now', s.instruction);
    if (p.distToManeuver < 180) return once('$idx:150', inM((p.distToManeuver / 10).round() * 10) + lower(s.instruction));
    if (p.distToManeuver > 400 && p.distToManeuver < 550) return once('$idx:500', inM(500) + lower(s.instruction));
    return null;
  }
}
