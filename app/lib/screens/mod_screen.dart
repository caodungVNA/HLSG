import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../core/api.dart';
import '../core/i18n.dart';
import '../core/models.dart';
import '../core/realtime.dart';
import '../core/services.dart';
import '../ui/glass.dart';
import '../ui/theme.dart';
import '../widgets/forms.dart';
import '../widgets/trt_map.dart';

/// Moderator app (all platforms): review queue with AI verdicts, live ops map, feedback inbox, publish notices.
class ModScreen extends StatefulWidget {
  const ModScreen({super.key});
  @override
  State<ModScreen> createState() => _ModScreenState();
}

class _ModScreenState extends State<ModScreen> {
  String? _name;
  bool _checking = false;
  final _tokenCtrl = TextEditingController();

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final token = ServicesScope.of(context).settings.modToken;
    if (token != null && _name == null && !_checking) _verify(token);
  }

  Future<void> _verify(String token) async {
    final services = ServicesScope.of(context);
    setState(() => _checking = true);
    try {
      final name = await services.api.modWhoami(token);
      services.settings.modToken = token;
      if (mounted) setState(() => _name = name);
    } on ApiException catch (e) {
      if (e.status == 401) services.settings.modToken = null;
      if (mounted) toast(context, e.message, error: true);
    } finally {
      if (mounted) setState(() => _checking = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    final s = services.settings.s;
    final token = services.settings.modToken;
    if (token == null || _name == null) {
      return _login(s);
    }
    return _ModDashboard(
      token: token,
      name: _name!,
      onSignOut: () {
        services.closeMod();
        services.settings.modToken = null;
        setState(() => _name = null);
      },
    );
  }

  Widget _login(S s) {
    final pad = MediaQuery.of(context).padding;
    return Container(
      decoration: BoxDecoration(
        gradient: RadialGradient(
          center: const Alignment(-0.8, -1),
          radius: 1.4,
          colors: [Brand.amber.withValues(alpha: 0.25), Theme.of(context).scaffoldBackgroundColor],
        ),
      ),
      padding: EdgeInsets.only(top: pad.top, bottom: pad.bottom + 90),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Glass(
              radius: 30,
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Icon(Icons.shield_rounded, size: 40, color: Brand.amber),
                  const SizedBox(height: 10),
                  Text(s.t('modLogin'), style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 16),
                  TextField(
                    controller: _tokenCtrl,
                    obscureText: true,
                    decoration: InputDecoration(labelText: s.t('modToken')),
                    onSubmitted: (v) => v.trim().isEmpty ? null : _verify(v.trim()),
                  ),
                  const SizedBox(height: 14),
                  FilledButton(
                    onPressed: _checking ? null : () => _tokenCtrl.text.trim().isEmpty ? null : _verify(_tokenCtrl.text.trim()),
                    child: _checking
                        ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                        : Text(s.t('signIn')),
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

class _ModDashboard extends StatefulWidget {
  const _ModDashboard({required this.token, required this.name, required this.onSignOut});
  final String token;
  final String name;
  final VoidCallback onSignOut;
  @override
  State<_ModDashboard> createState() => _ModDashboardState();
}

class _ModDashboardState extends State<_ModDashboard> {
  int _view = 0;
  Map<String, dynamic> _stats = {};
  List<Report>? _queue;
  Report? _selected;
  late Realtime _rt;
  final _subs = <StreamSubscription<dynamic>>[];
  Timer? _debounce;
  bool _ready = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_ready) return;
    _ready = true;
    final services = ServicesScope.of(context);
    _rt = services.modRealtime(widget.token);
    _subs.addAll([
      _rt.stats.listen((s) => setState(() => _stats = s)),
      _rt.queueChanged.listen((_) {
        _debounce?.cancel();
        _debounce = Timer(const Duration(milliseconds: 400), _loadQueue);
      }),
    ]);
    services.api.modStats(widget.token).then((s) => mounted ? setState(() => _stats = s) : null).catchError((_) => null);
    _loadQueue();
  }

  @override
  void dispose() {
    for (final s in _subs) {
      s.cancel();
    }
    _debounce?.cancel();
    super.dispose();
  }

  Future<void> _loadQueue() async {
    try {
      final q = await ServicesScope.of(context).api.modReports(widget.token, 'needs_review,pending');
      if (!mounted) return;
      setState(() {
        _queue = q;
        if (_selected != null) {
          final match = q.where((r) => r.id == _selected!.id);
          _selected = match.isEmpty ? (q.isEmpty ? null : q.first) : match.first;
        }
      });
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message, error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = ServicesScope.of(context).settings.s;
    final pad = MediaQuery.of(context).padding;
    final wide = MediaQuery.of(context).size.width >= 900;
    int stat(String k) => (_stats[k] as num?)?.toInt() ?? 0;
    final statsRow = Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        _Stat(label: s.t('statReview'), value: stat('reportsNeedsReview') + stat('reportsPending'), color: Brand.amber),
        _Stat(label: s.t('statActive'), value: stat('reportsActive')),
        _Stat(label: s.t('statOnline'), value: stat('online'), color: Brand.mint),
        _Stat(label: s.t('statNav'), value: stat('navigating')),
      ],
    );

    return Padding(
      padding: EdgeInsets.fromLTRB(10, pad.top + 10, 10, pad.bottom + 96),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Glass(
            radius: 999,
            padding: const EdgeInsets.fromLTRB(16, 4, 4, 4),
            child: Row(
              children: [
                const Icon(Icons.shield_rounded, color: Brand.amber),
                const SizedBox(width: 8),
                Text(widget.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(width: 8),
                ValueListenableBuilder<bool>(
                  valueListenable: _rt.connected,
                  builder: (_, ok, __) => Icon(Icons.circle, size: 10, color: ok ? Brand.mint : Brand.warn),
                ),
                const Spacer(),
                SegmentedButton<int>(
                  showSelectedIcon: false,
                  segments: [
                    ButtonSegment(
                        value: 0, icon: const Icon(Icons.inbox_rounded), tooltip: s.t('queue'), label: wide ? Text(s.t('queue')) : null),
                    ButtonSegment(
                        value: 1,
                        icon: const Icon(Icons.radar_rounded),
                        tooltip: s.t('liveOps'),
                        label: wide ? Text(s.t('liveOps')) : null),
                    ButtonSegment(
                        value: 2,
                        icon: const Icon(Icons.forum_rounded),
                        tooltip: s.t('feedback'),
                        label: wide ? Text(s.t('feedback')) : null),
                    ButtonSegment(
                        value: 3,
                        icon: const Icon(Icons.campaign_rounded),
                        tooltip: s.t('report'),
                        label: wide ? Text(s.t('report')) : null),
                    ButtonSegment(
                        value: 4,
                        icon: const Icon(Icons.insights_rounded),
                        tooltip: s.t('aiQuality'),
                        label: wide ? Text(s.t('aiQuality')) : null),
                  ],
                  selected: {_view},
                  onSelectionChanged: (v) => setState(() => _view = v.first),
                ),
                IconButton(tooltip: s.t('signOut'), onPressed: widget.onSignOut, icon: const Icon(Icons.logout_rounded)),
              ],
            ),
          ),
          const SizedBox(height: 10),
          statsRow,
          const SizedBox(height: 10),
          Expanded(
            child: switch (_view) {
              0 => _queueView(s, wide),
              1 => _LiveOps(rt: _rt, token: widget.token),
              2 => _FeedbackInbox(token: widget.token),
              4 => _AiQuality(token: widget.token),
              _ => _Publish(token: widget.token),
            },
          ),
        ],
      ),
    );
  }

  Widget _queueView(S s, bool wide) {
    final q = _queue;
    if (q == null) return const Center(child: CircularProgressIndicator());
    if (q.isEmpty) return Center(child: Text(s.t('emptyQueue')));
    final list = Glass(
      radius: 24,
      child: ListView.builder(
        padding: const EdgeInsets.all(8),
        itemCount: q.length,
        itemBuilder: (_, i) {
          final r = q[i];
          final on = _selected?.id == r.id;
          return ListTile(
            selected: on,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
            leading: Icon(Brand.typeIcon(r.type), color: Brand.typeColor(r.type)),
            title: Text(r.title, maxLines: 1, overflow: TextOverflow.ellipsis),
            subtitle: Text(
                '${fmtAgo(r.createdAt, s.lang)} · ${r.ai != null ? 'AI ${r.ai!.decision} ${(r.ai!.confidence * 100).round()}%' : s.t('pending')}'),
            trailing: StatusChip(status: r.status, label: s.t(r.status)),
            onTap: () {
              if (wide) {
                setState(() => _selected = r);
              } else {
                Navigator.of(context).push(MaterialPageRoute<void>(
                  builder: (_) => Scaffold(
                    appBar: AppBar(title: Text(r.title)),
                    body: SingleChildScrollView(
                        padding: const EdgeInsets.all(12),
                        child: _ReviewDetail(report: r, token: widget.token, onDone: () => Navigator.of(context).pop())),
                  ),
                ));
              }
            },
          );
        },
      ),
    );
    if (!wide) return list;
    final sel = _selected ?? q.first;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SizedBox(width: 360, child: list),
        const SizedBox(width: 10),
        Expanded(
          child: Glass(
            radius: 24,
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(14),
              child: _ReviewDetail(key: ValueKey(sel.id), report: sel, token: widget.token, onDone: _loadQueue),
            ),
          ),
        ),
      ],
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.label, required this.value, this.color});
  final String label;
  final int value;
  final Color? color;
  @override
  Widget build(BuildContext context) => Glass(
        radius: 18,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('$value',
                style:
                    TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: color, fontFeatures: const [FontFeature.tabularFigures()])),
            Text(label, style: TextStyle(fontSize: 12, color: Theme.of(context).hintColor, fontWeight: FontWeight.w600)),
          ],
        ),
      );
}

class _ReviewDetail extends StatefulWidget {
  const _ReviewDetail({super.key, required this.report, required this.token, required this.onDone});
  final Report report;
  final String token;
  final VoidCallback onDone;
  @override
  State<_ReviewDetail> createState() => _ReviewDetailState();
}

class _ReviewDetailState extends State<_ReviewDetail> {
  late final _title = TextEditingController(text: widget.report.title);
  final _note = TextEditingController();
  late String _type = widget.report.type;
  late String _severity = widget.report.severity;
  bool _busy = false;
  final _map = MapController();

  Future<void> _decide(String decision) async {
    final services = ServicesScope.of(context);
    setState(() => _busy = true);
    try {
      final patch = <String, dynamic>{
        if (_type != widget.report.type) 'type': _type,
        if (_title.text != widget.report.title) 'title': _title.text,
        if (_severity != widget.report.severity) 'severity': _severity,
      };
      await services.api.modDecide(widget.token, widget.report.id, decision,
          note: _note.text.isEmpty ? null : _note.text, patch: patch.isEmpty ? null : patch);
      if (mounted) toast(context, '${services.settings.s.t(decision)} ✓');
      widget.onDone();
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message, error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    final s = services.settings.s;
    final r = widget.report;
    final ai = r.ai;
    final aiColor = switch (ai?.decision) { 'approve' => Brand.ok, 'reject' => Brand.danger, _ => Brand.warn };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SizedBox(
          height: 200,
          child: r.photos.isEmpty
              ? Center(child: Text(s.vi ? 'Không có ảnh' : 'No photo'))
              : ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: r.photos.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 8),
                  itemBuilder: (_, i) => ClipRRect(
                    borderRadius: BorderRadius.circular(16),
                    child: Image.network(services.api.photoUrl(r.photos[i]),
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => const SizedBox(width: 200, child: Icon(Icons.broken_image_outlined))),
                  ),
                ),
        ),
        const SizedBox(height: 10),
        ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: SizedBox(
            height: 200,
            child: TrtMap(controller: _map, center: LatLng(r.lat, r.lng), zoom: 16, reports: [r]),
          ),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            color: aiColor.withValues(alpha: 0.08),
            border: Border(left: BorderSide(color: aiColor, width: 4)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(s.t('aiVerdict').toUpperCase(), style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, letterSpacing: 0.6)),
              const SizedBox(height: 6),
              if (ai == null)
                Text(s.t(r.status == 'pending' ? 'pending' : 'aiOff'))
              else ...[
                Row(children: [
                  Text(ai.decision.toUpperCase(), style: TextStyle(fontWeight: FontWeight.w800, color: aiColor)),
                  const SizedBox(width: 10),
                  Expanded(child: LinearProgressIndicator(value: ai.confidence, borderRadius: BorderRadius.circular(9), minHeight: 8)),
                  const SizedBox(width: 10),
                  Text('${(ai.confidence * 100).round()}%'),
                ]),
                const SizedBox(height: 6),
                for (final reason in ai.reasons) Text('• $reason'),
                if (ai.verifierAgree != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      '${s.t('aiVerifier')}: ${ai.verifierAgree! ? s.t('agrees') : s.t('disagrees')} (${(ai.verifierConfidence * 100).round()}%)'
                      '${ai.verifierConcerns.isEmpty ? '' : ' — ${ai.verifierConcerns.join('; ')}'}',
                      style: TextStyle(fontWeight: FontWeight.w700, color: ai.verifierAgree! ? Brand.ok : Brand.danger),
                    ),
                  ),
                if (ai.suspicious.isNotEmpty)
                  Wrap(spacing: 6, children: [
                    for (final x in ai.suspicious) Chip(label: Text(x), backgroundColor: Brand.danger.withValues(alpha: 0.12))
                  ]),
              ],
            ],
          ),
        ),
        if (r.flags.isNotEmpty) ...[
          const SizedBox(height: 8),
          Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [for (final f in r.flags) Chip(label: Text(f), backgroundColor: Brand.warn.withValues(alpha: 0.15))]),
        ],
        const SizedBox(height: 8),
        Row(
          children: [
            Text('${s.t('reporter')}: ${s.t('trust')} ${(r.reporterTrust * 100).round()}%'),
            const Spacer(),
            if (r.deviceId != null)
              TextButton(
                onPressed: () async {
                  await services.api.modBan(widget.token, r.deviceId!, !r.reporterBanned);
                  if (context.mounted) toast(context, r.reporterBanned ? s.t('unban') : s.t('ban'));
                },
                child: Text(r.reporterBanned ? s.t('unban') : s.t('ban')),
              ),
          ],
        ),
        if (r.description.isNotEmpty) Text('“${r.description}”', style: const TextStyle(fontStyle: FontStyle.italic)),
        const SizedBox(height: 10),
        DropdownButtonFormField<String>(
          initialValue: _type,
          decoration: InputDecoration(labelText: s.t('type')),
          items: [
            for (final e in (services.config.value?.reportTypes ?? const <String, ReportTypeMeta>{}).entries)
              DropdownMenuItem(value: e.key, child: Text(e.value.localized(s.lang))),
          ],
          onChanged: (v) => setState(() => _type = v ?? _type),
        ),
        const SizedBox(height: 8),
        TextField(controller: _title, decoration: InputDecoration(labelText: s.t('title'))),
        const SizedBox(height: 8),
        SegmentedButton<String>(
          showSelectedIcon: false,
          segments: [
            for (final v in ['low', 'medium', 'high']) ButtonSegment(value: v, label: Text(s.t(v)))
          ],
          selected: {_severity},
          onSelectionChanged: (v) => setState(() => _severity = v.first),
        ),
        const SizedBox(height: 8),
        TextField(controller: _note, decoration: InputDecoration(labelText: s.t('note'))),
        const SizedBox(height: 14),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            FilledButton.icon(
              style: FilledButton.styleFrom(backgroundColor: Brand.ok, foregroundColor: Colors.white),
              onPressed: _busy ? null : () => _decide('approve'),
              icon: const Icon(Icons.check_rounded),
              label: Text(s.t('approve')),
            ),
            FilledButton.icon(
              style: FilledButton.styleFrom(backgroundColor: Brand.danger, foregroundColor: Colors.white),
              onPressed: _busy ? null : () => _decide('reject'),
              icon: const Icon(Icons.close_rounded),
              label: Text(s.t('reject')),
            ),
            OutlinedButton.icon(
              onPressed: _busy
                  ? null
                  : () async {
                      await services.api.modReanalyze(widget.token, r.id);
                      widget.onDone();
                    },
              icon: const Icon(Icons.refresh_rounded),
              label: Text(s.t('reanalyze')),
            ),
          ],
        ),
      ],
    );
  }
}

class _LiveOps extends StatefulWidget {
  const _LiveOps({required this.rt, required this.token});
  final Realtime rt;
  final String token;
  @override
  State<_LiveOps> createState() => _LiveOpsState();
}

class _LiveOpsState extends State<_LiveOps> {
  final _map = MapController();
  List<HeatCell> _cells = [];
  List<Report> _active = [];
  final _subs = <StreamSubscription<dynamic>>[];
  bool _ready = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_ready) return;
    _ready = true;
    _subs.add(widget.rt.trafficAll.listen((c) => setState(() => _cells = c)));
    _reload();
    _subs.add(Stream<void>.periodic(const Duration(seconds: 30)).listen((_) => _reload()));
  }

  Future<void> _reload() async {
    try {
      final r = await ServicesScope.of(context).api.modReports(widget.token, 'active');
      if (mounted) setState(() => _active = r);
    } catch (_) {}
  }

  @override
  void dispose() {
    for (final s in _subs) {
      s.cancel();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(24),
        child: TrtMap(
          controller: _map,
          center: ServicesScope.of(context).config.value?.center ?? const LatLng(10.7769, 106.7009),
          heat: _cells,
          reports: _active,
        ),
      );
}

class _FeedbackInbox extends StatefulWidget {
  const _FeedbackInbox({required this.token});
  final String token;
  @override
  State<_FeedbackInbox> createState() => _FeedbackInboxState();
}

class _FeedbackInboxState extends State<_FeedbackInbox> {
  List<FeedbackItem>? _items;
  final Map<String, TextEditingController> _replies = {};

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_items == null) _load();
  }

  Future<void> _load() async {
    try {
      final f = await ServicesScope.of(context).api.modFeedback(widget.token);
      if (mounted) setState(() => _items = f);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    final s = services.settings.s;
    final items = _items;
    if (items == null) return const Center(child: CircularProgressIndicator());
    if (items.isEmpty) return Center(child: Text(s.t('emptyQueue')));
    return ListView.separated(
      itemCount: items.length,
      separatorBuilder: (_, __) => const SizedBox(height: 8),
      itemBuilder: (_, i) {
        final f = items[i];
        final ctrl = _replies.putIfAbsent(f.id, TextEditingController.new);
        Future<void> update(String status) async {
          await services.api.modUpdateFeedback(widget.token, f.id, status, ctrl.text);
          await _load();
        }

        return Glass(
          radius: 22,
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                Chip(label: Text(f.kind)),
                const SizedBox(width: 6),
                StatusChip(
                    status: f.status == 'resolved'
                        ? 'active'
                        : f.status == 'dismissed'
                            ? 'expired'
                            : 'needs_review',
                    label: f.status),
                const Spacer(),
                Text(fmtAgo(f.createdAt, s.lang), style: TextStyle(color: Theme.of(context).hintColor)),
              ]),
              Text(f.message),
              if (f.contact != null) Text('✉ ${f.contact}', style: TextStyle(color: Theme.of(context).hintColor)),
              if (f.response != null) Text('↳ ${f.response}', style: const TextStyle(color: Brand.blue)),
              const SizedBox(height: 8),
              TextField(controller: ctrl, decoration: InputDecoration(hintText: s.t('reply'), isDense: true)),
              const SizedBox(height: 8),
              Wrap(spacing: 8, children: [
                FilledButton(onPressed: () => update('resolved'), child: Text(s.t('resolve'))),
                OutlinedButton(onPressed: () => update('dismissed'), child: Text(s.t('dismiss'))),
              ]),
            ],
          ),
        );
      },
    );
  }
}

class _Publish extends StatefulWidget {
  const _Publish({required this.token});
  final String token;
  @override
  State<_Publish> createState() => _PublishState();
}

class _PublishState extends State<_Publish> {
  final _map = MapController();
  final List<LatLng> _line = [];
  int _k = 0;

  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    final s = services.settings.s;
    final wide = MediaQuery.of(context).size.width >= 900;
    final mapView = ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: TrtMap(
        controller: _map,
        center: services.config.value?.center ?? const LatLng(10.7769, 106.7009),
        draftLine: _line,
        onTap: (p) => setState(() => _line.add(p)),
      ),
    );
    final form = Glass(
      radius: 24,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(children: [
              Expanded(child: Text(s.t('drawMap'))),
              IconButton(onPressed: _line.isEmpty ? null : () => setState(_line.clear), icon: const Icon(Icons.delete_outline_rounded)),
            ]),
            ReportForm(
              key: ValueKey(_k),
              location: _line.isEmpty ? null : _line[_line.length ~/ 2],
              line: List.of(_line),
              modToken: widget.token,
              initialType: 'metro_works',
              types: const [...kQuickTypes, 'map_edit'],
              onDone: (_) => setState(() {
                _line.clear();
                _k++;
              }),
            ),
          ],
        ),
      ),
    );
    return wide
        ? Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [Expanded(child: mapView), const SizedBox(width: 10), SizedBox(width: 420, child: form)])
        : Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [SizedBox(height: 260, child: mapView), const SizedBox(height: 10), Expanded(child: form)]);
  }
}

class _AiQuality extends StatefulWidget {
  const _AiQuality({required this.token});
  final String token;
  @override
  State<_AiQuality> createState() => _AiQualityState();
}

class _AiQualityState extends State<_AiQuality> {
  Map<String, dynamic>? _data;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_data == null) {
      ServicesScope.of(context).api.modAiQuality(widget.token).then((d) => mounted ? setState(() => _data = d) : null).catchError((_) => null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    final s = services.settings.s;
    final data = _data;
    if (data == null) return const Center(child: CircularProgressIndicator());
    final types = (data['types'] as List).cast<Map<String, dynamic>>();
    String pct(dynamic v) => v == null ? '—' : '${((v as num) * 100).round()}%';
    return ListView(
      children: [
        Padding(padding: const EdgeInsets.all(8), child: Text(s.t('aiQualityIntro'))),
        for (final q in types)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Glass(
              radius: 20,
              padding: const EdgeInsets.all(14),
              child: Row(
                children: [
                  Icon(Brand.typeIcon(q['type'] as String), color: Brand.typeColor(q['type'] as String)),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(services.config.value?.reportTypes[q['type']]?.localized(s.lang) ?? q['type'] as String,
                            style: const TextStyle(fontWeight: FontWeight.w700)),
                        Text('${s.t('samples')}: ${q['samples']} · ${s.t('approvePrecision')}: ${pct(q['approvePrecision'])} · '
                            '${s.t('rejectPrecision')}: ${pct(q['rejectPrecision'])}'),
                      ],
                    ),
                  ),
                  StatusChip(
                    status: q['autoApprove'] == true ? 'active' : 'rejected',
                    label: q['autoApprove'] == true ? '≥ ${pct(q['approveThreshold'])}' : s.t('autoOff'),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}