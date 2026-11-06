import 'dart:async';

import 'package:flutter/material.dart';

import '../core/models.dart';
import '../core/services.dart';
import '../core/settings.dart';
import '../ui/glass.dart';
import '../ui/theme.dart';
import 'mod_screen.dart';
import 'settings_screen.dart';

/// Shown instead of the map while a moderator has switched maintenance mode on.
/// Leaves by itself (realtime push, or a check every 30 s) when maintenance ends.
class MaintenanceScreen extends StatefulWidget {
  const MaintenanceScreen({super.key, required this.info});
  final MaintenanceInfo info;
  @override
  State<MaintenanceScreen> createState() => _MaintenanceScreenState();
}

class _MaintenanceScreenState extends State<MaintenanceScreen> {
  Timer? _timer;
  bool _checking = false;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 30), (_) => _check());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _check() async {
    if (_checking) return;
    final services = ServicesScope.of(context);
    setState(() => _checking = true);
    try {
      services.maintenance.value = await services.api.maintenance();
    } catch (_) {
      /* still unreachable: keep showing this screen */
    } finally {
      if (mounted) setState(() => _checking = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = SettingsScope.of(context).s;
    final info = widget.info;
    final until = info.until;
    String two(int v) => v.toString().padLeft(2, '0');
    return SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 520),
            child: Glass(
              radius: Radii.card,
              padding: const EdgeInsets.fromLTRB(22, 26, 22, 22),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  // the icon alone, no round background (minimal look)
                  if (info.endOfLife)
                    const Icon(Icons.pause_circle_outline_rounded, size: 72, color: Brand.accent)
                  else
                    const Icon(Icons.construction_rounded, size: 72, color: Brand.amber),
                  const SizedBox(height: 16),
                  Text(s.t(info.endOfLife ? 'eolTitle' : 'maintenanceTitle'),
                      textAlign: TextAlign.center, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 10),
                  Text(info.message ?? s.t(info.endOfLife ? 'eolDefault' : 'maintenanceDefault'),
                      textAlign: TextAlign.center, style: const TextStyle(fontSize: 16, height: 1.5)),
                  if (until != null) ...[
                    const SizedBox(height: 10),
                    Text(
                      s.t('maintenanceUntil').replaceAll('{time}', '${two(until.hour)}:${two(until.minute)} ${two(until.day)}/${two(until.month)}'),
                      style: const TextStyle(fontWeight: FontWeight.w700, color: Brand.amber),
                    ),
                  ],
                  if (!info.endOfLife) ...[
                    const SizedBox(height: 10),
                    Text(s.t('maintenanceAuto'), textAlign: TextAlign.center, style: TextStyle(color: Theme.of(context).hintColor)),
                  ],
                  const SizedBox(height: 18),
                  Wrap(
                    spacing: 10,
                    runSpacing: 10,
                    alignment: WrapAlignment.center,
                    children: [
                      FilledButton.icon(
                        onPressed: _checking ? null : _check,
                        icon: _checking
                            ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                            : const Icon(Icons.refresh_rounded),
                        label: Text(s.t('maintenanceRetry')),
                      ),
                      OutlinedButton.icon(
                        onPressed: () => showLanguagePicker(context),
                        icon: const Icon(Icons.translate_rounded),
                        label: Text(s.t('language')),
                      ),
                      // Moderators keep working during maintenance (and switch it off from there).
                      TextButton.icon(
                        onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(
                          builder: (_) => Scaffold(appBar: AppBar(title: Text(s.t('moderatorArea'))), body: const ModScreen()),
                        )),
                        icon: const Icon(Icons.shield_rounded),
                        label: Text(s.t('moderatorArea')),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
