import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:package_info_plus/package_info_plus.dart';

import 'core/models.dart';
import 'core/services.dart';
import 'core/tile_cache.dart';
import 'core/settings.dart';
import 'screens/editor_screen.dart';
import 'screens/profile_screen.dart';
import 'screens/live_map_screen.dart';
import 'screens/maintenance_screen.dart';
import 'screens/settings_screen.dart';
import 'ui/glass.dart';
import 'ui/theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final settings = await AppSettings.load();
  await initTileCache();
  final services = Services(settings);
  unawaited(services.loadConfig());
  // Keep provider list / tile sessions fresh in long-running sessions.
  Timer.periodic(const Duration(minutes: 10), (_) => services.loadConfig());
  runApp(TrackerApp(services: services));
}

class TrackerApp extends StatelessWidget {
  const TrackerApp({super.key, required this.services});
  final Services services;

  @override
  Widget build(BuildContext context) {
    return SettingsScope(
      settings: services.settings,
      child: ServicesScope(
        services: services,
        child: Builder(builder: (context) {
          final st = SettingsScope.of(context);
          return MaterialApp(
            title: 'HLSG – Hết Lạc Sài Gòn',
            debugShowCheckedModeBanner: false,
            themeMode: st.themeMode,
            theme: buildTheme(Brightness.light),
            darkTheme: buildTheme(Brightness.dark),
            locale: Locale(st.lang),
            supportedLocales: const [Locale('vi'), Locale('en')],
            localizationsDelegates: const [
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            // Settings → Text size scales all text on top of the platform setting (the map itself is unaffected).
            builder: (context, child) {
              final mq = MediaQuery.of(context);
              return MediaQuery(
                data: mq.copyWith(textScaler: TextScaler.linear((mq.textScaler.scale(1) * st.textScale).clamp(1.0, 2.0))),
                child: child ?? const SizedBox.shrink(),
              );
            },
            home: const HomeShell(),
          );
        }),
      ),
    );
  }
}

/// Map-first shell: screens above a solid bottom bar + the "Report" action. The moderator area is opened from Settings.
class HomeShell extends StatefulWidget {
  const HomeShell({super.key});
  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;
  final _navigating = ValueNotifier<bool>(false);
  final _mapKey = GlobalKey<LiveMapScreenState>();
  bool _updateChecked = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    ServicesScope.of(context).config.addListener(_checkVersion);
  }

  /// Tell users when their build is older than the server's minimum supported client.
  Future<void> _checkVersion() async {
    final cfg = ServicesScope.of(context).config.value;
    if (cfg == null || _updateChecked) return;
    _updateChecked = true;
    final info = await PackageInfo.fromPlatform();
    if (_older(info.version, cfg.minClient) && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        duration: const Duration(seconds: 10),
        content: Text(SettingsScope.of(context).s.t('updateRequired')),
      ));
    }
  }

  static bool _older(String a, String b) {
    List<int> p(String v) => v.split('+').first.split('.').map((x) => int.tryParse(x) ?? 0).toList();
    final x = p(a), y = p(b);
    for (var i = 0; i < 3; i++) {
      final xi = i < x.length ? x[i] : 0, yi = i < y.length ? y[i] : 0;
      if (xi != yi) return xi < yi;
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    final s = services.settings.s;
    final pad = MediaQuery.of(context).padding;
    final wide = MediaQuery.of(context).size.width >= 900;
    final keyboard = MediaQuery.viewInsetsOf(context).bottom;
    final cs = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;

    // The bars reach the edges of the screen, so the system's own bars take their colour and its icons stay readable.
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: (dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark).copyWith(
        statusBarColor: Colors.transparent,
        systemNavigationBarColor: cs.surface,
        systemNavigationBarDividerColor: Colors.transparent,
        systemNavigationBarIconBrightness: dark ? Brightness.light : Brightness.dark,
      ),
      child: Scaffold(
      extendBody: true,
      resizeToAvoidBottomInset: false,
      body: ValueListenableBuilder(
        valueListenable: services.config,
        builder: (context, cfg, _) {
          if (cfg == null) {
            return Center(
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                const CircularProgressIndicator(),
                const SizedBox(height: 14),
                ValueListenableBuilder<String?>(
                  valueListenable: services.configError,
                  builder: (_, err, __) => err == null
                      ? const SizedBox.shrink()
                      : Padding(
                          padding: const EdgeInsets.all(20),
                          child: Text('${services.settings.apiUrl}\n$err', textAlign: TextAlign.center),
                        ),
                ),
              ]),
            );
          }
          return ValueListenableBuilder<MaintenanceInfo?>(
            valueListenable: services.maintenance,
            builder: (context, m, child) => m?.on == true ? MaintenanceScreen(info: m!) : child!,
            // StackFit.expand: the stack always fills the screen. (With the tab bar gone while navigating, a
            // loose stack shrank to 0×0 and clipped everything away — the white screen on "Start".)
            child: Stack(
            fit: StackFit.expand,
            children: [
              Positioned.fill(
                child: IndexedStack(
                  index: _index,
                  children: [
                    LiveMapScreen(key: _mapKey, navigating: _navigating),
                    // the keyboard covers the bottom of these pages: let them scroll above it
                    Padding(padding: EdgeInsets.only(bottom: keyboard), child: const EditorScreen()),
                    const ProfileScreen(),
                    Padding(padding: EdgeInsets.only(bottom: keyboard), child: const SettingsScreen()),
                  ],
                ),
              ),
              ValueListenableBuilder<bool>(
                valueListenable: _navigating,
                // hidden while navigating and while typing (it would sit on top of the keyboard's input)
                builder: (_, nav, __) => nav || keyboard > 0
                    ? const Positioned(left: 0, top: 0, child: SizedBox.shrink())
                    : Positioned(
                        left: 0,
                        right: 0,
                        bottom: 0,
                        // docked to the bottom edge, square at the screen's corners whatever their shape
                        child: Material(
                          color: cs.surface,
                          shape: Border(top: BorderSide(color: cs.outlineVariant)),
                          child: Padding(
                            padding: EdgeInsets.only(bottom: pad.bottom),
                            child: Center(
                              heightFactor: 1,
                              child: ConstrainedBox(
                                constraints: BoxConstraints(maxWidth: wide ? 620 : 560),
                                child: SizedBox(
                                  height: kTabBarHeight,
                                  child: Padding(
                                    padding: const EdgeInsets.fromLTRB(6, 6, 8, 6),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          child: GlassTabBar(
                                            index: _index,
                                            onTap: (i) => setState(() => _index = i),
                                            items: [
                                              (icon: Icons.map_rounded, label: s.t('liveMap')),
                                              (icon: Icons.edit_road_rounded, label: s.t('editor')),
                                              (icon: Icons.person_rounded, label: s.vi ? 'Hồ sơ' : 'Profile'),
                                              (icon: Icons.tune_rounded, label: s.t('settings')),
                                            ],
                                          ),
                                        ),
                                        const SizedBox(width: 8),
                                        GlassCircleButton(
                                          icon: Icons.add_alert_rounded,
                                          tooltip: s.t('report'),
                                          tint: Brand.accent,
                                          iconColor: Colors.white,
                                          onPressed: () {
                                            setState(() => _index = 0);
                                            _mapKey.currentState?.openReport();
                                          },
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
              ),
            ],
          ),
          );
        },
      ),
      ),
    );
  }
}
