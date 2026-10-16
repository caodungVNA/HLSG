import 'package:flutter_test/flutter_test.dart';
import 'package:trackerrt/screens/mod_screen.dart';

void main() {
  test('avatar initials: first + last word, Unicode-safe, single word gives one letter', () {
    expect(TeamAvatar.initials('Cao Dũng'), 'CD');
    expect(TeamAvatar.initials('Nguyễn Thị Lan'), 'NL');
    expect(TeamAvatar.initials('đức'), 'Đ');
    expect(TeamAvatar.initials('lan.nguyen'), 'LN');
    expect(TeamAvatar.initials('caodung'), 'C');
    expect(TeamAvatar.initials('   '), '?');
  });
}
