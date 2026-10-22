import 'dart:async';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/i18n.dart';
import '../core/models.dart';

/// The city's own live camera viewer (no public API: the app links to it instead of copying its data).
final officialCameras = Uri.parse('https://giaothong.hochiminhcity.gov.vn/Map.aspx');

/// Opens the official camera viewer in the browser.
Future<void> openOfficialCameras() => launchUrl(officialCameras, mode: LaunchMode.externalApplication);

/// Camera sheet: kind and limit; for live cameras the latest still frame (a new one every 30 s, swapped without
/// flicker) and what the AI read on it, with the roads the camera leads to and their state now.
class CameraCard extends StatefulWidget {
  const CameraCard({super.key, required this.camera, required this.api, required this.s});
  final Camera camera;
  final Api api;
  final S s;

  @override
  State<CameraCard> createState() => _CameraCardState();
}

class _CameraCardState extends State<CameraCard> {
  late Camera _cam = widget.camera;
  late String _frame = widget.api.cameraFrameUrl(widget.camera.id);
  bool _offline = false;
  Timer? _timer;

  static const _colors = [Color(0xFF22C55E), Color(0xFFF59E0B), Color(0xFFDC2626)];

  @override
  void initState() {
    super.initState();
    if (!widget.camera.live) return;
    _refresh();
    _timer = Timer.periodic(const Duration(seconds: 30), (_) => _refresh());
  }

  void _refresh() {
    widget.api.camera(widget.camera.id).then((c) {
      if (mounted) setState(() => _cam = c);
    }).catchError((_) {});
    if (mounted) setState(() => _frame = widget.api.cameraFrameUrl(widget.camera.id));
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  String _lvl(int l) => l == 3 ? widget.s.t('camStandstill') : (l == 2 ? widget.s.t('flowRed') : (l == 1 ? widget.s.t('flowYellow') : widget.s.t('flowGreen')));

  @override
  Widget build(BuildContext context) {
    final s = widget.s;
    final hint = Theme.of(context).hintColor;
    final kind = _cam.kind == 'speed' ? s.t('camSpeed') : (_cam.kind == 'red_light' ? s.t('camRedLight') : s.t('camTraffic'));
    final st = _cam.status;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
      Text([kind, if (_cam.maxspeed != null) s.t('camLimit').replaceAll('{n}', '${_cam.maxspeed}')].join(' · '), style: TextStyle(color: hint, fontSize: 14)),
      const SizedBox(height: 10),
      if (_cam.live) ...[
        ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: AspectRatio(
            aspectRatio: 16 / 9,
            child: Image.network(
              _frame,
              fit: BoxFit.cover,
              // keep showing the previous frame until the new one has loaded
              gaplessPlayback: true,
              frameBuilder: (_, child, frame, __) {
                if (frame != null && _offline) WidgetsBinding.instance.addPostFrameCallback((_) => mounted ? setState(() => _offline = false) : null);
                return child;
              },
              errorBuilder: (_, __, ___) {
                if (!_offline) WidgetsBinding.instance.addPostFrameCallback((_) => mounted ? setState(() => _offline = true) : null);
                return Container(color: hint.withValues(alpha: 0.15), alignment: Alignment.center, child: Text(s.t('camOffline')));
              },
            ),
          ),
        ),
        const SizedBox(height: 4),
        Text(_offline ? s.t('camOffline') : s.t('camFrameEvery'), style: TextStyle(color: hint, fontSize: 12.5)),
      ] else
        Text(s.t('camNoLive'), style: TextStyle(color: hint)),
      TextButton.icon(
        style: TextButton.styleFrom(padding: EdgeInsets.zero),
        onPressed: openOfficialCameras,
        icon: const Icon(Icons.open_in_new_rounded, size: 18),
        label: Text(s.t('camOfficial')),
      ),
      if (st != null) ...[
        const SizedBox(height: 14),
        Text(s.t('camAiTitle').toUpperCase(), style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, letterSpacing: 0.8, color: hint)),
        const SizedBox(height: 6),
        Row(children: [
          Container(width: 16, height: 6, decoration: BoxDecoration(color: _colors[st.level.clamp(0, 2)], borderRadius: BorderRadius.circular(3))),
          const SizedBox(width: 8),
          Text(_lvl(st.level), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              [
                if (st.vehicles != null) '~${st.vehicles} ${s.t('camVehicles')}',
                s.t('camAgo').replaceAll('{n}', '${DateTime.now().difference(st.at).inMinutes.clamp(0, 999)}'),
              ].join(' · '),
              style: TextStyle(color: hint),
            ),
          ),
        ]),
        if (st.reason.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 4), child: Text(st.reason, style: TextStyle(color: hint))),
        if (st.roads.isNotEmpty) ...[
          const SizedBox(height: 12),
          Text(s.t('camRoads').toUpperCase(), style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, letterSpacing: 0.8, color: hint)),
          const SizedBox(height: 6),
          for (final r in st.roads)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 3),
              child: Row(children: [
                Container(width: 16, height: 6, decoration: BoxDecoration(color: _colors[r.level.clamp(0, 2)], borderRadius: BorderRadius.circular(3))),
                const SizedBox(width: 8),
                Expanded(child: Text(r.name, style: const TextStyle(fontSize: 15))),
                Text(r.m < 30 ? s.t('camHere') : '${r.m} m', style: TextStyle(color: hint)),
              ]),
            ),
        ],
      ],
    ]);
  }
}
