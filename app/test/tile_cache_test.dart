import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:trackerrt/core/tile_cache_io.dart';

void main() {
  late Directory dir;
  var calls = 0;
  var online = true;
  final client = MockClient((req) async {
    calls++;
    if (!online) throw const SocketException('offline');
    if (req.url.path.endsWith('missing.png')) return http.Response('no', 404);
    return http.Response.bytes(Uint8List.fromList([1, 2, 3, calls]), 200);
  });

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('tiles');
    calls = 0;
    online = true;
  });
  tearDown(() => dir.delete(recursive: true));

  // a written tile lands a moment after the answer
  Future<void> settle() => Future<void>.delayed(const Duration(milliseconds: 150));
  File only() => dir.listSync().whereType<File>().single;

  test('a tile comes from the network once, then from disk, also without a network', () async {
    final c = TileDiskCache(dir, client: client);
    final a = await c.bytes('https://t/1/2/3.png', const {});
    await settle();
    online = false;
    final b = await c.bytes('https://t/1/2/3.png', const {});
    expect(calls, 1);
    expect(b, a);
  });

  test('an old tile is fetched again; offline, the old copy still draws the map', () async {
    final c = TileDiskCache(dir, client: client, maxAge: const Duration(days: 14));
    final first = await c.bytes('https://t/4/5/6.png', const {});
    await settle();
    only().setLastModifiedSync(DateTime.now().subtract(const Duration(days: 15)));
    final fresh = await c.bytes('https://t/4/5/6.png', const {});
    expect(calls, 2);
    expect(fresh, isNot(first));
    await settle();
    only().setLastModifiedSync(DateTime.now().subtract(const Duration(days: 15)));
    online = false;
    expect(await c.bytes('https://t/4/5/6.png', const {}), fresh);
  });

  test('a refused tile is an error and is not kept; the oldest tiles go when the folder is full', () async {
    final c = TileDiskCache(dir, client: client, maxFiles: 5);
    await expectLater(c.bytes('https://t/missing.png', const {}), throwsA(isA<HttpException>()));
    await settle();
    expect(dir.listSync(), isEmpty);
    for (var i = 0; i < 8; i++) {
      await c.bytes('https://t/$i.png', const {});
    }
    await settle();
    final files = dir.listSync().whereType<File>().toList();
    expect(files.length, 8);
    for (var i = 0; i < files.length; i++) {
      files[i].setLastModifiedSync(DateTime.now().subtract(Duration(hours: i)));
    }
    final newest = files.first.path;
    await c.prune();
    final left = dir.listSync().map((e) => e.path).toList();
    expect(left.length, 4);
    expect(left, contains(newest));
  });
}
