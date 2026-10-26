import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

import 'models.dart';

/// Single realtime connection (websocket first, auto-reconnect with backoff).
/// Exposes typed broadcast streams so any screen can listen without owning the socket.
class Realtime {
  Realtime({required this.url, required this.deviceId, this.moderator = false, this.cookie});

  final String url;
  final String deviceId;

  /// Moderator feed: authenticated by the session cookie (sent as a header on native platforms).
  final bool moderator;
  final String? cookie;
  io.Socket? _socket;
  String? _viewport;

  final connected = ValueNotifier<bool>(false);

  /// Maintenance switched on / off (pushed to every client at once).
  void Function(MaintenanceInfo info)? onMaintenance;

  /// Roads coloured from live GPS (green / yellow / red), merged across the regions in view.
  final flow = ValueNotifier<List<FlowSegment>>(const []);
  final _flowByRegion = <String, ({List<FlowSegment> segs, DateTime at})>{};
  final _upserts = StreamController<Report>.broadcast();
  final _removals = StreamController<Report>.broadcast();
  final _traffic = StreamController<List<HeatCell>>.broadcast();
  final _trafficAll = StreamController<List<HeatCell>>.broadcast();
  final _reroute = StreamController<String>.broadcast();
  final _reviewed = StreamController<Map<String, dynamic>>.broadcast();
  final _queue = StreamController<void>.broadcast();
  final _stats = StreamController<Map<String, dynamic>>.broadcast();

  Stream<Report> get upserts => _upserts.stream;
  Stream<Report> get removals => _removals.stream;
  Stream<List<HeatCell>> get traffic => _traffic.stream;
  Stream<List<HeatCell>> get trafficAll => _trafficAll.stream;
  Stream<String> get reroute => _reroute.stream;

  /// Outcome of the automatic check of a report sent from this device (status + the AI's first reasons).
  Stream<Map<String, dynamic>> get reviewed => _reviewed.stream;
  Stream<void> get queueChanged => _queue.stream;
  Stream<Map<String, dynamic>> get stats => _stats.stream;

  void connect() {
    final s = io.io(
      url,
      io.OptionBuilder()
          .setTransports(['websocket'])
          .setAuth({'deviceId': deviceId, 'platform': kIsWeb ? 'flutter-web' : defaultTargetPlatform.name, if (moderator) 'mod': true})
          .enableReconnection()
          .setReconnectionDelay(500)
          .setReconnectionDelayMax(5000)
          .enableForceNew()
          .setExtraHeaders({if (cookie != null) 'cookie': cookie!})
          .build(),
    );
    s.onConnect((_) {
      connected.value = true;
      if (_viewport != null) s.emit('viewport', _viewport);
    });
    s.onDisconnect((_) => connected.value = false);
    s.on('report:upsert', (d) => _upserts.add(Report.fromJson(Map<String, dynamic>.from(d as Map))));
    s.on('report:remove', (d) => _removals.add(Report.fromJson(Map<String, dynamic>.from(d as Map))));
    s.on('traffic', (d) {
      _traffic.add(_cells(d));
      _onFlow(d);
    });
    s.on('traffic:all', (d) => _trafficAll.add(_cells(d)));
    s.on('reroute:suggested', (d) => _reroute.add((d as Map)['reportId'] as String? ?? ''));
    s.on('report:reviewed', (d) => _reviewed.add(Map<String, dynamic>.from(d as Map)));
    s.on('queue:changed', (_) => _queue.add(null));
    s.on('maintenance', (d) => onMaintenance?.call(MaintenanceInfo.fromJson(Map<String, dynamic>.from(d as Map))));
    s.on('stats', (d) => _stats.add(Map<String, dynamic>.from(d as Map)));
    _socket = s;
  }

  List<HeatCell> _cells(dynamic d) =>
      ((d as Map)['cells'] as List).map((c) => HeatCell.fromJson(Map<String, dynamic>.from(c as Map))).toList();

  // Frames arrive per region every few seconds (empty ones clear old colours); regions not heard from in 15 s drop out.
  void _onFlow(dynamic d) {
    final m = d as Map;
    final region = m['region'] as String?;
    if (region == null) return;
    final segs = ((m['flow'] as List?) ?? const []).map((f) => FlowSegment.fromJson(Map<String, dynamic>.from(f as Map))).toList();
    final now = DateTime.now();
    _flowByRegion[region] = (segs: segs, at: now);
    _flowByRegion.removeWhere((_, v) => now.difference(v.at).inSeconds > 15);
    final merged = <String, FlowSegment>{};
    for (final v in _flowByRegion.values) {
      for (final f in v.segs) {
        merged[f.key] = f;
      }
    }
    flow.value = merged.values.toList(growable: false);
  }

  void setViewport(String bbox) {
    _viewport = bbox;
    _socket?.emit('viewport', bbox);
  }

  DateTime _lastLoc = DateTime.fromMillisecondsSinceEpoch(0);
  void sendLocation(double lat, double lng, double speedMs, double heading) {
    final now = DateTime.now();
    if (now.difference(_lastLoc).inMilliseconds < 2000) return;
    _lastLoc = now;
    _socket?.emit('loc', {'lat': lat, 'lng': lng, 'speed': speedMs, 'heading': heading});
  }

  void startNav(String routeId) => _socket?.emit('nav:start', routeId);
  void stopNav() => _socket?.emit('nav:stop');

  void dispose() {
    _socket?.dispose();
    for (final c in [_upserts, _removals, _traffic, _trafficAll, _reroute, _reviewed, _queue, _stats]) {
      c.close();
    }
    connected.dispose();
    flow.dispose();
  }
}
