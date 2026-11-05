import 'package:flutter_map/flutter_map.dart';

/// The browser caches tiles by itself.
Future<void> initTileCache() async {}

final TileProvider _network = NetworkTileProvider();
TileProvider baseMapTileProvider() => _network;
