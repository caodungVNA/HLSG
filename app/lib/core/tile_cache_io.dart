import 'dart:async';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

/// Base map tiles on disk, in the app's cache folder (Android clears it when it needs the room). Tile servers ask for this too:
/// a tile counts as fresh for two weeks; an older one is fetched again, and still used if the phone is offline.
class TileDiskCache {
  TileDiskCache(this.dir, {http.Client? client, this.maxAge = const Duration(days: 14), this.maxFiles = 4000}) : _client = client ?? http.Client();

  final Directory dir;
  final Duration maxAge;
  final int maxFiles;
  final http.Client _client;

  // FNV-1a over the address: a short, safe file name
  File _file(String url) {
    var h = 0xcbf29ce484222325;
    for (final c in url.codeUnits) {
      h = (h ^ c) * 0x100000001b3;
    }
    return File('${dir.path}/${h.toUnsigned(64).toRadixString(16)}_${url.length}.tile');
  }

  Future<Uint8List> bytes(String url, Map<String, String> headers) async {
    final file = _file(url);
    Uint8List? old;
    try {
      final stat = await file.stat();
      if (stat.type == FileSystemEntityType.file && stat.size > 0) {
        final disk = await file.readAsBytes();
        if (DateTime.now().difference(stat.modified) < maxAge) return disk;
        old = disk;
      }
    } catch (_) {/* not usable: from the network */}
    try {
      final res = await _client.get(Uri.parse(url), headers: headers).timeout(const Duration(seconds: 20));
      if (res.statusCode != 200) throw HttpException('tile HTTP ${res.statusCode}', uri: Uri.parse(url));
      unawaited(_store(file, res.bodyBytes));
      return res.bodyBytes;
    } catch (_) {
      if (old != null) return old;
      rethrow;
    }
  }

  // written aside and renamed, so a cut-off write never leaves half a tile
  Future<void> _store(File file, Uint8List data) async {
    try {
      final tmp = File('${file.path}.${data.length}.tmp');
      await tmp.writeAsBytes(data, flush: false);
      await tmp.rename(file.path);
    } catch (_) {/* a full disk only means no cache */}
  }

  /// Keeps the folder at [maxFiles] tiles, dropping the oldest.
  Future<void> prune() async {
    final files = <(File, DateTime)>[];
    await for (final e in dir.list(followLinks: false)) {
      if (e is File) {
        try {
          files.add((e, (await e.stat()).modified));
        } catch (_) {}
      }
    }
    if (files.length <= maxFiles) return;
    files.sort((a, b) => a.$2.compareTo(b.$2));
    for (final (f, _) in files.take(files.length - (maxFiles * 0.8).floor())) {
      try {
        await f.delete();
      } catch (_) {}
    }
  }
}

class _DiskTile extends ImageProvider<_DiskTile> {
  const _DiskTile(this.url, this.headers, this.cache);
  final String url;
  final Map<String, String> headers;
  final TileDiskCache cache;

  @override
  Future<_DiskTile> obtainKey(ImageConfiguration configuration) => SynchronousFuture(this);

  @override
  ImageStreamCompleter loadImage(_DiskTile key, ImageDecoderCallback decode) =>
      MultiFrameImageStreamCompleter(codec: _load(decode), scale: 1, debugLabel: url);

  Future<ui.Codec> _load(ImageDecoderCallback decode) async => decode(await ui.ImmutableBuffer.fromUint8List(await cache.bytes(url, headers)));

  @override
  bool operator ==(Object other) => other is _DiskTile && other.url == url;

  @override
  int get hashCode => url.hashCode;
}

class CachedTileProvider extends TileProvider {
  CachedTileProvider(this.cache);
  final TileDiskCache cache;

  @override
  ImageProvider getImage(TileCoordinates coordinates, TileLayer options) => _DiskTile(getTileUrl(coordinates, options), headers, cache);
}

TileProvider _provider = NetworkTileProvider();

/// One provider for the app's life: the map rebuilds often and a new provider would reload its tiles.
TileProvider baseMapTileProvider() => _provider;

/// Called once before the app starts (a few ms).
Future<void> initTileCache() async {
  try {
    final dir = Directory('${(await getTemporaryDirectory()).path}/map_tiles');
    await dir.create(recursive: true);
    final cache = TileDiskCache(dir);
    _provider = CachedTileProvider(cache);
    // long after the start: the first seconds belong to the map
    Timer(const Duration(seconds: 30), () => unawaited(cache.prune().catchError((_) {})));
  } catch (_) {/* no folder: no cache */}
}
