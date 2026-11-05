// The base map's tiles kept on the phone: a return visit draws the map from disk (the browser build has its own cache).
export 'tile_cache_io.dart' if (dart.library.js_interop) 'tile_cache_web.dart';
