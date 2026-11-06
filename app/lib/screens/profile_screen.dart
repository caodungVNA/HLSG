import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../core/google_auth.dart';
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

/// "Hồ sơ" tab: my profile (once this phone is linked to a Google account) and the contribution leaderboard.
/// Signing in happens inside the app: Google's account sheet returns an ID token and the server links this device to
/// that account. Phones that cannot do that (no Google Play services) sign in on the website with a one-time code from
/// this device; when the app comes back to the front it asks the server which account the device now belongs to.
class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});
  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> with WidgetsBindingObserver {
  List<Contributor>? _top;
  Contributor? _me;
  bool _busy = false;
  bool _started = false;
  // the profile comes from Google's answer; the server's (points, rank) is on its way
  bool _syncing = false;
  String? _signInNote;
  String? _error;
  // the newest load (or sign-in / sign-out) wins: a load answered after it must not bring back the old state
  int _loads = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  // back from the browser after signing in: show the profile straight away
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // (not while signing in here: Google's sheet closing also resumes the app)
    if (state == AppLifecycleState.resumed && mounted && !_busy) _load();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    // the last answer straight away, then the fresh one
    final st = ServicesScope.of(context).settings;
    try {
      final j = jsonDecode(st.profileCache ?? '') as Map<String, dynamic>;
      if (j['device'] == st.deviceId) _assign(j['top'], j['me']);
    } catch (_) {/* no usable copy */}
    _load();
  }

  void _assign(Object? top, Object? me) {
    _top = ((top as List?) ?? const []).map((e) => Contributor.fromJson(Map<String, dynamic>.from(e as Map))).toList();
    _me = me is Map ? Contributor.fromJson(Map<String, dynamic>.from(me)) : null;
  }

  void _warmUpSignIn() {
    final clientId = ServicesScope.of(context).config.value?.googleClientId;
    if (clientId != null) GoogleAuth.warmUp(clientId);
  }

  Future<void> _load() async {
    final services = ServicesScope.of(context);
    final api = services.api;
    final n = ++_loads;
    try {
      final res = await Future.wait([api.get('/api/leaderboard?limit=50'), api.get('/api/account/device')]);
      if (!mounted || n != _loads) return;
      final board = res[0] as Map<String, dynamic>;
      final me = (res[1] as Map<String, dynamic>)['account'];
      setState(() {
        _assign(board['top'], me);
        _error = null;
        if (me is Map) _signInNote = null;
      });
      services.settings.profileCache = jsonEncode({'device': services.settings.deviceId, 'top': board['top'], 'me': me});
      if (me is! Map) _warmUpSignIn();
    } catch (e) {
      if (mounted && n == _loads) setState(() => _error = '$e');
    }
  }

  void _snack(String text) {
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _signIn() async {
    if (await _signInHere()) return;
    await _signInOnWebsite();
  }

  Future<void> _signInOnWebsite() async {
    if (!mounted) return;
    final api = ServicesScope.of(context).api;
    setState(() => _busy = true);
    var url = '${api.base}/xep-hang/toi';
    try {
      final j = await api.post('/api/account/link-code', const {}) as Map<String, dynamic>;
      url += '?from=app&code=${Uri.encodeQueryComponent(j['code'] as String)}';
    } catch (_) {/* still open the page: signing in works, the app is just not linked */}
    // a Custom Tab over the app (Google does not allow its sign-in in an embedded web view); the page's "Back to the
    // app" button (hlsg://linked) returns here, and the profile refreshes when the app resumes
    try {
      await launchUrl(Uri.parse(url), mode: LaunchMode.inAppBrowserView);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// The claims in Google's ID token, to show the person straight away (the server checks the token itself).
  static Map<String, dynamic>? _claims(String idToken) {
    try {
      final body = utf8.decode(base64Url.decode(base64Url.normalize(idToken.split('.')[1])));
      return Map<String, dynamic>.from(jsonDecode(body) as Map);
    } catch (_) {
      return null;
    }
  }

  /// Google's account sheet over the app. False when this phone cannot sign in here, so the website is used instead.
  Future<bool> _signInHere() async {
    final services = ServicesScope.of(context);
    final clientId = services.config.value?.googleClientId;
    if (!GoogleAuth.available || clientId == null) return false;
    final vi = services.settings.s.vi;
    setState(() {
      _busy = true;
      _signInNote = null;
    });
    try {
      final token = await GoogleAuth.idToken(clientId);
      if (token == null) return true; // the sheet was closed
      // signed in as far as the person can tell: the profile shows now, the server's numbers follow
      final c = _claims(token);
      if (c != null && mounted) {
        final given = (c['given_name'] ?? c['name'] ?? '') as String;
        final family = (c['family_name'] ?? '') as String;
        setState(() {
          _me = Contributor.fromJson({'id': '', 'name': family.isEmpty ? given : '$given ${family.characters.first}.', 'picture': c['picture']});
          _syncing = true;
        });
      }
      final j = await services.api.post('/api/account/google', {'credential': token}) as Map<String, dynamic>;
      final me = j['account'];
      if (mounted && me is Map) {
        setState(() {
          _me = Contributor.fromJson(Map<String, dynamic>.from(me));
          _syncing = false;
        });
        unawaited(_load()); // the rank and the leaderboard with this account in it
      }
      return true;
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _me = null;
          _signInNote = e.code == 'BAD_TOKEN'
              ? (vi ? 'Google chưa xác nhận được tài khoản, thử lại nhé.' : 'Google could not confirm the account, please try again.')
              : e.message;
        });
      }
      return true;
    } catch (e) {
      final why = e is PlatformException ? e.message : null;
      debugPrint('[sign-in] in-app sign-in unavailable: $e');
      // stays on the card: the sign-in page opens over the app right away, so a passing message would never be read
      if (mounted) {
        setState(() {
          _me = null;
          _signInNote = vi
              ? 'Chưa đăng nhập ngay trong ứng dụng được${why == null ? '' : ' ($why)'}. Hãy đăng nhập trên trang web.'
              : 'In-app sign-in did not work${why == null ? '' : ' ($why)'}. Please sign in on the website.';
        });
      }
      return false;
    } finally {
      if (mounted) {
        setState(() {
          _busy = false;
          _syncing = false;
        });
      }
    }
  }

  Future<void> _signOut() async {
    final api = ServicesScope.of(context).api;
    setState(() => _busy = true);
    try {
      await api.post('/api/account/device/unlink', const {});
      unawaited(GoogleAuth.signOut());
      _loads++;
      if (mounted) {
        setState(() => _me = null);
        ServicesScope.of(context).settings.profileCache = null;
        _warmUpSignIn();
      }
    } catch (e) {
      _snack('$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// The account can be created in the app, so it can be deleted here too (not only on the website).
  Future<void> _deleteAccount() async {
    final services = ServicesScope.of(context);
    final vi = services.settings.s.vi;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(vi ? 'Xoá tài khoản?' : 'Delete the account?'),
        content: Text(vi
            ? 'Tên, ảnh và điểm bị xoá ngay, trên mọi máy đã đăng nhập; các báo cáo bạn đã gửi vẫn ở trên bản đồ nhưng không còn gắn tên.'
            : 'Name, picture and points are removed at once, on every device signed in; your reports stay on the map without your name.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(vi ? 'Huỷ' : 'Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: Theme.of(ctx).colorScheme.error),
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(vi ? 'Xoá' : 'Delete'),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    setState(() => _busy = true);
    try {
      await services.api.post('/api/account/device/delete-account', const {});
      unawaited(GoogleAuth.signOut());
      services.settings.profileCache = null;
      if (mounted) setState(() => _me = null);
      _snack(vi ? 'Đã xoá tài khoản.' : 'Account deleted.');
      if (mounted) unawaited(_load()); // the leaderboard without it
    } catch (e) {
      _snack('$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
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
                    padding: const EdgeInsets.fromLTRB(8, 8, 8, 12),
                    child: Text(vi ? 'Hồ sơ của tôi' : 'My profile',
                        style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w700, letterSpacing: -0.8)),
                  ),
                  if (_me != null)
                    _profileCard(context, _me!, vi)
                  else
                    _signInCard(vi),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(8, 28, 8, 4),
                    child: Text(vi ? 'Bảng xếp hạng' : 'Leaderboard',
                        style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700, letterSpacing: -0.5)),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(8, 0, 8, 12),
                    child: Text(
                        vi
                            ? 'Báo cáo được duyệt +10 · Xác nhận "vẫn còn" +2 · Địa điểm được duyệt +15'
                            : 'Approved report +10 · "Still there" +2 · Approved place +15',
                        style: TextStyle(color: Theme.of(context).hintColor)),
                  ),
                  if (_error != null)
                    Padding(padding: const EdgeInsets.all(12), child: Text(_error!, style: const TextStyle(color: Brand.danger)))
                  else if (top == null)
                    const SizedBox.shrink()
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

  Widget _avatar(Contributor c, double r) => CircleAvatar(
        radius: r,
        backgroundColor: Brand.accent.withValues(alpha: 0.16),
        foregroundImage: c.picture != null ? NetworkImage(c.picture!) : null,
        child: Text(c.name.isEmpty ? '?' : c.name.characters.first.toUpperCase(),
            style: TextStyle(color: Brand.accent, fontWeight: FontWeight.w700, fontSize: r * 0.8)),
      );

  Widget _signInCard(bool vi) => Glass(
        radius: 18,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(vi ? 'Đăng nhập bằng Google' : 'Sign in with Google',
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
            const SizedBox(height: 6),
            Text(vi
                ? 'Có tên và điểm trên bảng xếp hạng; báo cáo đã gửi từ máy này cũng được tính. Email không bao giờ hiện công khai.'
                : 'Get your name and points on the leaderboard; reports already sent from this phone count too. Your e-mail is never shown.'),
            const SizedBox(height: 14),
            FilledButton.icon(
              icon: _busy
                  ? const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2.2, color: Colors.white))
                  : const Icon(Icons.login_rounded),
              label: Text(vi ? 'Đăng nhập Google' : 'Sign in with Google'),
              onPressed: _busy ? null : _signIn,
            ),
            // always there, even while Google's sheet is pending: nobody is stuck if that sheet fails or never answers
            if (GoogleAuth.available)
              TextButton(
                onPressed: _signInOnWebsite,
                child: Text(vi ? 'Đăng nhập trên trang web' : 'Sign in on the website'),
              ),
            if (_signInNote != null) Text(_signInNote!, style: Theme.of(context).textTheme.bodySmall),
          ]),
        ),
      );

  Widget _profileCard(BuildContext context, Contributor me, bool vi) {
    final hint = Theme.of(context).hintColor;
    String number(int n) => _syncing ? '–' : '$n';
    Widget stat(int n, String label) => Expanded(
          child: Column(children: [
            Text(number(n), style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700, fontFeatures: [FontFeature.tabularFigures()])),
            Text(label, style: TextStyle(color: hint, fontSize: 12.5)),
          ]),
        );
    return Glass(
      radius: 18,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            _avatar(me, 30),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(me.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
                Text(_syncing ? (vi ? 'Đang cập nhật…' : 'Updating…') : me.rank != null ? (vi ? 'Hạng #${me.rank}' : 'Rank #${me.rank}') : (vi ? 'Chưa có hạng' : 'Not ranked yet'),
                    style: TextStyle(color: hint)),
              ]),
            ),
            Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
              Text(number(me.points), style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w700, color: Brand.accent)),
              Text(vi ? 'điểm' : 'points', style: TextStyle(color: hint, fontSize: 12.5)),
            ]),
          ]),
          const SizedBox(height: 16),
          Row(children: [
            stat(me.reports, vi ? 'báo cáo' : 'reports'),
            stat(me.confirms, vi ? 'xác nhận' : 'confirmations'),
            stat(me.places, vi ? 'địa điểm' : 'places'),
          ]),
          const SizedBox(height: 14),
          Wrap(spacing: 8, runSpacing: 8, children: [
            OutlinedButton.icon(
              icon: const Icon(Icons.open_in_new_rounded, size: 18),
              label: Text(vi ? 'Sửa hồ sơ trên web' : 'Edit on the web'),
              onPressed: () => launchUrl(Uri.parse('${ServicesScope.of(context).api.base}/xep-hang/toi'), mode: LaunchMode.inAppBrowserView),
            ),
            TextButton(
              onPressed: _busy ? null : _signOut,
              child: Text(vi ? 'Đăng xuất khỏi máy này' : 'Sign out on this phone'),
            ),
            TextButton(
              style: TextButton.styleFrom(foregroundColor: Theme.of(context).colorScheme.error),
              onPressed: _busy ? null : _deleteAccount,
              child: Text(vi ? 'Xoá tài khoản' : 'Delete account'),
            ),
          ]),
        ]),
      ),
    );
  }

  Widget _row(BuildContext context, Contributor c, bool vi) {
    final medal = switch (c.rank) { 1 => const Color(0xFFC98400), 2 => const Color(0xFF7C8796), 3 => const Color(0xFFB4693A), _ => null };
    final mine = c.id == _me?.id;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Glass(
        radius: 16,
        tint: mine ? Color.alphaBlend(Brand.accent.withValues(alpha: 0.1), Theme.of(context).colorScheme.surface) : null,
        child: ListTile(
          leading: Row(mainAxisSize: MainAxisSize.min, children: [
            SizedBox(
              width: 28,
              child: Text('${c.rank ?? ''}',
                  textAlign: TextAlign.center, style: TextStyle(fontWeight: FontWeight.w700, fontSize: 17, color: medal ?? Theme.of(context).hintColor)),
            ),
            const SizedBox(width: 8),
            _avatar(c, 20),
          ]),
          title: Text(mine ? '${c.name} (${vi ? 'bạn' : 'you'})' : c.name,
              maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
          subtitle: Text(vi
              ? '${c.reports} báo cáo · ${c.confirms} xác nhận · ${c.places} địa điểm'
              : '${c.reports} reports · ${c.confirms} confirmations · ${c.places} places'),
          trailing: Text('${c.points}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 18)),
          onTap: () => launchUrl(Uri.parse('${ServicesScope.of(context).api.base}/u/${c.id}'), mode: LaunchMode.inAppBrowserView),
        ),
      ),
    );
  }
}
