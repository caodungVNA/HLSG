import 'package:flutter/material.dart';

/// Corners: the scale in DESIGN.md. What touches an edge of the screen is square on that side and rounded only where it faces
/// the map, so it looks right on phones with rounded and with square screen corners alike.
class Radii {
  static const row = 10.0;
  static const control = 14.0;
  static const field = 14.0;
  static const fab = 14.0;
  static const card = 22.0;
  static const sheet = 26.0;
  static const pill = 999.0;
  static const sheetTop = BorderRadius.vertical(top: Radius.circular(sheet));
  static const sheetBottom = BorderRadius.vertical(bottom: Radius.circular(sheet));
}

/// The bars docked to the top and bottom of the screen, without the system's insets.
const kTopBarHeight = 56.0;
const kTabBarHeight = 64.0;

class Brand {
  // "Hướng A · Bản đồ tràn màn hình" like the web (2026-11-18): cool neutral greys, white cards over the map and one
  // coral accent (a deeper shade of the logo's coral, for contrast on white)
  static const ink = Color(0xFF1C1C1E);
  static const paper = Color(0xFFF2F2F7);
  static const paperDark = Color(0xFF111113);
  static const card = Color(0xFFFFFFFF);
  static const cardDark = Color(0xFF1C1C1E);
  static const amber = Color(0xFFF5A524);
  static const amberInk = Color(0xFF2B1A00);
  static const accent = Color(0xFFC73A22);
  static const accentDark = Color(0xFFFF6A4D);
  static const mint = Color(0xFF10B981);
  static const blue = Color(0xFF0B4EA2);
  static const blueDark = Color(0xFF3B7BE0);
  static const ok = Color(0xFF15803D);
  static const danger = Color(0xFFDC2626);
  static const warn = Color(0xFFD97706);

  static const typeColors = <String, Color>{
    'construction': Color(0xFFF59E0B),
    'metro_works': Color(0xFFF97316),
    'closure': Color(0xFFEF4444),
    'accident': Color(0xFFE11D48),
    'jam': Color(0xFFA855F7),
    'flood': Color(0xFF0EA5E9),
    'hazard': Color(0xFFEAB308),
    'police': Color(0xFF3B82F6),
    'speed_camera': Color(0xFFBE123C),
    'map_edit': Color(0xFF14B8A6),
  };

  static const typeIcons = <String, IconData>{
    'construction': Icons.construction_rounded,
    'metro_works': Icons.subway_rounded,
    'closure': Icons.do_not_disturb_on_rounded,
    'accident': Icons.car_crash_rounded,
    'jam': Icons.traffic_rounded,
    'flood': Icons.water_rounded,
    'hazard': Icons.warning_amber_rounded,
    'police': Icons.local_police_rounded,
    'speed_camera': Icons.photo_camera_rounded,
    'map_edit': Icons.edit_road_rounded,
  };

  static Color typeColor(String t) => typeColors[t] ?? const Color(0xFF64748B);
  static IconData typeIcon(String t) => typeIcons[t] ?? Icons.info_outline_rounded;

  static IconData maneuverIcon(String m) => switch (m) {
        'left' => Icons.turn_left_rounded,
        'slight_left' => Icons.turn_slight_left_rounded,
        'sharp_left' => Icons.turn_sharp_left_rounded,
        'right' => Icons.turn_right_rounded,
        'slight_right' => Icons.turn_slight_right_rounded,
        'sharp_right' => Icons.turn_sharp_right_rounded,
        'uturn' => Icons.u_turn_left_rounded,
        'arrive' => Icons.place_rounded,
        _ => Icons.straight_rounded,
      };
}

ThemeData buildTheme(Brightness b) {
  final dark = b == Brightness.dark;
  final scheme = ColorScheme.fromSeed(
    seedColor: Brand.accent,
    brightness: b,
    surface: dark ? Brand.cardDark : Brand.card,
    onSurface: dark ? Brand.paper : Brand.ink,
    outline: dark ? const Color(0xFF48484A) : const Color(0xFFD1D1D6),
    outlineVariant: dark ? const Color(0xFF2C2C2E) : const Color(0xFFE5E5EA),
    surfaceContainerLowest: dark ? Brand.paperDark : Colors.white,
    surfaceContainerLow: dark ? const Color(0xFF232325) : const Color(0xFFF7F7FA),
    surfaceContainer: dark ? const Color(0xFF2C2C2E) : const Color(0xFFEFEFF2),
    surfaceContainerHigh: dark ? const Color(0xFF333336) : const Color(0xFFE9E9EE),
    surfaceContainerHighest: dark ? const Color(0xFF3A3A3C) : const Color(0xFFE5E5EA),
    primary: dark ? Brand.accentDark : Brand.accent,
    onPrimary: Colors.white,
    secondary: Brand.amber,
  );
  return ThemeData(
    useMaterial3: true,
    brightness: b,
    colorScheme: scheme,
    scaffoldBackgroundColor: dark ? Brand.paperDark : Brand.paper,
    fontFamily: null, // platform default; Vietnamese diacritics render correctly with system fonts
    visualDensity: VisualDensity.standard,
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.control)),
        minimumSize: const Size(52, 52),
        textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.control)), minimumSize: const Size(48, 48)),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.control))),
    ),
    iconButtonTheme: IconButtonThemeData(
      style: IconButton.styleFrom(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.field))),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: dark ? Brand.cardDark : Brand.card,
      border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Radii.control), borderSide: BorderSide(color: dark ? const Color(0xFF48484A) : const Color(0xFFD1D1D6))),
      enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Radii.control), borderSide: BorderSide(color: dark ? const Color(0xFF48484A) : const Color(0xFFD1D1D6))),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(
        shape: WidgetStateProperty.all(RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.control))),
        minimumSize: WidgetStateProperty.all(const Size(48, 48)),
      ),
    ),
    listTileTheme: ListTileThemeData(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.control))),
    chipTheme: const ChipThemeData(shape: StadiumBorder()),
    dialogTheme: DialogThemeData(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.sheet))),
    bottomSheetTheme: const BottomSheetThemeData(shape: RoundedRectangleBorder(borderRadius: Radii.sheetTop)),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.control)),
      // above the tab bar
      insetPadding: const EdgeInsets.fromLTRB(12, 0, 12, kTabBarHeight + 8),
    ),
  );
}
