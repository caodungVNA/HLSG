import 'package:flutter/material.dart';

import 'api.dart';
import 'location.dart';
import 'models.dart';
import 'realtime.dart';
import 'settings.dart';

/// Long-lived services shared across the widget tree.
class Services {
  Services(this.settings)
      : api = Api(settings),
        location = LocationService();

  final AppSettings settings;
  final Api api;
  final LocationService location;
  Realtime? _realtime;
  Realtime? _modRealtime;
  final config = ValueNotifier<AppConfig?>(null);
  final configError = ValueNotifier<String?>(null);
  final maintenance = ValueNotifier<MaintenanceInfo?>(null);

  Realtime get realtime {
    if (_realtime == null || _realtime!.url != settings.apiUrl) {
      _realtime?.dispose();
      _realtime = Realtime(url: settings.apiUrl, deviceId: settings.deviceId)
        ..onMaintenance = ((m) => maintenance.value = m)
        ..connect();
    }
    return _realtime!;
  }

  Realtime modRealtime() {
    if (_modRealtime == null || _modRealtime!.url != settings.apiUrl) {
      _modRealtime?.dispose();
      _modRealtime = Realtime(url: settings.apiUrl, deviceId: settings.deviceId, moderator: true, cookie: api.sessionCookie)..connect();
    }
    return _modRealtime!;
  }

  void closeMod() {
    _modRealtime?.dispose();
    _modRealtime = null;
  }

  /// Loads config with retry; refreshed every 10 minutes so tile sessions/providers never go stale.
  Future<void> loadConfig() async {
    var attempt = 0;
    while (true) {
      try {
        api.onMaintenance ??= (m) => maintenance.value = m;
        final c = await api.config();
        config.value = c;
        maintenance.value = c.maintenance;
        configError.value = null;
        return;
      } catch (e) {
        configError.value = e.toString();
        attempt++;
        await Future<void>.delayed(Duration(milliseconds: (500 * (1 << attempt.clamp(0, 5))).clamp(500, 10000)));
      }
    }
  }

  TileProviderInfo? provider(Brightness b) {
    final list = config.value?.providers ?? const [];
    if (list.isEmpty) return null;
    // "osm-dark" recolours every tile on the device (slow to pan); natively dark tiles are used instead.
    final id = settings.providerId == 'osm-dark' ? null : settings.providerId;
    for (final p in list) {
      if (p.id == id) return p;
    }
    final fallbackId = b == Brightness.dark ? 'esri-dark' : 'osm';
    return list.firstWhere((p) => p.id == fallbackId, orElse: () => list.first);
  }
}

class ServicesScope extends InheritedWidget {
  const ServicesScope({super.key, required this.services, required super.child});
  final Services services;

  static Services of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<ServicesScope>()!.services;

  @override
  bool updateShouldNotify(ServicesScope oldWidget) => oldWidget.services != services;
}
