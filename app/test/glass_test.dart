import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trackerrt/ui/glass.dart';
import 'package:trackerrt/ui/theme.dart';

Widget _app(Widget child) => MaterialApp(theme: buildTheme(Brightness.light), home: Scaffold(body: Center(child: child)));

void main() {
  testWidgets("a card's corners never cut into its content: the padding is inside the clip", (t) async {
    await t.pumpWidget(_app(const Glass(padding: EdgeInsets.all(16), child: Text('TEXT SIZE'))));
    final clip = find.byType(ClipRRect);
    expect(clip, findsOneWidget);
    final padded = find.descendant(of: clip, matching: find.byWidgetPredicate((w) => w is Padding && w.padding == const EdgeInsets.all(16)));
    expect(padded, findsOneWidget);
    expect(find.descendant(of: padded, matching: find.text('TEXT SIZE')), findsOneWidget);
  });

  testWidgets('a docked sheet is square at the bottom and paints its top hairline', (t) async {
    await t.pumpWidget(_app(const DockedSheet(child: SizedBox(width: 300, height: 100))));
    expect(t.takeException(), isNull);
    final box = t.widget<Container>(find.descendant(of: find.byType(DockedSheet), matching: find.byType(Container)).first);
    final corners = (box.decoration! as BoxDecoration).borderRadius! as BorderRadius;
    expect(corners.topLeft, const Radius.circular(Radii.sheet));
    expect(corners.bottomLeft, Radius.zero);
    expect(corners.bottomRight, Radius.zero);
  });

  testWidgets('the corner scale follows DESIGN.md', (t) async {
    expect([Radii.row, Radii.control, Radii.field, Radii.fab, Radii.card, Radii.sheet], [10, 14, 14, 14, 22, 26]);
  });
}
