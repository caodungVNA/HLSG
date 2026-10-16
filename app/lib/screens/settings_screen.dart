import 'package:flutter/material.dart';
import 'package:package_info_plus/package_info_plus.dart';

import '../core/services.dart';
import '../ui/glass.dart';
import '../ui/theme.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    final st = services.settings;
    final s = st.s;
    final pad = MediaQuery.of(context).padding;
    final serverCtrl = TextEditingController(text: st.apiUrl);

    return ListView(
      padding: EdgeInsets.fromLTRB(12, pad.top + 12, 12, pad.bottom + 110),
      children: [
        Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 640),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(8, 8, 8, 14),
                  child: Text(s.t('settings'), style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w800, letterSpacing: -0.5)),
                ),
                _section(context, s.t('theme'), [
                  SegmentedButton<ThemeMode>(
                    showSelectedIcon: false,
                    segments: [
                      ButtonSegment(value: ThemeMode.system, label: Text(s.t('system')), icon: const Icon(Icons.brightness_auto_rounded)),
                      ButtonSegment(value: ThemeMode.light, label: Text(s.t('light')), icon: const Icon(Icons.light_mode_rounded)),
                      ButtonSegment(value: ThemeMode.dark, label: Text(s.t('dark')), icon: const Icon(Icons.dark_mode_rounded)),
                    ],
                    selected: {st.themeMode},
                    onSelectionChanged: (v) => st.themeMode = v.first,
                  ),
                ]),
                _section(context, s.t('glass'), [
                  // Live preview over a colourful backdrop so the glass effect is visible while dragging.
                  ClipRRect(
                    borderRadius: BorderRadius.circular(22),
                    child: SizedBox(
                      height: 110,
                      child: Stack(
                        alignment: Alignment.center,
                        children: [
                          Positioned.fill(
                            child: DecoratedBox(
                              decoration: const BoxDecoration(
                                gradient: LinearGradient(colors: [Brand.blue, Color(0xFFA855F7), Brand.amber]),
                              ),
                              child: CustomPaint(painter: _BlobPainter()),
                            ),
                          ),
                          Glass(
                            radius: 999,
                            padding: const EdgeInsets.symmetric(horizontal: 34, vertical: 16),
                            child: Text(s.vi ? 'Xem trước' : 'Preview', style: const TextStyle(fontWeight: FontWeight.w800)),
                          ),
                        ],
                      ),
                    ),
                  ),
                  Slider(value: st.glass, onChanged: (v) => st.glass = v),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [Text(s.t('glassClear')), Text(s.t('glassFrosted'))],
                  ),
                ]),
                _section(context, s.t('language'), [
                  SegmentedButton<String>(
                    showSelectedIcon: false,
                    segments: const [
                      ButtonSegment(value: 'vi', label: Text('Tiếng Việt')),
                      ButtonSegment(value: 'en', label: Text('English'))
                    ],
                    selected: {st.lang},
                    onSelectionChanged: (v) => st.lang = v.first,
                  ),
                ]),
                _section(context, s.t('voice'), [
                  SwitchListTile(
                      contentPadding: EdgeInsets.zero, value: st.voice, onChanged: (v) => st.voice = v, title: Text(s.t('voice'))),
                  SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      value: st.showTraffic,
                      onChanged: (v) => st.showTraffic = v,
                      title: Text(s.t('trafficLayer'))),
                  SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      value: st.performanceMode,
                      onChanged: (v) => st.performanceMode = v,
                      title: Text(s.t('performanceMode')),
                      subtitle: Text(s.t('performanceModeHint'))),
                ]),
                _section(context, s.t('server'), [
                  TextField(
                    controller: serverCtrl,
                    keyboardType: TextInputType.url,
                    decoration: const InputDecoration(hintText: 'https://map.example.com'),
                    onSubmitted: (v) async {
                      st.apiUrl = v;
                      await services.loadConfig();
                    },
                  ),
                ]),
                FutureBuilder<PackageInfo>(
                  future: PackageInfo.fromPlatform(),
                  builder: (_, snap) => Padding(
                    padding: const EdgeInsets.all(12),
                    child: Text(
                      'TrackerRT ${snap.data?.version ?? ''} · device ${st.deviceId.substring(0, 8)}',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Theme.of(context).hintColor, fontSize: 12),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _section(BuildContext context, String title, List<Widget> children) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Glass(
          radius: 26,
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(title.toUpperCase(),
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, letterSpacing: 0.8, color: Theme.of(context).hintColor)),
              const SizedBox(height: 10),
              ...children,
            ],
          ),
        ),
      );
}

class _BlobPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawCircle(Offset(size.width * 0.2, size.height * 0.3), size.height * 0.35, Paint()..color = const Color(0xFFFF5F6D));
    canvas.drawCircle(Offset(size.width * 0.78, size.height * 0.75), size.height * 0.4, Paint()..color = Brand.mint);
    final p = Paint()
      ..color = Colors.white
      ..strokeWidth = 4;
    canvas.drawLine(Offset(size.width * 0.45, size.height), Offset(size.width * 0.62, 0), p);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
