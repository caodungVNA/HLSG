import 'package:flutter/material.dart';

import '../core/i18n.dart';
import '../core/models.dart';

/// Road card: state now, usually busiest times, the usual pattern through the day and by weekday,
/// and the measured 7 / 30-day averages. Opened by tapping a road on the map.
class RoadCard extends StatelessWidget {
  const RoadCard({super.key, required this.road, required this.s});
  final Map<String, dynamic> road;
  final S s;

  static const _daysVi = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  static const _daysEn = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  static int _level(num r) => r < 0.5 ? 2 : (r < 0.75 ? 1 : 0);

  String _lvl(int l) => l == 2 ? s.t('flowRed') : (l == 1 ? s.t('flowYellow') : s.t('flowGreen'));

  Widget _bars(BuildContext context, List<double> values, String? Function(int) label, int? mark) {
    final hint = Theme.of(context).hintColor;
    return Column(children: [
      SizedBox(
        height: 40,
        child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          for (var i = 0; i < values.length; i++)
            Expanded(
              child: Container(
                margin: const EdgeInsets.symmetric(horizontal: 1),
                height: 4 + (1 - values[i]).clamp(0.0, 1.0) * 34,
                decoration: BoxDecoration(
                  color: FlowSegment.colors[_level(values[i])].withValues(alpha: mark == null || mark == i ? 1 : 0.7),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
        ]),
      ),
      const SizedBox(height: 2),
      Row(children: [
        for (var i = 0; i < values.length; i++)
          Expanded(child: Text(label(i) ?? '', textAlign: TextAlign.center, maxLines: 1, overflow: TextOverflow.visible, style: TextStyle(fontSize: 10, color: hint))),
      ]),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final days = s.lang == 'vi' ? _daysVi : _daysEn;
    final now = road['now'] as Map;
    final free = (road['free'] as num).toInt();
    final week = (road['week'] as List).map((e) => (e as num).toDouble()).toList();
    final today = (road['today'] as num).toInt();
    final byDay = (road['byDay'] as List).map((e) => (e as num).toDouble()).toList();
    final peaks = (road['peaks'] as List).cast<Map>().take(3).toList();
    final hint = Theme.of(context).hintColor;
    String two(int v) => v.toString().padLeft(2, '0');
    Widget head(String t) => Padding(
          padding: const EdgeInsets.only(top: 12, bottom: 4),
          child: Text(t.toUpperCase(), style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, letterSpacing: 0.4, color: hint)),
        );
    Widget dot(int l) => Container(width: 14, height: 5, margin: const EdgeInsets.only(right: 8), decoration: BoxDecoration(color: FlowSegment.colors[l], borderRadius: BorderRadius.circular(3)));
    String avg(Map? a) => a == null ? '—' : '${a['speed']} km/h · ${_lvl(_level(a['ratio'] as num))}';
    final level = (now['level'] as num).toInt();
    final speed = now['speed'] as num?;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
      Row(children: [
        dot(level),
        Text(_lvl(level), style: const TextStyle(fontWeight: FontWeight.w700)),
        const SizedBox(width: 6),
        Flexible(
          child: Text(
            speed != null ? '· ${speed.toInt()} km/h ${s.t('roadMeasured')}' : '· ~${now['expected']} km/h ${s.t('roadUsual')}',
            style: TextStyle(color: hint),
          ),
        ),
      ]),
      head(s.t('roadPeaks')),
      for (final p in peaks)
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 2),
          child: Row(children: [
            dot((p['level'] as num).toInt()),
            Text('${days[(p['day'] as num).toInt()]} ${two((p['hour'] as num).toInt())}:00–${two((p['hour'] as num).toInt() + 1)}:00',
                style: const TextStyle(fontWeight: FontWeight.w600)),
            Text('  · ~${((p['ratio'] as num) * free).round()} km/h', style: TextStyle(color: hint, fontSize: 12.5)),
          ]),
        ),
      head('${s.t('roadToday')} (${days[today]})'),
      _bars(context, week.sublist(today * 24, today * 24 + 24), (i) => i % 3 == 0 ? '${i}h' : null, DateTime.now().hour),
      head(s.t('roadByDay')),
      _bars(context, byDay, (i) => days[i], today),
      const SizedBox(height: 10),
      Wrap(spacing: 14, runSpacing: 4, children: [
        Text('${s.t('roadWeek')}: ${avg(road['week7'] as Map?)}', style: const TextStyle(fontWeight: FontWeight.w600)),
        Text('${s.t('roadMonth')}: ${avg(road['month30'] as Map?)}', style: const TextStyle(fontWeight: FontWeight.w600)),
      ]),
      const SizedBox(height: 6),
      Text(road['learned'] == true ? s.t('roadLearned') : s.t('roadModel'), style: TextStyle(color: hint, fontSize: 12)),
    ]);
  }
}
