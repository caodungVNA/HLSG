import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/services.dart';
import '../ui/glass.dart';
import '../ui/theme.dart';

/// One contributor on the leaderboard (the server never sends e-mail addresses).
class Contributor {
  Contributor.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        name = j['name'] as String? ?? '',
        picture = j['picture'] as String?,
        points = (j['points'] as num?)?.toInt() ?? 0,
        rank = (j['rank'] as num?)?.toInt(),
        reports = ((j['stats'] as Map?)?['reports'] as num?)?.toInt() ?? 0,
        confirms = ((j['stats'] as Map?)?['confirms'] as num?)?.toInt() ?? 0,
        places = ((j['stats'] as Map?)?['places'] as num?)?.toInt() ?? 0;
  final String id;
  final String name;
  final String? picture;
  final int points;
  final int? rank;
  final int reports;
  final int confirms;
  final int places;
}

/// "Xếp hạng" tab: the contribution leaderboard. Signing in happens on the website (Sign in with Google) with a
/// one-time code from this device, so the app's reports and confirmations count for the same account.
class LeaderboardScreen extends StatefulWidget {
  const LeaderboardScreen({super.key});
  @override
  State<LeaderboardScreen> createState() => _LeaderboardScreenState();
}

class _LeaderboardScreenState extends State<LeaderboardScreen> {
  List<Contributor>? _top;
  String? _error;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_top == null && _error == null) _load();
  }

  Future<void> _load() async {
    try {
      final j = await ServicesScope.of(context).api.get('/api/leaderboard?limit=50') as Map<String, dynamic>;
      if (!mounted) return;
      setState(() {
        _top = ((j['top'] as List?) ?? const []).map((e) => Contributor.fromJson(Map<String, dynamic>.from(e as Map))).toList();
        _error = null;
      });
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  Future<void> _openWeb({required bool signIn}) async {
    final api = ServicesScope.of(context).api;
    var url = '${api.base}/xep-hang/toi';
    if (signIn) {
      try {
        final j = await api.post('/api/account/link-code', const {}) as Map<String, dynamic>;
        url += '?code=${Uri.encodeQueryComponent(j['code'] as String)}';
      } catch (_) {/* still open the page: signing in works, the app is just not linked */}
    }
    await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    final s = ServicesScope.of(context).settings.s;
    final vi = s.vi;
    final pad = MediaQuery.of(context).padding;
    final top = _top;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: EdgeInsets.fromLTRB(12, pad.top + 12, 12, pad.bottom + 110),
        children: [
          Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 680),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(8, 8, 8, 6),
                    child: Text(vi ? 'Bảng xếp hạng' : 'Leaderboard',
                        style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w800, letterSpacing: -0.5)),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(8, 0, 8, 12),
                    child: Text(vi
                        ? 'Báo cáo được duyệt +10 · Xác nhận "vẫn còn" +2 · Địa điểm được duyệt +15'
                        : 'Approved report +10 · "Still there" +2 · Approved place +15'),
                  ),
                  Glass(
                    radius: 18,
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                        Text(vi
                            ? 'Đăng nhập Google trên web để có tên trên bảng. Báo cáo gửi từ máy này cũng được tính. Email không bao giờ hiện công khai.'
                            : 'Sign in with Google on the website to get your name on the board. Reports from this phone count too. Your e-mail is never shown.'),
                        const SizedBox(height: 10),
                        Wrap(spacing: 8, runSpacing: 8, children: [
                          FilledButton.icon(
                            icon: const Icon(Icons.login_rounded),
                            label: Text(vi ? 'Đăng nhập / hồ sơ của tôi' : 'Sign in / my profile'),
                            onPressed: () => _openWeb(signIn: true),
                          ),
                        ]),
                      ]),
                    ),
                  ),
                  const SizedBox(height: 12),
                  if (_error != null)
                    Padding(padding: const EdgeInsets.all(12), child: Text(_error!, style: const TextStyle(color: Brand.danger)))
                  else if (top == null)
                    const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()))
                  else if (top.isEmpty)
                    Padding(
                      padding: const EdgeInsets.all(16),
                      child: Text(vi ? 'Chưa có ai trên bảng. Gửi báo cáo đầu tiên để mở màn!' : 'Nobody here yet. Send the first report!'),
                    )
                  else
                    for (final c in top) _row(context, c, vi),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _row(BuildContext context, Contributor c, bool vi) {
    final medal = switch (c.rank) { 1 => const Color(0xFFC98400), 2 => const Color(0xFF7C8796), 3 => const Color(0xFFB4693A), _ => null };
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Glass(
        radius: 16,
        child: ListTile(
          leading: Row(mainAxisSize: MainAxisSize.min, children: [
            SizedBox(
              width: 28,
              child: Text('${c.rank ?? ''}',
                  textAlign: TextAlign.center, style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17, color: medal ?? Theme.of(context).hintColor)),
            ),
            const SizedBox(width: 8),
            CircleAvatar(
              radius: 20,
              backgroundColor: Brand.amber,
              foregroundImage: c.picture != null ? NetworkImage(c.picture!) : null,
              child: Text(c.name.isEmpty ? '?' : c.name.characters.first.toUpperCase(),
                  style: const TextStyle(color: Brand.amberInk, fontWeight: FontWeight.w800)),
            ),
          ]),
          title: Text(c.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
          subtitle: Text(vi
              ? '${c.reports} báo cáo · ${c.confirms} xác nhận · ${c.places} địa điểm'
              : '${c.reports} reports · ${c.confirms} confirmations · ${c.places} places'),
          trailing: Text('${c.points}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
          onTap: () => launchUrl(Uri.parse('${ServicesScope.of(context).api.base}/u/${c.id}'), mode: LaunchMode.externalApplication),
        ),
      ),
    );
  }
}
