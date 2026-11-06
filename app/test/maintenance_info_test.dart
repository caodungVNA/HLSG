import 'package:flutter_test/flutter_test.dart';
import 'package:trackerrt/core/models.dart';

void main() {
  test('the service stopped: on, with its own flag', () {
    final m = MaintenanceInfo.fromJson({'on': true, 'message': 'Dừng', 'until': null, 'at': 1, 'endOfLife': true});
    expect(m.on, isTrue);
    expect(m.endOfLife, isTrue);
    expect(m.message, 'Dừng');
  });

  test('plain maintenance, and an older server that does not send the flag', () {
    expect(MaintenanceInfo.fromJson({'on': true, 'endOfLife': false}).endOfLife, isFalse);
    expect(MaintenanceInfo.fromJson({'on': true}).endOfLife, isFalse);
  });
}
