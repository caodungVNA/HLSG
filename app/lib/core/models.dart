import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart' show LatLngBounds;
import 'package:latlong2/latlong.dart';

double _d(dynamic v) => (v as num?)?.toDouble() ?? 0;

class AiVerdict {
  AiVerdict.fromJson(Map<String, dynamic> j)
      : decision = j['decision'] as String? ?? 'uncertain',
        confidence = _d(j['confidence']),
        detectedType = j['detected_type'] as String? ?? '',
        reasons = (j['reasons'] as List? ?? []).cast<String>(),
        reasonsEn = (j['reasons_en'] as List? ?? []).cast<String>(),
        suspicious = (j['suspicious_signals'] as List? ?? []).cast<String>(),
        model = j['model'] as String?,
        verifierAgree = (j['verifier'] as Map?)?['agree'] as bool?,
        verifierConfidence = _d((j['verifier'] as Map?)?['confidence']),
        verifierConcerns = ((j['verifier'] as Map?)?['concerns'] as List? ?? []).cast<String>(),
        verifierConcernsEn = ((j['verifier'] as Map?)?['concerns_en'] as List? ?? []).cast<String>();
  final bool? verifierAgree;
  final double verifierConfidence;
  final List<String> verifierConcerns;
  final List<String> verifierConcernsEn;
  final List<String> reasonsEn;

  /// Reasons / concerns in the reader's language (English since 1.0.17; Vietnamese always there).
  List<String> reasonsFor(String lang) => lang == 'en' && reasonsEn.isNotEmpty ? reasonsEn : reasons;
  List<String> concernsFor(String lang) => lang == 'en' && verifierConcernsEn.isNotEmpty ? verifierConcernsEn : verifierConcerns;
  final String decision;
  final double confidence;
  final String detectedType;
  final List<String> reasons;
  final List<String> suspicious;
  final String? model;
}

class Report {
  Report.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        type = j['type'] as String,
        lat = _d(j['lat']),
        lng = _d(j['lng']),
        line = (j['line'] as List?)?.map((p) => LatLng(_d((p as List)[0]), _d(p[1]))).toList(),
        title = j['title'] as String? ?? '',
        description = j['description'] as String? ?? '',
        i18n = j['i18n'] is Map ? Map<String, dynamic>.from(j['i18n'] as Map) : const {},
        photos = (j['photos'] as List? ?? []).cast<String>(),
        severity = j['severity'] as String? ?? 'medium',
        status = j['status'] as String? ?? 'pending',
        verifiedBy = j['verifiedBy'] as String?,
        ai = j['ai'] is Map<String, dynamic> ? AiVerdict.fromJson(j['ai'] as Map<String, dynamic>) : null,
        flags = (j['flags'] as List? ?? []).cast<String>(),
        upvotes = (j['upvotes'] as num?)?.toInt() ?? 0,
        downvotes = (j['downvotes'] as num?)?.toInt() ?? 0,
        score = _d(j['score']),
        createdAt = (j['createdAt'] as num?)?.toInt() ?? 0,
        expiresAt = (j['expiresAt'] as num?)?.toInt(),
        reporterTrust = _d((j['reporter'] as Map?)?['trust']),
        reporterBanned = (j['reporter'] as Map?)?['banned'] == true,
        deviceId = j['deviceId'] as String?;

  final String id;
  final String type;
  final double lat;
  final double lng;
  final List<LatLng>? line;
  final String title;
  final String description;

  /// Title / description per language from the AI review or the source feed: {vi: {title, description}, en: {…}}.
  final Map<String, dynamic> i18n;

  /// Title and description in the reader's language, else as written.
  String titleFor(String lang) => ((i18n[lang] as Map?)?['title'] as String?)?.trim().isNotEmpty == true ? (i18n[lang] as Map)['title'] as String : title;
  String descriptionFor(String lang) =>
      ((i18n[lang] as Map?)?['description'] as String?)?.trim().isNotEmpty == true ? (i18n[lang] as Map)['description'] as String : description;
  final List<String> photos;
  final String severity;
  final String status;
  final String? verifiedBy;
  final AiVerdict? ai;
  final List<String> flags;
  final int upvotes;
  final int downvotes;
  final double score;
  final int createdAt;
  final int? expiresAt;
  // moderator-only fields
  final double reporterTrust;
  final bool reporterBanned;
  final String? deviceId;

  LatLng get point => LatLng(lat, lng);
}

class RouteStep {
  RouteStep.fromJson(Map<String, dynamic> j)
      : instruction = j['instruction'] as String? ?? '',
        maneuver = j['maneuver'] as String? ?? 'straight',
        name = j['name'] as String? ?? '',
        distance = _d(j['distance']),
        duration = _d(j['duration']),
        point = LatLng(_d(j['lat']), _d(j['lng']));
  final String instruction;
  final String maneuver;
  final String name;
  final double distance;
  final double duration;
  final LatLng point;
}

/// Traffic camera (speed / red light / surveillance); [at] = metres from the route start when part of a route.
class Camera {
  Camera.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String? ?? '',
        point = LatLng(_d(j['lat']), _d(j['lng'])),
        kind = j['kind'] as String? ?? 'traffic',
        maxspeed = (j['maxspeed'] as num?)?.toInt(),
        name = j['name'] as String?,
        source = j['source'] as String? ?? 'osm',
        at = (j['at'] as num?)?.toDouble() ?? 0;
  final String id;
  final LatLng point;
  final String kind;
  final int? maxspeed;
  final String? name;
  final String source;
  final double at;
}

/// Metro / rail / bus line ([segs] = polylines) or a metro station.
class TransitLine {
  TransitLine.fromJson(Map<String, dynamic> j)
      : mode = j['mode'] as String? ?? 'bus',
        from = j['from'] as String?,
        to = j['to'] as String?,
        ref = j['ref'] as String? ?? '',
        name = j['name'] as String? ?? '',
        colour = _hex(j['colour'] as String?),
        status = j['status'] as String?,
        project = j['project'] as String?,
        segs = ((j['segs'] as List?) ?? const [])
            .map((s) => (s as List).map((p) => LatLng(((p as List)[0] as num).toDouble(), (p[1] as num).toDouble())).toList(growable: false))
            .toList(growable: false);
  final String mode;
  final String? from;
  final String? to;
  final String ref;
  final String name;
  final Color? colour;

  /// Metro lines: status of their project (operating, construction, preparing, planned), as in the progress panel.
  final String? status;

  /// Metro lines: id of their project in the progress panel (it points the map at the line).
  final String? project;
  final List<List<LatLng>> segs;

  static Color? _hex(String? v) {
    final m = RegExp(r'^#?([0-9a-fA-F]{6})$').firstMatch(v ?? '');
    return m == null ? null : Color(0xFF000000 | int.parse(m.group(1)!, radix: 16));
  }
}

/// Posted speed limit shown as a road sign (OSM maxspeed).
class SpeedSign {
  SpeedSign.fromJson(Map<String, dynamic> j)
      : point = LatLng(_d(j['lat']), _d(j['lng'])),
        limit = (j['limit'] as num?)?.toInt() ?? 0,
        road = j['road'] as String?;
  final LatLng point;
  final int limit;
  final String? road;
}

/// One of the city's traffic cameras: a dot on the map; its picture is on the city's own page.
class CityCamera {
  CityCamera.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        name = j['name'] as String? ?? '',
        point = LatLng(_d(j['lat']), _d(j['lng']));
  final String id;
  final String name;
  final LatLng point;
}

/// The list with the address of the city's own page for one camera (`viewer` + id).
({String viewer, List<CityCamera> cameras}) cityCamerasFromJson(Map<dynamic, dynamic> res) => (
      viewer: res['viewer'] as String? ?? '',
      cameras: ((res['cameras'] as List?) ?? const []).map((x) => CityCamera.fromJson(Map<String, dynamic>.from(x as Map))).toList(growable: false),
    );

class TransitStop {
  TransitStop.fromJson(Map<String, dynamic> j)
      : mode = j['mode'] as String? ?? 'bus',
        name = j['name'] as String? ?? '',
        point = LatLng(_d(j['lat']), _d(j['lng'])),
        lines = ((j['lines'] as List?) ?? const []).map((x) => '$x').toList(growable: false);
  final String mode;
  final String name;
  final LatLng point;
  final List<String> lines;
}

class PlannedRoute {
  PlannedRoute.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        cameras = (j['cameras'] as List? ?? const []).map((c) => Camera.fromJson(Map<String, dynamic>.from(c as Map))).toList(),
        distance = _d(j['distance']),
        duration = _d(j['duration']),
        durationFreeFlow = _d(j['durationFreeFlow']),
        geometry = (j['geometry'] as List).map((p) => LatLng(_d((p as List)[0]), _d(p[1]))).toList(),
        steps = (j['steps'] as List).map((s) => RouteStep.fromJson(s as Map<String, dynamic>)).toList(),
        hazardIds = (j['hazardReportIds'] as List? ?? []).cast<String>(),
        othersOnRoute = ((j['crowd'] as Map?)?['othersOnRoute'] as num?)?.toInt() ?? 0,
        passesClosure = j['passesClosure'] == true,
        label = j['label'] as String? ?? '',
        kind = j['kind'] as String? ?? 'alternative',
        traffic = (j['traffic'] as List? ?? const [])
            .map((r) => (
                  points: ((r as Map)['p'] as List).map((p) => LatLng(_d((p as List)[0]), _d(p[1]))).toList(),
                  level: (r['l'] as num).toInt().clamp(0, 2),
                  live: r['live'] == true,
                ))
            .toList();
  final String id;
  final List<Camera> cameras;
  final double distance;
  final double duration;
  final double durationFreeFlow;
  final List<LatLng> geometry;
  final List<RouteStep> steps;
  final List<String> hazardIds;
  final int othersOnRoute;
  final bool passesClosure;
  final String label;

  /// fastest / least_traffic / main_roads / shortest / alternative
  final String kind;

  /// Route stretches coloured by traffic: level 0 green, 1 yellow, 2 red; live = measured now, else usual for this hour.
  final List<({List<LatLng> points, int level, bool live})> traffic;
}

class PlanResult {
  PlanResult.fromJson(Map<String, dynamic> j)
      : routes = (j['routes'] as List).map((r) => PlannedRoute.fromJson(r as Map<String, dynamic>)).toList(),
        recommendedIndex = (j['recommendedIndex'] as num?)?.toInt() ?? 0,
        computeMs = _d(j['computeMs']),
        hazards = (j['hazards'] as List? ?? []).map((r) => Report.fromJson(r as Map<String, dynamic>)).toList();
  final List<PlannedRoute> routes;
  final int recommendedIndex;
  final double computeMs;
  final List<Report> hazards;
}

class Place {
  Place.fromJson(Map<String, dynamic> j)
      : name = j['name'] as String? ?? '',
        address = j['address'] as String? ?? '',
        point = LatLng(_d(j['lat']), _d(j['lng']));
  Place(this.name, this.address, this.point);
  final String name;
  final String address;
  final LatLng point;
}

class TileProviderInfo {
  TileProviderInfo.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        name = j['name'] as String,
        url = j['url'] as String,
        attribution = j['attribution'] as String? ?? '',
        maxZoom = _d(j['maxZoom']) == 0 ? 19 : _d(j['maxZoom']),
        subdomains = (j['subdomains'] as List? ?? const []).cast<String>(),
        tileSize = _d(j['tileSize']) == 0 ? 256 : _d(j['tileSize']),
        zoomOffset = _d(j['zoomOffset']),
        dark = j['dark'] == true,
        satellite = j['kind'] == 'satellite',
        labels = (j['labels'] as List? ?? const []).cast<String>();
  final String id;
  final String name;
  final String url;
  final String attribution;
  final double maxZoom;
  final List<String> subdomains;
  final double tileSize;
  final double zoomOffset;
  final bool dark;

  /// Imagery provider; [labels] are transparent street/name tiles drawn on top.
  final bool satellite;
  final List<String> labels;
}

/// Live traffic drawn by a third party (Google, TomTom), shown as a transparent overlay.
class TrafficOverlayInfo {
  TrafficOverlayInfo.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        name = j['name'] as String,
        url = j['url'] as String,
        attribution = j['attribution'] as String? ?? '',
        maxZoom = _d(j['maxZoom']) == 0 ? 20 : _d(j['maxZoom']),
        opacity = j['opacity'] == null ? 1 : _d(j['opacity']);
  final String id;
  final String name;
  final String url;
  final String attribution;
  final double maxZoom;
  final double opacity;
}

/// A road segment coloured from live GPS: level 0 green, 1 yellow (slower than usual for this hour), 2 red.
class FlowSegment {
  FlowSegment.fromJson(Map<String, dynamic> j)
      : key = j['k'] as String,
        level = (j['l'] as num).toInt().clamp(0, 2),
        speed = _d(j['v']),
        normal = _d(j['n']),
        points = (j['p'] as List).map((p) => LatLng(_d((p as List)[0]), _d(p[1]))).toList();
  final String key;
  final int level;
  final double speed;
  final double normal;
  final List<LatLng> points;

  static const colors = [Color(0xFF16A34A), Color(0xFFF59E0B), Color(0xFFDC2626)];
  Color get color => colors[level];
}

class ReportTypeMeta {
  ReportTypeMeta.fromJson(Map<String, dynamic> j)
      : label = j['label'] as String,
        labelEn = j['labelEn'] as String? ?? j['label'] as String,
        needsPhoto = j['needsPhoto'] == true,
        modOnly = j['modOnly'] == true;
  final String label;
  final String labelEn;
  final bool needsPhoto;
  final bool modOnly;
  String localized(String lang) => lang == 'vi' ? label : labelEn;
}

/// Maintenance mode switched on from the moderator area, or the service stopped altogether ([endOfLife]).
class MaintenanceInfo {
  const MaintenanceInfo({required this.on, this.message, this.until, this.endOfLife = false});
  MaintenanceInfo.fromJson(Map<String, dynamic> j)
      : on = j['on'] == true,
        message = (j['message'] as String?)?.trim().isEmpty ?? true ? null : (j['message'] as String).trim(),
        until = j['until'] is num ? DateTime.fromMillisecondsSinceEpoch((j['until'] as num).toInt()) : null,
        endOfLife = j['endOfLife'] == true;
  final bool on;
  final String? message;
  final DateTime? until;
  final bool endOfLife;
}

class AppConfig {
  AppConfig.fromJson(Map<String, dynamic> j)
      : maintenance = j['maintenance'] is Map ? MaintenanceInfo.fromJson(Map<String, dynamic>.from(j['maintenance'] as Map)) : null,
        providers = (j['providers'] as List).map((p) => TileProviderInfo.fromJson(p as Map<String, dynamic>)).toList(),
        reportTypes =
            (j['reportTypes'] as Map<String, dynamic>).map((k, v) => MapEntry(k, ReportTypeMeta.fromJson(v as Map<String, dynamic>))),
        aiReview = j['aiReview'] == true,
        maxPhotos = (j['maxPhotos'] as num?)?.toInt() ?? 4,
        trafficLayers =
            (j['trafficLayers'] as List? ?? const []).map((o) => TrafficOverlayInfo.fromJson(o as Map<String, dynamic>)).toList(),
        center = LatLng(_d((j['defaultCenter'] as Map)['lat']), _d((j['defaultCenter'] as Map)['lng'])),
        minClient = ((j['version'] as Map?)?['minClient'] as String?) ?? '0.0.0',
        googleClientId = switch (j['googleClientId']) { String id when id.isNotEmpty => id, _ => null },
        cityCameras = j['cityCameras'] == true,
        regionOutline = (((j['region'] as Map?)?['outline'] as List?) ?? const [])
            .map((ring) => (ring as List).map((p) => LatLng(_d((p as List)[0]), _d(p[1]))).toList())
            .toList(),
        regionBounds = j['region'] == null
            ? null
            : LatLngBounds(
                LatLng(_d(j['region']['bbox']['s']), _d(j['region']['bbox']['w'])),
                LatLng(_d(j['region']['bbox']['n']), _d(j['region']['bbox']['e'])),
              );

  final MaintenanceInfo? maintenance;

  /// Service area (Ho Chi Minh City after the 2025 merger): outer rings and bounding box.
  final List<List<LatLng>> regionOutline;
  final LatLngBounds? regionBounds;
  final List<TileProviderInfo> providers;
  final List<TrafficOverlayInfo> trafficLayers;
  final Map<String, ReportTypeMeta> reportTypes;
  final bool aiReview;
  final int maxPhotos;
  final LatLng center;
  final String minClient;

  /// Web OAuth client id of Sign in with Google (null = sign-in not set up on the server); the Android app asks Google
  /// for an ID token addressed to it.
  final String? googleClientId;

  /// The map layer of the city's traffic cameras is on (moderators can switch it off for everyone).
  final bool cityCameras;
}

class HeatCell {
  HeatCell.fromJson(Map<String, dynamic> j)
      : point = LatLng(_d(j['lat']), _d(j['lng'])),
        count = (j['count'] as num?)?.toInt() ?? 0,
        avgSpeed = _d(j['avgSpeed']),
        jam = j['jam'] == true;
  final LatLng point;
  final int count;
  final double avgSpeed;
  final bool jam;

  Color get color => jam
      ? const Color(0xFFEF4444)
      : avgSpeed < 12
          ? const Color(0xFFF97316)
          : avgSpeed < 25
              ? const Color(0xFFEAB308)
              : const Color(0xFF22C55E);
}

class FeedbackItem {
  FeedbackItem.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        kind = j['kind'] as String? ?? 'other',
        message = j['message'] as String? ?? '',
        contact = j['contact'] as String?,
        status = j['status'] as String? ?? 'open',
        response = j['response'] as String?,
        createdAt = (j['createdAt'] as num?)?.toInt() ?? 0;
  final String id;
  final String kind;
  final String message;
  final String? contact;
  final String status;
  final String? response;
  final int createdAt;
}
