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

  Future<bool> start() async {
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        error.value = 'disabled';
        return false;
      }
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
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

  void dispose() {
    _sub?.cancel();
    fix.dispose();
    error.dispose();
  }
}
