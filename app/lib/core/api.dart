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
  final http.Client _client = http.Client();

  String get base => settings.apiUrl;

  Map<String, String> _headers({String? modToken, bool json = false}) => {
        'X-Device-Id': settings.deviceId,
        'X-Platform': kIsWeb ? 'flutter-web' : defaultTargetPlatform.name,
        'X-Lang': settings.lang,
        if (modToken != null) 'Authorization': 'Bearer $modToken',
        if (json) 'Content-Type': 'application/json',
      };

  Future<dynamic> _send(Future<http.Response> Function() fn) async {
    http.Response res;
    try {
      res = await fn().timeout(const Duration(seconds: 45));
    } on TimeoutException {
      throw ApiException(0, settings.lang == 'vi' ? 'Máy chủ phản hồi quá lâu' : 'Server timed out');
    } catch (_) {
      throw ApiException(0, settings.lang == 'vi' ? 'Mất kết nối tới máy chủ' : 'Cannot reach the server');
    }
    final body = res.body.isEmpty ? <String, dynamic>{} : jsonDecode(utf8.decode(res.bodyBytes));
    if (res.statusCode >= 400) {
      throw ApiException(res.statusCode, (body is Map ? body['error'] as String? : null) ?? 'HTTP ${res.statusCode}',
          body is Map ? body['code'] as String? : null);
    }
    return body;
  }

  Future<dynamic> get(String path, {String? modToken}) =>
      _send(() => _client.get(Uri.parse('$base$path'), headers: _headers(modToken: modToken)));

  Future<dynamic> post(String path, Object? body, {String? modToken}) =>
      _send(() => _client.post(Uri.parse('$base$path'), headers: _headers(modToken: modToken, json: true), body: jsonEncode(body)));

  Future<dynamic> patch(String path, Object? body, {String? modToken}) =>
      _send(() => _client.patch(Uri.parse('$base$path'), headers: _headers(modToken: modToken, json: true), body: jsonEncode(body)));

  Future<dynamic> delete(String path, {String? modToken}) =>
      _send(() => _client.delete(Uri.parse('$base$path'), headers: _headers(modToken: modToken)));

  // ---- public ----
  Future<AppConfig> config() async => AppConfig.fromJson(await get('/api/config') as Map<String, dynamic>);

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

  Future<List<Place>> geocode(String q, LatLng? near) async {
    final n = near == null ? '' : '&lat=${near.latitude}&lng=${near.longitude}';
    final j = await get('/api/geocode?q=${Uri.encodeQueryComponent(q)}$n') as Map<String, dynamic>;
    return (j['results'] as List).map((p) => Place.fromJson(p as Map<String, dynamic>)).toList();
  }

  Future<({bool merged, Report report})> submitReport(Map<String, dynamic> data, List<PhotoUpload> photos, {String? modToken}) async {
    final req = http.MultipartRequest('POST', Uri.parse('$base${modToken != null ? '/api/mod/reports' : '/api/reports'}'));
    req.headers.addAll(_headers(modToken: modToken));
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

  // ---- moderator ----
  Future<String> modWhoami(String token) async => (await get('/api/mod/whoami', modToken: token) as Map)['name'] as String;

  Future<Map<String, dynamic>> modStats(String token) async =>
      (await get('/api/mod/stats', modToken: token) as Map).cast<String, dynamic>();

  Future<List<Report>> modReports(String token, String status) async {
    final j = await get('/api/mod/reports?status=$status', modToken: token) as Map<String, dynamic>;
    return (j['reports'] as List).map((r) => Report.fromJson(r as Map<String, dynamic>)).toList();
  }

  Future<Report> modDecide(String token, String id, String decision, {String? note, Map<String, dynamic>? patch}) async {
    final j = await post('/api/mod/reports/$id/decision', {'decision': decision, 'note': note, 'patch': patch}, modToken: token)
        as Map<String, dynamic>;
    return Report.fromJson(j['report'] as Map<String, dynamic>);
  }

  Future<void> modReanalyze(String token, String id) => post('/api/mod/reports/$id/reanalyze', {}, modToken: token);

  Future<Map<String, dynamic>> modAiQuality(String token) async =>
      (await get('/api/mod/ai-quality', modToken: token) as Map).cast<String, dynamic>();

  Future<void> modBan(String token, String deviceId, bool banned) =>
      post('/api/mod/devices/$deviceId/ban', {'banned': banned}, modToken: token);

  Future<List<FeedbackItem>> modFeedback(String token) async {
    final j = await get('/api/mod/feedback', modToken: token) as Map<String, dynamic>;
    return (j['feedback'] as List).map((f) => FeedbackItem.fromJson(f as Map<String, dynamic>)).toList();
  }

  Future<void> modUpdateFeedback(String token, String id, String status, String? response) =>
      patch('/api/mod/feedback/$id', {'status': status, if (response != null && response.isNotEmpty) 'response': response},
          modToken: token);

  String photoUrl(String path) => path.startsWith('http') ? path : '$base$path';
}
