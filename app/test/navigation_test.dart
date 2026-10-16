import 'package:flutter_test/flutter_test.dart';
import 'package:latlong2/latlong.dart';
import 'package:trackerrt/core/i18n.dart';
import 'package:trackerrt/core/models.dart';
import 'package:trackerrt/core/navigation.dart';

PlannedRoute _route() => PlannedRoute.fromJson({
      'id': 'r1',
      'distance': 444,
      'duration': 60,
      'durationFreeFlow': 60,
      'geometry': [
        [10.770, 106.690],
        [10.772, 106.690],
        [10.772, 106.692],
      ],
      'steps': [
        {'instruction': 'Head north', 'maneuver': 'depart', 'name': 'A', 'distance': 222, 'duration': 30, 'lat': 10.770, 'lng': 106.690},
        {'instruction': 'Turn right onto B', 'maneuver': 'right', 'name': 'B', 'distance': 222, 'duration': 30, 'lat': 10.772, 'lng': 106.690},
        {'instruction': 'Arrive', 'maneuver': 'arrive', 'name': '', 'distance': 0, 'duration': 0, 'lat': 10.772, 'lng': 106.692},
      ],
      'hazardReportIds': [],
      'crowd': {'othersOnRoute': 0},
      'passesClosure': false,
      'label': 'Fastest',
    });

void main() {
  test('projection finds along-distance on the line', () {
    final r = _route();
    final p = projectOnLine(const LatLng(10.771, 106.6901), r.geometry);
    expect(p.dist, lessThan(20));
    expect(p.along, closeTo(111, 5));
  });

  test('tracker reports next maneuver and distance', () {
    final t = RouteTracker(_route());
    final p = t.update(const LatLng(10.771, 106.690), 5);
    expect(p.nextStep!.maneuver, 'right');
    expect(p.distToManeuver, closeTo(111, 6));
    expect(p.offRoute, isFalse);
    expect(p.arrived, isFalse);
  });

  test('off-route requires several consecutive bad fixes', () {
    final t = RouteTracker(_route());
    const far = LatLng(10.780, 106.700);
    expect(t.update(far, 5).offRoute, isFalse);
    expect(t.update(far, 5).offRoute, isFalse);
    expect(t.update(far, 5).offRoute, isTrue);
  });

  test('arrival near the end', () {
    final t = RouteTracker(_route());
    expect(t.update(const LatLng(10.772, 106.6919), 5).arrived, isTrue);
  });

  test('voice prompts fire once per threshold', () {
    final t = RouteTracker(_route());
    final p = t.update(const LatLng(10.7719, 106.690), 5);
    expect(t.prompt(p, 'en'), isNotNull);
    expect(t.prompt(p, 'en'), isNull);
  });

  test('formatting is localized', () {
    expect(fmtDistance(1530, 'vi'), '1,5 km');
    expect(fmtDistance(1530, 'en'), '1.5 km');
    expect(fmtDuration(125 * 60, 'en'), '2 h 5 min');
    expect(S('vi').t('directions'), 'Chỉ đường');
    expect(S('en').t('directions'), 'Directions');
  });
}
