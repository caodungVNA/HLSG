import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:latlong2/latlong.dart';

import 'models.dart';
import 'settings.dart';

class ApiException implements Exception {
  ApiException(this.status, this.message, [this.code]);
  final int status;
  final String message;
  final String? code;
  @override
  String toString() => message;
}

class PhotoUpload {
  PhotoUpload(this.bytes, this.filename);
  final Uint8List bytes;
  final String filename;
}

/// REST client. Every request carries the anonymous device id and the UI language.
class Api {
  Api(this.settings);
  final AppSettings settings;

  /// Called when the public API answers 503 because maintenance mode is on.
  void Function(MaintenanceInfo info)? onMaintenance;
  final http.Client _client = http.Client();

  String get base => settings.apiUrl;

  /// Moderator session cookie (native platforms only; browsers keep it themselves as HttpOnly).
  /// Held in memory only: it is never written to disk, so closing the app signs the moderator out.
  String? _sessionCookie;
  String? get sessionCookie => _sessionCookie;
  void clearSession() => _sessionCookie = null;

  /// Team avatars are private: native clients send the session cookie with the image request.
  String avatarUrl(String id) => '$base/api/team/avatar/${Uri.encodeComponent(id)}';
  Map<String, String> get imageHeaders => {if (!kIsWeb && _sessionCookie != null) 'Cookie': _sessionCookie!};

  Map<String, String> _headers({bool json = false}) => {
        'X-Device-Id': settings.deviceId,
        'X-Platform': kIsWeb ? 'flutter-web' : defaultTargetPlatform.name,
        'X-Lang': settings.lang,
        // CSRF guard required by the server for every state-changing call.
        'X-TRT-CSRF': '1',
        if (!kIsWeb && _sessionCookie != null) 'Cookie': _sessionCookie!,
        if (json) 'Content-Type': 'application/json',
      };

  void _captureCookie(http.BaseResponse res) {
    if (kIsWeb) return;
    final raw = res.headers['set-cookie'];
    if (raw == null) return;
    final m = RegExp(r'((?:__Host-)?trt_sid)=([^;]*)').firstMatch(raw);
    if (m == null) return;
    _sessionCookie = m.group(2)!.isEmpty ? null : '${m.group(1)}=${m.group(2)}';
  }

  Future<dynamic> _send(Future<http.Response> Function() fn) async {
    http.Response res;
    try {
      res = await fn().timeout(const Duration(seconds: 45));
    } on TimeoutException {
      throw ApiException(0, settings.lang == 'vi' ? 'Máy chủ phản hồi quá lâu' : 'Server timed out');
    } catch (_) {
      throw ApiException(0, settings.lang == 'vi' ? 'Mất kết nối tới máy chủ' : 'Cannot reach the server');
    }
    _captureCookie(res);
    final body = res.body.isEmpty ? <String, dynamic>{} : jsonDecode(utf8.decode(res.bodyBytes));
    if (res.statusCode == 503 && body is Map && body['maintenance'] is Map) {
      onMaintenance?.call(MaintenanceInfo.fromJson(Map<String, dynamic>.from(body['maintenance'] as Map)));
    }
    if (res.statusCode >= 400) {
      throw ApiException(res.statusCode, (body is Map ? body['error'] as String? : null) ?? 'HTTP ${res.statusCode}',
          body is Map ? body['code'] as String? : null);
    }
    return body;
  }

  Future<dynamic> get(String path) => _send(() => _client.get(Uri.parse('$base$path'), headers: _headers()));

  Future<dynamic> post(String path, Object? body) =>
      _send(() => _client.post(Uri.parse('$base$path'), headers: _headers(json: true), body: jsonEncode(body)));

  Future<dynamic> patch(String path, Object? body) =>
      _send(() => _client.patch(Uri.parse('$base$path'), headers: _headers(json: true), body: jsonEncode(body)));

  Future<dynamic> put(String path, Object? body) =>
      _send(() => _client.put(Uri.parse('$base$path'), headers: _headers(json: true), body: jsonEncode(body)));

  Future<dynamic> delete(String path) => _send(() => _client.delete(Uri.parse('$base$path'), headers: _headers()));

  // ---- public ----
  Future<AppConfig> config() async => AppConfig.fromJson(await get('/api/config') as Map<String, dynamic>);
  Future<MaintenanceInfo> maintenance() async => MaintenanceInfo.fromJson((await get('/api/maintenance') as Map).cast<String, dynamic>());

  /// Road card: the road nearest to [p] with its usual / measured congestion (null when no road is there).
  Future<Map<String, dynamic>?> road(LatLng p, double radiusM) async {
    final res = await get('/api/road?lat=${p.latitude}&lng=${p.longitude}&r=${radiusM.round()}') as Map;
    final r = res['road'];
    return r is Map ? Map<String, dynamic>.from(r) : null;
  }

  /// Traffic cameras in a box.
  Future<List<Camera>> cameras(String bbox) async {
    final res = await get('/api/cameras?bbox=$bbox') as Map;
    return ((res['cameras'] as List?) ?? const []).map((c) => Camera.fromJson(Map<String, dynamic>.from(c as Map))).toList(growable: false);
  }

  /// One camera with its live state (the camera sheet polls it every 30 s).
  Future<Camera> camera(String id) async {
    final res = await get('/api/cameras/${Uri.encodeComponent(id)}') as Map;
    return Camera.fromJson(Map<String, dynamic>.from(res['camera'] as Map));
  }

  /// Latest still frame of a live camera; the 30 s bucket in the URL lets every viewer share one cached frame.
  String cameraFrameUrl(String id) => '$base/api/cameras/${Uri.encodeComponent(id)}/snapshot?t=${DateTime.now().millisecondsSinceEpoch ~/ 30000}';

  /// Bus stops in a small box (street zoom).
  Future<List<TransitStop>> transitStops(String bbox) async {
    final res = await get('/api/transit/stops?bbox=$bbox') as Map;
    return ((res['stops'] as List?) ?? const []).map((x) => TransitStop.fromJson(Map<String, dynamic>.from(x as Map))).toList(growable: false);
  }

  /// Speed-limit signs in a small box (street zoom).
  Future<List<SpeedSign>> speedSigns(String bbox) async {
    final res = await get('/api/speed-limits?bbox=$bbox') as Map;
    return ((res['signs'] as List?) ?? const []).map((x) => SpeedSign.fromJson(Map<String, dynamic>.from(x as Map))).toList(growable: false);
  }

  /// Metro / rail / bus lines of the city (and metro stations).
  Future<({List<TransitLine> lines, List<TransitStop> stops})> transit(List<String> modes) async {
    final res = await get('/api/transit?modes=${modes.join(',')}') as Map;
    return (
      lines: ((res['lines'] as List?) ?? const []).map((l) => TransitLine.fromJson(Map<String, dynamic>.from(l as Map))).toList(growable: false),
      stops: ((res['stops'] as List?) ?? const []).map((x) => TransitStop.fromJson(Map<String, dynamic>.from(x as Map))).toList(growable: false),
    );
  }

  /// Usual-for-this-hour colours of the main roads in view (shown where nobody is measuring right now).
  Future<List<FlowSegment>> predictedTraffic(String bbox) async {
    final res = await get('/api/traffic?bbox=$bbox') as Map;
    return ((res['predicted'] as List?) ?? const [])
        .map((f) => FlowSegment.fromJson(Map<String, dynamic>.from(f as Map)))
        .where((f) => f.points.length >= 2)
        .toList(growable: false);
  }

  Future<List<Report>> reports(String bbox, {bool community = false}) async {
    final j = await get('/api/reports?bbox=$bbox&status=${community ? 'community' : 'active'}') as Map<String, dynamic>;
    return (j['reports'] as List).map((r) => Report.fromJson(r as Map<String, dynamic>)).toList();
  }

  Future<PlanResult> route(LatLng from, LatLng to, String profile) async {
    final j = await post('/api/route', {
      'from': {'lat': from.latitude, 'lng': from.longitude},
      'to': {'lat': to.latitude, 'lng': to.longitude},
      'profile': profile,
      'alternatives': 3,
    }) as Map<String, dynamic>;
    return PlanResult.fromJson(j);
  }

  /// [fast]: the offline index only (instant); otherwise the server also asks online geocoders (up to ~2.5 s).
  Future<List<Place>> geocode(String q, LatLng? near, {bool fast = false}) async {
    final n = near == null ? '' : '&lat=${near.latitude}&lng=${near.longitude}';
    final j = await get('/api/geocode?q=${Uri.encodeQueryComponent(q)}$n${fast ? '&fast=1' : ''}') as Map<String, dynamic>;
    return (j['results'] as List).map((p) => Place.fromJson(p as Map<String, dynamic>)).toList();
  }

  Future<({bool merged, Report report})> submitReport(Map<String, dynamic> data, List<PhotoUpload> photos,
      {bool asModerator = false}) async {
    final req = http.MultipartRequest('POST', Uri.parse('$base${asModerator ? '/api/mod/reports' : '/api/reports'}'));
    req.headers.addAll(_headers());
    req.fields['data'] = jsonEncode(data);
    for (final p in photos) {
      req.files.add(http.MultipartFile.fromBytes('photos', p.bytes, filename: p.filename));
    }
    final j = await _send(() async => http.Response.fromStream(await _client.send(req))) as Map<String, dynamic>;
    return (merged: j['merged'] == true, report: Report.fromJson(j['report'] as Map<String, dynamic>));
  }

  Future<Report> vote(String id, int value, LatLng? at) async {
    final j = await post('/api/reports/$id/vote', {'value': value, 'lat': at?.latitude, 'lng': at?.longitude}) as Map<String, dynamic>;
    return Report.fromJson(j['report'] as Map<String, dynamic>);
  }

  Future<void> feedback(String kind, String message, String? contact, LatLng? at) =>
      post('/api/feedback', {'kind': kind, 'message': message, 'contact': contact, 'lat': at?.latitude, 'lng': at?.longitude});

  Future<Map<String, dynamic>> me() async => await get('/api/me') as Map<String, dynamic>;

  // ---- moderator sign-in: password + 2FA (TOTP), server-side session cookie ----
  Future<Map<String, dynamic>> authState() async => (await get('/api/auth/state') as Map).cast<String, dynamic>();
  Future<Map<String, dynamic>> login(String username, String password) async =>
      (await post('/api/auth/login', {'username': username, 'password': password}) as Map).cast<String, dynamic>();
  Future<Map<String, dynamic>> twoFactor(String code) async =>
      ((await post('/api/auth/2fa', {'code': code}) as Map)['user'] as Map).cast<String, dynamic>();
  Future<void> changePassword(String current, String next) => post('/api/auth/password', {'current': current, 'next': next});
  Future<void> logout() async {
    try {
      await post('/api/auth/logout', {});
    } finally {
      clearSession();
    }
  }

  // ---- moderator ----
  Future<Map<String, dynamic>> modMaintenance() async => (await get('/api/mod/maintenance') as Map).cast<String, dynamic>();
  Future<Map<String, dynamic>> modSetMaintenance({required bool on, String? message, DateTime? until}) async =>
      (await put('/api/mod/maintenance', {'on': on, 'message': message, 'until': until?.millisecondsSinceEpoch}) as Map).cast<String, dynamic>();

  Future<String> modWhoami() async => (await get('/api/mod/whoami') as Map)['name'] as String;

  Future<Map<String, dynamic>> modStats() async => (await get('/api/mod/stats') as Map).cast<String, dynamic>();

  Future<List<Report>> modReports(String status) async {
    final j = await get('/api/mod/reports?status=$status') as Map<String, dynamic>;
    return (j['reports'] as List).map((r) => Report.fromJson(r as Map<String, dynamic>)).toList();
  }

  Future<Report> modDecide(String id, String decision, {String? note, Map<String, dynamic>? patch}) async {
    final j = await post('/api/mod/reports/$id/decision?d=$decision', {
      'decision': decision,
      if (note != null) 'note': note,
      if (patch != null) 'patch': patch,
    }) as Map<String, dynamic>;
    return Report.fromJson(j['report'] as Map<String, dynamic>);
  }

  Future<void> modReanalyze(String id) => post('/api/mod/reports/$id/reanalyze', {});

  Future<Map<String, dynamic>> modAiQuality() async => (await get('/api/mod/ai-quality') as Map).cast<String, dynamic>();

  Future<void> modBan(String deviceId, bool banned) => post('/api/mod/devices/$deviceId/ban', {'banned': banned});

  Future<List<FeedbackItem>> modFeedback() async {
    final j = await get('/api/mod/feedback') as Map<String, dynamic>;
    return (j['feedback'] as List).map((f) => FeedbackItem.fromJson(f as Map<String, dynamic>)).toList();
  }

  Future<void> modUpdateFeedback(String id, String status, String? response) =>
      patch('/api/mod/feedback/$id', {'status': status, if (response != null && response.isNotEmpty) 'response': response});

  String photoUrl(String path) => path.startsWith('http') ? path : '$base$path';
}
