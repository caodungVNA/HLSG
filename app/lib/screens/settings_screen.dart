import 'package:flutter/material.dart';
import 'package:package_info_plus/package_info_plus.dart';

import '../core/services.dart';
import '../ui/glass.dart';
import '../ui/theme.dart';
import 'mod_screen.dart';

/// Project credit: Group 8, Soft Skills course, Semester I final project, 2026/2027.
const kTeam = ['Cao Trần Tiến Dũng', 'Trần Lê Diễm Quỳnh', 'Lâm Gia Phú', 'Nguyễn Trần Triệu Lộc', 'Nguyễn Công Phúc Thịnh'];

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
            constraints: const BoxConstraints(maxWidth: 680),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(8, 8, 8, 14),
                  child: Text(s.t('settings'), style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w800, letterSpacing: -0.5)),
                ),
                _section(context, s.t('textSize'), [
                  SegmentedButton<String>(
                    showSelectedIcon: false,
                    segments: [
                      ButtonSegment(value: 'md', label: Text(s.t('textMd'))),
                      ButtonSegment(value: 'lg', label: Text(s.t('textLg'))),
                      ButtonSegment(value: 'xl', label: Text(s.t('textXl'))),
                    ],
                    selected: {st.textSize},
                    onSelectionChanged: (v) => st.textSize = v.first,
                  ),
                  const SizedBox(height: 6),
                  Text(s.t('textSizeHint'), style: TextStyle(color: Theme.of(context).hintColor)),
                ]),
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
                      title: Text(s.t('trafficLive')),
                      subtitle: Text(s.t('trafficLiveHint'))),
                  SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      value: st.performanceMode,
                      onChanged: (v) => st.performanceMode = v,
                      title: Text(s.t('performanceMode')),
                      subtitle: Text(s.t('performanceModeHint'))),
                ]),
                _section(context, s.t('moderatorArea'), [
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.shield_rounded, color: Brand.blue),
                    title: Text(s.t('openModerator')),
                    subtitle: Text(s.t('openModeratorHint')),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(
                      builder: (_) => Scaffold(
                        appBar: AppBar(title: Text(s.t('moderatorArea'))),
                        body: const ModScreen(),
                      ),
                    )),
                  ),
                ]),
                _section(context, s.t('server'), [
                  TextField(
                    controller: serverCtrl,
                    keyboardType: TextInputType.url,
                    decoration: const InputDecoration(hintText: 'https://trackerrt.n2.tinhgon.xyz'),
                    onSubmitted: (v) async {
                      st.apiUrl = v;
                      await services.loadConfig();
                    },
                  ),
                ]),
                _section(context, s.t('about'), [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 40,
                        height: 40,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(color: Theme.of(context).colorScheme.primary, shape: BoxShape.circle),
                        child: const Text('N8', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800)),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('© ${s.t('creditLine')}', style: const TextStyle(fontWeight: FontWeight.w600, height: 1.4)),
                            const SizedBox(height: 6),
                            Text('${s.t('creditMembers')} ${kTeam.join(' · ')}', style: const TextStyle(height: 1.4)),
                          ],
                        ),
                      ),
                    ],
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
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(title.toUpperCase(),
                  style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, letterSpacing: 0.8, color: Theme.of(context).hintColor)),
              const SizedBox(height: 10),
              ...children,
            ],
          ),
        ),
      );
}
