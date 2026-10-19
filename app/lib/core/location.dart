import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';

class Fix {
  const Fix(this.point, this.accuracy, this.speed, this.heading);
  final LatLng point;
  final double accuracy;
  final double speed; // m/s
  final double heading;
}

/// GPS service shared by all screens. Handles permissions gracefully on every platform.
class LocationService {
  final fix = ValueNotifier<Fix?>(null);
  final error = ValueNotifier<String?>(null);
  StreamSubscription<Position>? _sub;

  /// Asks for permission when needed and starts the position stream.
  /// [error] then says why there is no position: 'disabled' (device location off), 'denied', 'deniedForever'.
  Future<bool> start() async {
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        error.value = 'disabled';
        return false;
      }
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
      if (perm == LocationPermission.deniedForever) {
        error.value = 'deniedForever';
        return false;
      }
      if (perm == LocationPermission.denied) {
        error.value = 'denied';
        return false;
      }
      final settings = defaultTargetPlatform == TargetPlatform.android
          ? AndroidSettings(accuracy: LocationAccuracy.bestForNavigation, distanceFilter: 3, intervalDuration: const Duration(seconds: 1))
          : const LocationSettings(accuracy: LocationAccuracy.bestForNavigation, distanceFilter: 3);
      await _sub?.cancel();
      _sub = Geolocator.getPositionStream(locationSettings: settings).listen(
        (p) {
          fix.value = Fix(LatLng(p.latitude, p.longitude), p.accuracy, p.speed < 0 ? 0 : p.speed, p.heading);
          error.value = null;
        },
        onError: (Object e) => error.value = e.toString(),
      );
      return true;
    } catch (e) {
      // Platforms without a location backend (e.g. some Linux desktops without GeoClue) degrade gracefully.
      error.value = e.toString();
      return false;
    }
  }

  /// Waits briefly for the first position after [start] (null when none arrives in time).
  Future<Fix?> firstFix({Duration timeout = const Duration(seconds: 10)}) async {
    if (fix.value != null) return fix.value;
    final done = Completer<Fix?>();
    void on() {
      if (fix.value != null && !done.isCompleted) done.complete(fix.value);
    }

    fix.addListener(on);
    try {
      return await done.future.timeout(timeout, onTimeout: () => null);
    } finally {
      fix.removeListener(on);
    }
  }

  /// Opens the page where the user can fix the problem in [error].
  Future<void> openSettings() async {
    try {
      if (error.value == 'disabled') {
        await Geolocator.openLocationSettings();
      } else {
        await Geolocator.openAppSettings();
      }
    } catch (_) {
      /* not available on this platform */
    }
  }

  void dispose() {
    _sub?.cancel();
    fix.dispose();
    error.dispose();
  }
}
