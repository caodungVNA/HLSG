import 'package:flutter/material.dart';

class Brand {
  static const ink = Color(0xFF0B1220);
  static const amber = Color(0xFFFFB020);
  static const amberInk = Color(0xFF2B1B00);
  static const mint = Color(0xFF2EE6A6);
  static const blue = Color(0xFF2563EB);
  static const ok = Color(0xFF12A150);
  static const danger = Color(0xFFE5484D);
  static const warn = Color(0xFFF59E0B);

  static const typeColors = <String, Color>{
    'construction': Color(0xFFF59E0B),
    'metro_works': Color(0xFFF97316),
    'closure': Color(0xFFEF4444),
    'accident': Color(0xFFE11D48),
    'jam': Color(0xFFA855F7),
    'flood': Color(0xFF0EA5E9),
    'hazard': Color(0xFFEAB308),
    'police': Color(0xFF3B82F6),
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
    seedColor: Brand.blue,
    brightness: b,
    surface: dark ? const Color(0xFF111A2B) : Colors.white,
    primary: dark ? Brand.amber : Brand.ink,
    onPrimary: dark ? Brand.amberInk : Colors.white,
    secondary: Brand.amber,
  );
  return ThemeData(
    useMaterial3: true,
    brightness: b,
    colorScheme: scheme,
    scaffoldBackgroundColor: dark ? const Color(0xFF070C16) : const Color(0xFFEEF1F7),
    fontFamily: null, // platform default; Vietnamese diacritics render correctly with system fonts
    visualDensity: VisualDensity.standard,
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        shape: const StadiumBorder(),
        minimumSize: const Size(48, 48),
        textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(shape: const StadiumBorder(), minimumSize: const Size(44, 44)),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: dark ? Colors.white.withValues(alpha: 0.06) : Colors.white.withValues(alpha: 0.7),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(shape: WidgetStateProperty.all(const StadiumBorder())),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    ),
  );
}
