import 'package:flutter/material.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/services.dart';
import '../ui/glass.dart';
import '../ui/theme.dart';
import 'mod_screen.dart';

/// Project credit: Group 8, Soft Skills course, Semester I final project, 2026/2027.
const kTeam = ['Cao Trần Tiến Dũng', 'Trần Lê Diễm Quỳnh', 'Lâm Gia Phú', 'Nguyễn Trần Triệu Lộc', 'Nguyễn Công Phúc Thịnh'];

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  // Rebuilds whenever a setting changes: without this the switches saved their value but did not move.
  @override
  Widget build(BuildContext context) => ListenableBuilder(listenable: ServicesScope.of(context).settings, builder: (context, _) => _page(context));

  Widget _page(BuildContext context) {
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
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.translate_rounded),
                    title: Text(s.t('language')),
                    trailing: Row(mainAxisSize: MainAxisSize.min, children: [
                      Text(_langName(st.lang), style: TextStyle(color: Theme.of(context).hintColor)),
                      const Icon(Icons.chevron_right_rounded),
                    ]),
                    onTap: () => showLanguagePicker(context),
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
                    decoration: const InputDecoration(hintText: 'https://incident404.com'),
                    onSubmitted: (v) async {
                      st.apiUrl = v;
                      await services.loadConfig();
                    },
                  ),
                ]),
                Wrap(alignment: WrapAlignment.center, spacing: 4, children: [
                  TextButton.icon(
                    onPressed: () => launchUrl(Uri.parse('${services.api.base}/privacy'), mode: LaunchMode.externalApplication),
                    icon: const Icon(Icons.privacy_tip_outlined, size: 18),
                    label: Text(s.t('privacyPolicy')),
                  ),
                  TextButton.icon(
                    style: TextButton.styleFrom(foregroundColor: Theme.of(context).colorScheme.error),
                    onPressed: () => _eraseMyData(context, services),
                    icon: const Icon(Icons.delete_forever_outlined, size: 18),
                    label: Text(s.t('deleteMyData')),
                  ),
                ]),
                FutureBuilder<PackageInfo>(
                  future: PackageInfo.fromPlatform(),
                  builder: (_, snap) => Padding(
                    padding: const EdgeInsets.all(12),
                    // Page footer: version, then the project credit (the only place it appears).
                    child: Text(
                      'HLSG ${snap.data?.version ?? ''} · device ${st.deviceId.substring(0, 8)}\n'
                      '© ${s.t('creditLine')} ${s.t('creditMembers')} ${kTeam.join(', ')}.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Theme.of(context).hintColor, fontSize: 11.5, height: 1.5),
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

  /// "Delete my data": confirm, erase everything this device sent on the server, then start with a fresh device id.
  Future<void> _eraseMyData(BuildContext context, Services services) async {
    final s = services.settings.s;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(s.t('deleteMyData')),
        content: Text(s.t('deleteMyDataAsk')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(s.t('cancel'))),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: Theme.of(ctx).colorScheme.error),
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(s.t('delete')),
          ),
        ],
      ),
    );
    if (ok != true || !context.mounted) return;
    final messenger = ScaffoldMessenger.of(context);
    try {
      await services.api.eraseMyData();
      await services.settings.resetDeviceId();
      messenger.showSnackBar(SnackBar(content: Text(s.t('deleteMyDataDone'))));
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text('$e')));
    }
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

String _langName(String code) => code == 'vi' ? 'Tiếng Việt' : 'English';

/// Popup for choosing the interface language.
Future<void> showLanguagePicker(BuildContext context) {
  final st = ServicesScope.of(context).settings;
  return showDialog<void>(
    context: context,
    builder: (ctx) => SimpleDialog(
      title: Row(children: [const Icon(Icons.translate_rounded), const SizedBox(width: 10), Text(st.s.t('language'))]),
      children: [
        for (final (code, name, hint) in const [('vi', 'Tiếng Việt', 'Vietnamese'), ('en', 'English', 'Tiếng Anh')])
          ListTile(
            title: Text(name, style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text(hint),
            trailing: st.lang == code ? Icon(Icons.check_rounded, color: Theme.of(ctx).colorScheme.primary) : null,
            onTap: () {
              st.lang = code;
              Navigator.pop(ctx);
            },
          ),
      ],
    ),
  );
}
