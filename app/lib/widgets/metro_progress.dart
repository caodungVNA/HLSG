import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/services.dart';

/// Construction status of the city's metro lines (press sources, from /api/metro/projects).
/// Status names (vi, en) of a metro project, also shown when a metro line is tapped on the map.
const metroStatusNames = {
  'operating': ('Đang khai thác', 'In service'),
  'construction': ('Đang thi công', 'Under construction'),
  'preparing': ('Đang giải phóng mặt bằng', 'Clearing land'),
  'planned': ('Chuẩn bị khởi công', 'Planned'),
};

class MetroProgress extends StatefulWidget {
  const MetroProgress({super.key, this.onShow});

  /// Points the map at a line (project id, colour); the sheet closes first.
  final void Function(String projectId, Color colour)? onShow;
  @override
  State<MetroProgress> createState() => _MetroProgressState();
}

class _MetroProgressState extends State<MetroProgress> {
  Map<String, dynamic>? _data;
  bool _failed = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_data != null || _failed) return;
    ServicesScope.of(context).api.get('/api/metro/projects').then((j) {
      if (mounted) setState(() => _data = Map<String, dynamic>.from(j as Map));
    }).catchError((_) {
      if (mounted) setState(() => _failed = true);
    });
  }

  Color _hex(String s) => Color(int.tryParse('FF${s.replaceFirst('#', '')}', radix: 16) ?? 0xFF64748B);

  @override
  Widget build(BuildContext context) {
    final vi = ServicesScope.of(context).settings.s.vi;
    final k = vi ? 'vi' : 'en';
    if (_failed) return Padding(padding: const EdgeInsets.all(16), child: Text(vi ? 'Không tải được dữ liệu.' : 'Could not load.'));
    final d = _data;
    if (d == null) return const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()));
    final hint = Theme.of(context).hintColor;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Text(vi ? 'Tổng hợp từ báo chí, cập nhật ${d['updatedAt']}. Bấm "Nguồn" để xem bài gốc.' : 'From the press, updated ${d['updatedAt']}. Open "Sources" for the articles.',
          style: TextStyle(color: hint)),
      const SizedBox(height: 10),
      for (final raw in (d['projects'] as List)) ...[
        Builder(builder: (context) {
          final p = Map<String, dynamic>.from(raw as Map);
          final colour = _hex(p['colour'] as String? ?? '#64748b');
          final st = metroStatusNames[p['status']] ?? ('', '');
          return Card(
            margin: const EdgeInsets.only(bottom: 10),
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Container(width: 12, height: 12, decoration: BoxDecoration(color: colour, shape: BoxShape.circle)),
                  const SizedBox(width: 8),
                  Expanded(child: Text((p['name'] as Map)[k] as String, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16))),
                ]),
                const SizedBox(height: 4),
                Text(vi ? st.$1 : st.$2, style: TextStyle(color: colour, fontWeight: FontWeight.w700)),
                if (widget.onShow != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: FilledButton.tonalIcon(
                      style: FilledButton.styleFrom(backgroundColor: colour.withValues(alpha: 0.14), foregroundColor: Theme.of(context).colorScheme.onSurface),
                      onPressed: () {
                        Navigator.of(context).maybePop();
                        widget.onShow!(p['id'] as String, colour);
                      },
                      icon: Icon(Icons.map_rounded, size: 18, color: colour),
                      label: Text(vi ? 'Xem trên bản đồ' : 'Show on the map'),
                    ),
                  ),
                const SizedBox(height: 6),
                for (final f in (p['facts'] as List)) Padding(padding: const EdgeInsets.only(bottom: 3), child: Text('• ${(f as Map)[k]}')),
                for (final m in (p['milestones'] as List))
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text('${(m as Map)['date']} – ${m[k]}', style: TextStyle(color: hint, fontSize: 13)),
                  ),
                TextButton(
                  style: TextButton.styleFrom(padding: EdgeInsets.zero),
                  onPressed: () => showModalBottomSheet<void>(
                    context: context,
                    builder: (c) => ListView(shrinkWrap: true, children: [
                      for (final s in (p['sources'] as List))
                        ListTile(
                          leading: const Icon(Icons.open_in_new_rounded),
                          title: Text((s as Map)['title'] as String),
                          onTap: () => launchUrl(Uri.parse(s['url'] as String), mode: LaunchMode.externalApplication),
                        ),
                    ]),
                  ),
                  child: Text(vi ? 'Nguồn' : 'Sources'),
                ),
              ]),
            ),
          );
        }),
      ],
      Text((d['vision'] as Map)[k] as String, style: TextStyle(color: hint)),
    ]);
  }
}
