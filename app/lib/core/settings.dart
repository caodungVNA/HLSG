import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';

import 'i18n.dart';

/// Default API base URL. Override at build time: --dart-define=API_URL=https://map.example.com
const String kDefaultApiUrl = String.fromEnvironment('API_URL', defaultValue: '');

/// User preferences + anonymous device identity (signing in with Google is optional).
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

  /// After "Delete my data": start over with a fresh anonymous id.
  Future<void> resetDeviceId() async {
    await _prefs.setString('deviceId', const Uuid().v4().replaceAll('-', ''));
    notifyListeners();
  }

  /// Old server addresses (the site moved to incident404.com): a saved or built-in value pointing there is ignored.
  static const _retired = {'https://trackerrt.n2.tinhgon.xyz', 'https://trackerrt.n1.tinhgon.xyz'};
  static const _current = 'https://incident404.com';

  String get apiUrl {
    final saved = _prefs.getString('apiUrl');
    if (saved != null && saved.isNotEmpty && !_retired.contains(saved)) return saved;
    // The web build is served by the backend itself: talk to the server the page came from.
    if (kIsWeb) return Uri.base.origin;
    if (kDefaultApiUrl.isNotEmpty) return _retired.contains(kDefaultApiUrl) ? _current : kDefaultApiUrl;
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

  /// UI text size: 'md' (normal), 'lg' (default, larger than platform default), 'xl'. Scales text, not the map.
  String get textSize => switch (_prefs.getString('textSize')) { 'md' => 'md', 'xl' => 'xl', _ => 'lg' };
  set textSize(String v) {
    _prefs.setString('textSize', v);
    notifyListeners();
  }

  double get textScale => switch (textSize) { 'md' => 1.0, 'xl' => 1.3, _ => 1.15 };

  /// Third-party live traffic overlays (Google / TomTom) are on by default; only the ones switched off are stored.
  List<String> get trafficOverlaysOff => _prefs.getStringList('trafficOverlaysOff') ?? const [];
  bool trafficOverlayOn(String id) => !trafficOverlaysOff.contains(id);
  void setTrafficOverlay(String id, bool on) {
    final next = {...trafficOverlaysOff};
    on ? next.remove(id) : next.add(id);
    _prefs.setStringList('trafficOverlaysOff', next.toList());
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

  /// Lighter map for older / low-end phones: traffic colours also step aside while the map is dragged, plain-density
  /// tiles, simpler traffic lines without casings (see TrtMap).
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

  bool get showMetro => _prefs.getBool('metro') ?? true;
  set showMetro(bool v) {
    _prefs.setBool('metro', v);
    notifyListeners();
  }

  bool get showSigns => _prefs.getBool('signs') ?? true;
  set showSigns(bool v) {
    _prefs.setBool('signs', v);
    notifyListeners();
  }

  bool get showBus => _prefs.getBool('bus') ?? false;
  set showBus(bool v) {
    _prefs.setBool('bus', v);
    notifyListeners();
  }

  /// The last config and traffic camera list: the app starts from these at once, the fresh ones follow.
  String? get configCopy => _prefs.getString('configCopy');
  set configCopy(String? v) => v == null ? _prefs.remove('configCopy') : _prefs.setString('configCopy', v);
  String? get cityCamerasCopy => _prefs.getString('cityCamerasCopy');
  set cityCamerasCopy(String? v) => v == null ? _prefs.remove('cityCamerasCopy') : _prefs.setString('cityCamerasCopy', v);

  /// Last answer for the profile tab (this device's account and the leaderboard): shown at once while a fresh one loads.
  String? get profileCache => _prefs.getString('profileCache');
  set profileCache(String? v) {
    if (v == null) {
      _prefs.remove('profileCache');
    } else {
      _prefs.setString('profileCache', v);
    }
  }

  bool get showCityCameras => _prefs.getBool('citycams') ?? true;
  set showCityCameras(bool v) {
    _prefs.setBool('citycams', v);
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
