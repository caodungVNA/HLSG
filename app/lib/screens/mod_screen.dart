import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:qr_flutter/qr_flutter.dart';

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
  Map<String, dynamic>? _user;
  bool _busy = false;
  bool _checked = false;
  String _step = 'password'; // password | totp | enroll | change
  String? _otpauth;
  String? _secret;
  final _user$ = TextEditingController();
  final _pass = TextEditingController();
  final _code = TextEditingController();
  final _newPass = TextEditingController();

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_checked) {
      _checked = true;
      _restore();
    }
  }

  /// On the web the HttpOnly cookie may still be valid; native sessions live in memory only.
  Future<void> _restore() async {
    try {
      final st = await ServicesScope.of(context).api.authState();
      final u = st['user'];
      if (u is Map && mounted) {
        setState(() {
          _user = u.cast<String, dynamic>();
          _step = _user!['mustChangePassword'] == true ? 'change' : 'password';
        });
      }
    } catch (_) {
      // offline / not signed in
    }
  }

  @override
  void dispose() {
    for (final c in [_user$, _pass, _code, _newPass]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _run(Future<void> Function() fn) async {
    setState(() => _busy = true);
    try {
      await fn();
    } on ApiException catch (e) {
      if (mounted) toast(context, e.message, error: true);
      if (e.code == 'AUTH_REQUIRED' && mounted) setState(() => _step = 'password');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _login() => _run(() async {
        final r = await ServicesScope.of(context).api.login(_user$.text.trim(), _pass.text);
        _pass.clear();
        if (r['next'] == 'done') {
          // no two-step verification on this account: signed in
          final u = r['user'] as Map<String, dynamic>;
          setState(() {
            _user = u;
            _step = u['mustChangePassword'] == true ? 'change' : 'password';
          });
          return;
        }
        setState(() {
          _step = r['next'] == 'enroll' ? 'enroll' : 'totp';
          _otpauth = r['otpauth'] as String?;
          _secret = r['secret'] as String?;
        });
      });

  Future<void> _verify() => _run(() async {
        final u = await ServicesScope.of(context).api.twoFactor(_code.text.replaceAll(' ', ''));
        _code.clear();
        setState(() {
          _user = u;
          _secret = null;
          _otpauth = null;
          _step = u['mustChangePassword'] == true ? 'change' : 'password';
        });
      });

  Future<void> _changePassword() => _run(() async {
        final api = ServicesScope.of(context).api;
        await api.changePassword(_pass.text, _newPass.text);
        _pass.clear();
        _newPass.clear();
        final st = await api.authState();
        setState(() {
          _user = (st['user'] as Map?)?.cast<String, dynamic>();
          _step = 'password';
        });
      });

  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    final s = services.settings.s;
    if (_user != null && _step != 'change') {
      return _ModDashboard(
        key: ValueKey(_user!['id']),
        user: _user!,
        onUser: (u) {
          if (!mounted) return;
          if (u == null) services.closeMod();
          setState(() => _user = u);
        },
        onSignOut: () async {
          await services.api.logout().catchError((_) {});
          services.closeMod();
          setState(() => _user = null);
        },
      );
    }
    return _loginView(s);
  }

  Widget _loginView(S s) {
    final pad = MediaQuery.of(context).padding;
    final children = <Widget>[
      const Icon(Icons.shield_rounded, size: 40, color: Brand.amber),
      const SizedBox(height: 10),
      Text(_step == 'change' ? s.t('changePassword') : s.t('modLogin'), style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
      const SizedBox(height: 16),
    ];
    switch (_step) {
      case 'password':
        children.addAll([
          TextField(
              controller: _user$, autofillHints: const [AutofillHints.username], decoration: InputDecoration(labelText: s.t('username'))),
          const SizedBox(height: 10),
          TextField(
            controller: _pass,
            obscureText: true,
            autofillHints: const [AutofillHints.password],
            decoration: InputDecoration(labelText: s.t('password')),
            onSubmitted: (_) => _login(),
          ),
          const SizedBox(height: 14),
          FilledButton(onPressed: _busy ? null : _login, child: _busyOr(Text(s.t('continue')))),
        ]);
      case 'enroll':
      case 'totp':
        if (_step == 'enroll' && _otpauth != null) {
          children.addAll([
            Text(s.t('enrollIntro'), textAlign: TextAlign.center),
            const SizedBox(height: 12),
            Center(
              child: Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)),
                child: QrImageView(data: _otpauth!, size: 200, backgroundColor: Colors.white),
              ),
            ),
            const SizedBox(height: 8),
            SelectableText(
              _secret!.replaceAllMapped(RegExp(r'(.{4})'), (m) => '${m[1]} ').trim(),
              textAlign: TextAlign.center,
              style: const TextStyle(fontFamily: 'monospace', letterSpacing: 1.2),
            ),
            const SizedBox(height: 12),
          ]);
        }
        children.addAll([
          TextField(
            controller: _code,
            keyboardType: TextInputType.number,
            autofillHints: const [AutofillHints.oneTimeCode],
            maxLength: 7,
            autofocus: true,
            decoration: InputDecoration(labelText: s.t('otpCode'), counterText: ''),
            onSubmitted: (_) => _verify(),
          ),
          const SizedBox(height: 14),
          FilledButton(onPressed: _busy ? null : _verify, child: _busyOr(Text(s.t('signIn')))),
        ]);
      case 'change':
        children.addAll([
          Text(s.t('mustChangePassword')),
          const SizedBox(height: 10),
          TextField(controller: _pass, obscureText: true, decoration: InputDecoration(labelText: s.t('currentPassword'))),
          const SizedBox(height: 10),
          TextField(
            controller: _newPass,
            obscureText: true,
            decoration: InputDecoration(labelText: s.t('newPassword'), helperText: s.t('passwordRules'), helperMaxLines: 3),
          ),
          const SizedBox(height: 14),
          FilledButton(onPressed: _busy ? null : _changePassword, child: _busyOr(Text(s.t('changePassword')))),
        ]);
    }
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
        child: SingleChildScrollView(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Glass(
                radius: Radii.card,
                padding: const EdgeInsets.all(24),
                child: AutofillGroup(
                  child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: children),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _busyOr(Widget w) => _busy ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : w;
}

/// Round avatar: the stored photo, or the initials centred in the circle when there is none (or it fails to load).
class TeamAvatar extends StatelessWidget {
  const TeamAvatar({super.key, required this.name, this.seed, this.avatarId, this.size = 32});
  final String name;
  final String? seed;
  final String? avatarId;
  final double size;

  static String initials(String name) {
    final words = name.trim().split(RegExp(r'[\s._-]+')).where((w) => w.isNotEmpty).toList();
    if (words.isEmpty) return '?';
    String first(String w) => String.fromCharCodes(w.runes.take(1));
    return (words.length > 1 ? first(words.first) + first(words.last) : first(words.first)).toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    var h = 0;
    for (final c in (seed ?? name).codeUnits) {
      h = (h * 31 + c) & 0x7fffffff;
    }
    final dark = Theme.of(context).brightness == Brightness.dark;
    final bg = HSLColor.fromAHSL(1, (h % 360).toDouble(), dark ? 0.45 : 0.55, dark ? 0.38 : 0.46).toColor();
    final fallback = Center(
      child: Text(
        initials(name),
        textAlign: TextAlign.center,
        textHeightBehavior: const TextHeightBehavior(applyHeightToFirstAscent: false, applyHeightToLastDescent: false),
        style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: size * 0.4, height: 1),
      ),
    );
    final api = ServicesScope.of(context).api;
    return SizedBox.square(
      dimension: size,
      child: ClipOval(
        child: ColoredBox(
          color: bg,
          child: avatarId == null
              ? fallback
              : Image.network(
                  api.avatarUrl(avatarId!),
                  headers: api.imageHeaders,
                  width: size,
                  height: size,
                  fit: BoxFit.cover,
                  gaplessPlayback: true,
                  errorBuilder: (_, __, ___) => fallback,
                ),
        ),
      ),
    );
  }
}

/// Permissions of the signed-in member, available to every moderator widget below the dashboard.
class _Perms extends InheritedWidget {
  const _Perms({required this.perms, required super.child});
  final Set<String> perms;
  static bool can(BuildContext context, String p) => context.dependOnInheritedWidgetOfExactType<_Perms>()?.perms.contains(p) ?? false;
  @override
  bool updateShouldNotify(_Perms old) => old.perms.length != perms.length || !old.perms.containsAll(perms);
}

class _ModDashboard extends StatefulWidget {
  const _ModDashboard({super.key, required this.user, required this.onUser, required this.onSignOut});
  final Map<String, dynamic> user;
  final void Function(Map<String, dynamic>? user) onUser;
  final VoidCallback onSignOut;
  @override
  State<_ModDashboard> createState() => _ModDashboardState();
}

/// Tabs and the permission each needs (the server enforces the same on every route).
const _tabPerm = {0: 'reports.review', 1: 'live.view', 2: 'feedback.manage', 3: 'reports.publish', 4: 'ai.view'};

class _ModDashboardState extends State<_ModDashboard> {
  int _view = 0;
  Map<String, dynamic> _stats = {};
  List<Report>? _queue;
  Report? _selected;
  late Realtime _rt;
  final _subs = <StreamSubscription<dynamic>>[];
  Timer? _debounce;
  Timer? _refresh;
  bool _ready = false;

  Set<String> get _perms => {for (final p in (widget.user['permissions'] as List? ?? const [])) '$p'};

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_ready) return;
    _ready = true;
    final services = ServicesScope.of(context);
    _rt = services.modRealtime();
    _subs.addAll([
      _rt.stats.listen((s) => setState(() => _stats = s)),
      _rt.queueChanged.listen((_) {
        _debounce?.cancel();
        _debounce = Timer(const Duration(milliseconds: 400), _loadQueue);
      }),
    ]);
    if (_perms.contains('live.view')) {
      services.api.modStats().then((s) => mounted ? setState(() => _stats = s) : null).catchError((_) => null);
    }
    _loadQueue();
    // The owner may change permissions or disable the account at any time: follow it.
    _refresh = Timer.periodic(const Duration(seconds: 60), (_) async {
      try {
        final st = await services.api.authState();
        widget.onUser((st['user'] as Map?)?.cast<String, dynamic>());
      } catch (_) {
        // offline: keep the current view
      }
    });
  }

  @override
  void dispose() {
    for (final s in _subs) {
      s.cancel();
    }
    _debounce?.cancel();
    _refresh?.cancel();
    super.dispose();
  }

  Future<void> _loadQueue() async {
    if (!_perms.contains('reports.review')) return;
    try {
      final q = await ServicesScope.of(context).api.modReports('needs_review,pending');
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
    final perms = _perms;
    final u = widget.user;
    final name = '${u['displayName'] ?? u['username']}';
    final allowed = [
      for (final e in _tabPerm.entries)
        if (perms.contains(e.value)) e.key
    ];
    final view = allowed.contains(_view) ? _view : (allowed.isEmpty ? -1 : allowed.first);
    final segments = <int, (IconData, String)>{
      0: (Icons.inbox_rounded, s.t('queue')),
      1: (Icons.radar_rounded, s.t('liveOps')),
      2: (Icons.forum_rounded, s.t('feedback')),
      3: (Icons.campaign_rounded, s.t('report')),
      4: (Icons.insights_rounded, s.t('aiQuality')),
    };
    // Screen switcher: inside the header on wide screens; on phones its own full-width, scrollable row with labels, so
    // the header (name + actions) never gets squeezed and nothing overlaps.
    final switcher = allowed.length > 1
        ? SegmentedButton<int>(
            showSelectedIcon: false,
            style: wide ? null : const ButtonStyle(visualDensity: VisualDensity.compact, tapTargetSize: MaterialTapTargetSize.padded),
            segments: [
              for (final i in allowed) ButtonSegment(value: i, icon: Icon(segments[i]!.$1, size: 18), tooltip: segments[i]!.$2, label: Text(segments[i]!.$2)),
            ],
            selected: {view},
            onSelectionChanged: (v) => setState(() => _view = v.first),
          )
        : null;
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

    return _Perms(
      perms: perms,
      child: Padding(
        padding: EdgeInsets.fromLTRB(10, pad.top + 10, 10, pad.bottom + 96),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Glass(
              radius: Radii.card,
              padding: const EdgeInsets.fromLTRB(6, 4, 4, 4),
              child: Row(
                children: [
                  Tooltip(
                    message: s.t('avatarOnWeb'),
                    child: TeamAvatar(name: name, seed: '${u['username']}', avatarId: u['avatarId'] as String?, size: 36),
                  ),
                  const SizedBox(width: 10),
                  Flexible(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
                        Text(u['role'] == 'owner' ? s.t('roleOwner') : s.t('roleModerator'),
                            style: TextStyle(fontSize: 11, color: Theme.of(context).hintColor)),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  ValueListenableBuilder<bool>(
                    valueListenable: _rt.connected,
                    builder: (_, ok, __) => Icon(Icons.circle, size: 10, color: ok ? Brand.mint : Brand.warn),
                  ),
                  const Spacer(),
                  if (wide && switcher != null) switcher,
                  if (perms.contains('site.maintenance'))
                    ValueListenableBuilder<MaintenanceInfo?>(
                      valueListenable: ServicesScope.of(context).maintenance,
                      builder: (_, m, __) => IconButton(
                        tooltip: s.t('maintenance'),
                        onPressed: () => showMaintenanceDialog(context),
                        icon: Icon(Icons.construction_rounded, color: m?.on == true ? Brand.amber : null),
                      ),
                    ),
                  IconButton(tooltip: s.t('signOut'), onPressed: widget.onSignOut, icon: const Icon(Icons.logout_rounded)),
                ],
              ),
            ),
            const SizedBox(height: 10),
            if (!wide && switcher != null) ...[
              SingleChildScrollView(scrollDirection: Axis.horizontal, child: switcher),
              const SizedBox(height: 10),
            ],
            if (perms.contains('live.view')) ...[statsRow, const SizedBox(height: 10)],
            Expanded(
              child: switch (view) {
                0 => _queueView(s, wide),
                1 => _LiveOps(rt: _rt),
                2 => const _FeedbackInbox(),
                3 => const _Publish(),
                4 => const _AiQuality(),
                _ =>
                  Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(s.t('noPermissions'), textAlign: TextAlign.center))),
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _queueView(S s, bool wide) {
    final q = _queue;
    if (q == null) return const Center(child: CircularProgressIndicator());
    if (q.isEmpty) return Center(child: Text(s.t('emptyQueue')));
    final list = Glass(
      radius: Radii.card,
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
            title: Text(r.titleFor(s.lang), maxLines: 1, overflow: TextOverflow.ellipsis),
            subtitle: Text(
                '${fmtAgo(r.createdAt, s.lang)} · ${r.ai != null ? 'AI ${s.t('aiDecision_${r.ai!.decision}')} ${(r.ai!.confidence * 100).round()}%' : s.t('pending')}'),
            trailing: StatusChip(status: r.status, label: s.t(r.status)),
            onTap: () {
              if (wide) {
                setState(() => _selected = r);
              } else {
                Navigator.of(context).push(MaterialPageRoute<void>(
                  // A pushed route sits outside the dashboard subtree, so hand the permissions over explicitly.
                  builder: (_) => _Perms(
                    perms: _perms,
                    child: Scaffold(
                      appBar: AppBar(title: Text(r.titleFor(s.lang), maxLines: 1, overflow: TextOverflow.ellipsis)),
                      body: SingleChildScrollView(
                          padding: const EdgeInsets.all(12), child: _ReviewDetail(report: r, onDone: () => Navigator.of(context).pop())),
                    ),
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
            radius: Radii.card,
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(14),
              child: _ReviewDetail(key: ValueKey(sel.id), report: sel, onDone: _loadQueue),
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
        radius: Radii.card,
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
  const _ReviewDetail({super.key, required this.report, required this.onDone});
  final Report report;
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
      await services.api
          .modDecide(widget.report.id, decision, note: _note.text.isEmpty ? null : _note.text, patch: patch.isEmpty ? null : patch);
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
                        cacheHeight: (260 * MediaQuery.devicePixelRatioOf(context)).round(), // decoded at display size
                        fit: BoxFit.cover,
                        loadingBuilder: (_, child, p) => p == null ? child : const SizedBox(width: 200, child: Center(child: CircularProgressIndicator(strokeWidth: 2))),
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
                  Text(s.t('aiDecision_${ai.decision}').toUpperCase(), style: TextStyle(fontWeight: FontWeight.w800, color: aiColor)),
                  const SizedBox(width: 10),
                  Expanded(child: LinearProgressIndicator(value: ai.confidence, borderRadius: BorderRadius.circular(9), minHeight: 8)),
                  const SizedBox(width: 10),
                  Text('${(ai.confidence * 100).round()}%'),
                ]),
                const SizedBox(height: 6),
                for (final reason in ai.reasonsFor(s.lang)) Text('• $reason'),
                if (ai.verifierAgree != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      '${s.t('aiVerifier')}: ${ai.verifierAgree! ? s.t('agrees') : s.t('disagrees')} (${(ai.verifierConfidence * 100).round()}%)'
                      '${ai.verifierConcerns.isEmpty ? '' : ' — ${ai.concernsFor(s.lang).join('; ')}'}',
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
            Expanded(child: Text('${s.t('reporter')}: ${s.t('trust')} ${(r.reporterTrust * 100).round()}%')),
            if (r.deviceId != null && _Perms.can(context, 'devices.manage'))
              TextButton(
                onPressed: () async {
                  try {
                    await services.api.modBan(r.deviceId!, !r.reporterBanned);
                    if (context.mounted) toast(context, r.reporterBanned ? s.t('unban') : s.t('ban'));
                  } on ApiException catch (e) {
                    if (context.mounted) toast(context, e.message, error: true);
                  }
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
                      await services.api.modReanalyze(r.id);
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
  const _LiveOps({required this.rt});
  final Realtime rt;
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
      final r = await ServicesScope.of(context).api.modReports('active');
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
        borderRadius: BorderRadius.circular(Radii.card),
        child: TrtMap(
          controller: _map,
          center: ServicesScope.of(context).config.value?.center ?? const LatLng(10.7769, 106.7009),
          heat: _cells,
          reports: _active,
        ),
      );
}

class _FeedbackInbox extends StatefulWidget {
  const _FeedbackInbox();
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
      final f = await ServicesScope.of(context).api.modFeedback();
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
          await services.api.modUpdateFeedback(f.id, status, ctrl.text);
          await _load();
        }

        return Glass(
          radius: Radii.card,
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
  const _Publish();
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
      borderRadius: BorderRadius.circular(Radii.card),
      child: TrtMap(
        controller: _map,
        center: services.config.value?.center ?? const LatLng(10.7769, 106.7009),
        draftLine: _line,
        onTap: (p) => setState(() => _line.add(p)),
      ),
    );
    final form = Glass(
      radius: Radii.card,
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
              asModerator: true,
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
  const _AiQuality();
  @override
  State<_AiQuality> createState() => _AiQualityState();
}

class _AiQualityState extends State<_AiQuality> {
  Map<String, dynamic>? _data;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_data == null) {
      ServicesScope.of(context).api.modAiQuality().then((d) => mounted ? setState(() => _data = d) : null).catchError((_) => null);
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
              radius: Radii.card,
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

/// Moderator switch for maintenance mode (users see the maintenance screen, the public API pauses).
Future<void> showMaintenanceDialog(BuildContext context) async {
  final services = ServicesScope.of(context);
  final s = services.settings.s;
  Map<String, dynamic> state;
  try {
    state = await services.api.modMaintenance();
  } catch (e) {
    if (context.mounted) toast(context, '$e', error: true);
    return;
  }
  if (!context.mounted) return;
  final msg = TextEditingController(text: state['message'] as String? ?? '');
  var on = state['on'] == true;
  DateTime? until = state['until'] is num ? DateTime.fromMillisecondsSinceEpoch((state['until'] as num).toInt()) : null;
  await showDialog<void>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setLocal) => AlertDialog(
        title: Text(s.t('maintenance')),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(s.t('maintenanceHint'), style: TextStyle(color: Theme.of(ctx).hintColor)),
            const SizedBox(height: 12),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              value: on,
              title: Text(on ? s.t('maintenanceStateOn') : s.t('maintenanceStateOff')),
              onChanged: (v) => setLocal(() => on = v),
            ),
            TextField(
              controller: msg,
              maxLength: 500,
              maxLines: 3,
              decoration: InputDecoration(labelText: s.t('maintenanceMessage'), hintText: s.t('maintenanceDefault')),
            ),
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.schedule_rounded),
              title: Text(s.t('maintenanceEnd')),
              subtitle: Text(until == null ? '—' : '${until!.hour.toString().padLeft(2, '0')}:${until!.minute.toString().padLeft(2, '0')} ${until!.day}/${until!.month}'),
              trailing: until == null ? null : IconButton(icon: const Icon(Icons.clear_rounded), onPressed: () => setLocal(() => until = null)),
              onTap: () async {
                final now = DateTime.now();
                final d = await showDatePicker(context: ctx, firstDate: now, lastDate: now.add(const Duration(days: 30)), initialDate: until ?? now);
                if (d == null || !ctx.mounted) return;
                final t = await showTimePicker(context: ctx, initialTime: TimeOfDay.fromDateTime(until ?? now.add(const Duration(hours: 1))));
                if (t == null) return;
                setLocal(() => until = DateTime(d.year, d.month, d.day, t.hour, t.minute));
              },
            ),
          ]),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: Text(s.t('cancel'))),
          FilledButton(
            onPressed: () async {
              try {
                await services.api.modSetMaintenance(on: on, message: msg.text.trim().isEmpty ? null : msg.text.trim(), until: on ? until : null);
                services.maintenance.value = MaintenanceInfo(on: on, message: msg.text.trim().isEmpty ? null : msg.text.trim(), until: on ? until : null);
                if (ctx.mounted) Navigator.pop(ctx);
              } catch (e) {
                if (ctx.mounted) toast(ctx, '$e', error: true);
              }
            },
            child: Text(s.t('save')),
          ),
        ],
      ),
    ),
  );
  msg.dispose();
}
