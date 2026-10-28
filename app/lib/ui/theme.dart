import 'package:flutter/material.dart';

class Brand {
  // minimal: neutral surfaces and one warm coral accent taken from the logo
  static const ink = Color(0xFF1C1C1E);
  static const amber = Color(0xFFF5A524);
  static const amberInk = Color(0xFF2B1A00);
  static const accent = Color(0xFFF0533C);
  static const accentDark = Color(0xFFFF6A52);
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
    surface: dark ? const Color(0xFF1C1C1E) : Colors.white,
    primary: dark ? Brand.accentDark : Brand.accent,
    onPrimary: Colors.white,
    secondary: Brand.amber,
  );
  return ThemeData(
    useMaterial3: true,
    brightness: b,
    colorScheme: scheme,
    scaffoldBackgroundColor: dark ? const Color(0xFF0B0B0D) : const Color(0xFFF5F5F7),
    fontFamily: null, // platform default; Vietnamese diacritics render correctly with system fonts
    visualDensity: VisualDensity.standard,
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        minimumSize: const Size(52, 52),
        textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style:
          OutlinedButton.styleFrom(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)), minimumSize: const Size(48, 48)),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: dark ? const Color(0xFF1A2433) : Colors.white,
      border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: dark ? const Color(0xFF34435A) : const Color(0xFFCBD3DD))),
      enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: dark ? const Color(0xFF34435A) : const Color(0xFFCBD3DD))),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(
        shape: WidgetStateProperty.all(RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))),
        minimumSize: WidgetStateProperty.all(const Size(48, 48)),
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    ),
  );
}
