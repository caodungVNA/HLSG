import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';

import 'i18n.dart';

/// Default API base URL. Override at build time: --dart-define=API_URL=https://map.example.com
const String kDefaultApiUrl = String.fromEnvironment('API_URL', defaultValue: '');

/// User preferences + anonymous device identity (no login required).
class AppSettings extends ChangeNotifier {
  AppSettings._(this._prefs);
  final SharedPreferences _prefs;

  static Future<AppSettings> load() async {
    final prefs = await SharedPreferences.getInstance();
    final s = AppSettings._(prefs);
    if (prefs.getString('deviceId') == null) {
      await prefs.setString('deviceId', const Uuid().v4().replaceAll('-', ''));
    }
    return s;
  }

  String get deviceId => _prefs.getString('deviceId')!;

  String get apiUrl {
    final saved = _prefs.getString('apiUrl');
    if (saved != null && saved.isNotEmpty) return saved;
    if (kDefaultApiUrl.isNotEmpty) return kDefaultApiUrl;
    // Web builds are served by the backend itself.
    if (kIsWeb) return Uri.base.origin;
    // Android emulator reaches the host machine via 10.0.2.2.
    if (defaultTargetPlatform == TargetPlatform.android) return 'http://10.0.2.2:8080';
    return 'http://localhost:8080';
  }

  set apiUrl(String v) {
    _prefs.setString('apiUrl', v.trim().replaceAll(RegExp(r'/+$'), ''));
    notifyListeners();
  }

  ThemeMode get themeMode => switch (_prefs.getString('theme')) {
        'light' => ThemeMode.light,
        'dark' => ThemeMode.dark,
        _ => ThemeMode.system,
      };
  set themeMode(ThemeMode m) {
    _prefs.setString('theme', m.name);
    notifyListeners();
  }

  String get lang {
    final saved = _prefs.getString('lang');
    if (saved == 'vi' || saved == 'en') return saved!;
    final sys = WidgetsBinding.instance.platformDispatcher.locale.languageCode;
    return sys == 'vi' ? 'vi' : 'en';
  }

  set lang(String v) {
    _prefs.setString('lang', v);
    notifyListeners();
  }

  S get s => S(lang);

  /// 0 = crystal clear glass, 1 = fully frosted.
  double get glass => _prefs.getDouble('glass') ?? 0.45;
  set glass(double v) {
    _prefs.setDouble('glass', v.clamp(0, 1));
    notifyListeners();
  }

  String? get providerId => _prefs.getString('provider');
  set providerId(String? v) {
    if (v == null) {
      _prefs.remove('provider');
    } else {
      _prefs.setString('provider', v);
    }
    notifyListeners();
  }

  /// Turns off backdrop blur and heavy effects for older / low-end devices.
  bool get performanceMode => _prefs.getBool('performanceMode') ?? false;
  set performanceMode(bool v) {
    _prefs.setBool('performanceMode', v);
    notifyListeners();
  }

  bool get voice => _prefs.getBool('voice') ?? true;
  set voice(bool v) {
    _prefs.setBool('voice', v);
    notifyListeners();
  }

  bool get showTraffic => _prefs.getBool('traffic') ?? true;
  set showTraffic(bool v) {
    _prefs.setBool('traffic', v);
    notifyListeners();
  }
}

/// Inherited access to settings anywhere in the tree; rebuilds dependents on change.
class SettingsScope extends InheritedNotifier<AppSettings> {
  const SettingsScope({super.key, required AppSettings settings, required super.child}) : super(notifier: settings);

  static AppSettings of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<SettingsScope>()!.notifier!;
}
