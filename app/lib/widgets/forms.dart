import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:latlong2/latlong.dart';

import '../core/api.dart';
import '../core/i18n.dart';
import '../core/models.dart';
import '../core/services.dart';
import '../core/settings.dart';
import '../ui/theme.dart';

void toast(BuildContext context, String text, {bool error = false}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text), backgroundColor: error ? Brand.danger : null));
}

const kQuickTypes = ['construction', 'metro_works', 'closure', 'jam', 'accident', 'flood', 'hazard', 'police', 'speed_camera'];

/// Report submission form (used by the live map, editor and moderator "publish").
class ReportForm extends StatefulWidget {
  const ReportForm({
    super.key,
    required this.location,
    this.line = const [],
    this.reporterPos,
    this.types = kQuickTypes,
    this.initialType = 'construction',
    this.asModerator = false,
    this.onDone,
  });

  final LatLng? location;
  final List<LatLng> line;
  final LatLng? reporterPos;
  final List<String> types;
  final String initialType;
  final bool asModerator;
  final void Function(Report?)? onDone;

  @override
  State<ReportForm> createState() => _ReportFormState();
}

class _ReportFormState extends State<ReportForm> {
  late String _type = widget.initialType;
  final _title = TextEditingController();
  final _desc = TextEditingController();
  String _severity = 'medium';
  final List<PhotoUpload> _photos = [];
  bool _busy = false;

  Future<void> _pick(ImageSource src) async {
    try {
      final picker = ImagePicker();
      final files = src == ImageSource.gallery
          // 1600 px / 80 %: a few hundred KB instead of several MB – quick to upload on mobile data and to load for everyone
          ? await picker.pickMultiImage(imageQuality: 80, maxWidth: 1600, maxHeight: 1600)
          : [if (await picker.pickImage(source: src, imageQuality: 80, maxWidth: 1600, maxHeight: 1600) case final XFile f) f];
      for (final f in files) {
        if (_photos.length >= 4) break;
        _photos.add(PhotoUpload(await f.readAsBytes(), f.name));
      }
      setState(() {});
    } catch (_) {
      if (mounted) toast(context, SettingsScope.of(context).s.t('error'), error: true);
    }
  }

  Future<void> _submit() async {
    final services = ServicesScope.of(context);
    final s = services.settings.s;
    final loc = widget.location;
    if (loc == null) return;
    setState(() => _busy = true);
    try {
      final res = await services.api.submitReport({
        'type': _type,
        'lat': loc.latitude,
        'lng': loc.longitude,
        'line': widget.line.length >= 2 ? widget.line.map((p) => [p.latitude, p.longitude]).toList() : null,
        if (_title.text.trim().isNotEmpty) 'title': _title.text.trim(),
        if (_desc.text.trim().isNotEmpty) 'description': _desc.text.trim(),
        'severity': _severity,
        'reporterLat': widget.reporterPos?.latitude,
        'reporterLng': widget.reporterPos?.longitude,
      }, _photos, asModerator: widget.asModerator);
      if (!mounted) return;
      toast(context, res.merged ? s.t('merged') : s.t('sent'));
      widget.onDone?.call(res.report);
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
    final cfg = services.config.value;
    final meta = cfg?.reportTypes[_type];
    final needsPhoto = meta?.needsPhoto ?? false;
    final canSubmit = widget.location != null && (!needsPhoto || _photos.isNotEmpty) && !_busy;
    final cameraOk = !kIsWeb && (defaultTargetPlatform == TargetPlatform.android || defaultTargetPlatform == TargetPlatform.iOS);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _label(s.t('type')),
        LayoutBuilder(builder: (context, c) {
          final cols = c.maxWidth > 520 ? 4 : 3;
          return GridView.count(
            crossAxisCount: cols,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            childAspectRatio: 1.15,
            children: [
              for (final t in widget.types)
                _TypeTile(
                  type: t,
                  label: cfg?.reportTypes[t]?.localized(s.lang) ?? t,
                  selected: t == _type,
                  onTap: () => setState(() => _type = t),
                ),
            ],
          );
        }),
        const SizedBox(height: 14),
        _label(s.t('location')),
        Text(
          widget.location == null
              ? s.t('tapMap')
              : '${widget.location!.latitude.toStringAsFixed(5)}, ${widget.location!.longitude.toStringAsFixed(5)}'
                  '${widget.line.length >= 2 ? ' · ${widget.line.length} pts' : ''}',
          style: TextStyle(
              color: widget.location == null ? Theme.of(context).hintColor : Brand.ok, fontFeatures: const [FontFeature.tabularFigures()]),
        ),
        const SizedBox(height: 14),
        TextField(
            controller: _title,
            maxLength: 120,
            decoration: InputDecoration(labelText: s.t('title'), hintText: meta?.localized(s.lang), counterText: '')),
        const SizedBox(height: 10),
        TextField(
            controller: _desc,
            maxLength: 2000,
            minLines: 2,
            maxLines: 4,
            decoration: InputDecoration(labelText: s.t('description'), hintText: s.t('descHint'), counterText: '')),
        const SizedBox(height: 14),
        _label(s.t('severity')),
        SegmentedButton<String>(
          segments: [
            for (final v in ['low', 'medium', 'high']) ButtonSegment(value: v, label: Text(s.t(v)))
          ],
          selected: {_severity},
          showSelectedIcon: false,
          onSelectionChanged: (v) => setState(() => _severity = v.first),
        ),
        const SizedBox(height: 14),
        _label('${s.t('photos')}${needsPhoto ? ' · ${s.t('photoRequired')}' : ''}'),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (var i = 0; i < _photos.length; i++)
              Stack(
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(14),
                    child: Image.memory(_photos[i].bytes, width: 86, height: 86, fit: BoxFit.cover),
                  ),
                  Positioned(
                    top: 2,
                    right: 2,
                    child: IconButton.filledTonal(
                      visualDensity: VisualDensity.compact,
                      iconSize: 16,
                      onPressed: () => setState(() => _photos.removeAt(i)),
                      icon: const Icon(Icons.close_rounded),
                    ),
                  ),
                ],
              ),
            if (_photos.length < 4) ...[
              if (cameraOk) _AddPhoto(icon: Icons.photo_camera_rounded, label: s.t('camera'), onTap: () => _pick(ImageSource.camera)),
              _AddPhoto(icon: Icons.photo_library_rounded, label: s.t('gallery'), onTap: () => _pick(ImageSource.gallery)),
            ],
          ],
        ),
        if (cfg != null && !cfg.aiReview) ...[
          const SizedBox(height: 10),
          Text(s.t('aiOff'), style: const TextStyle(color: Brand.warn)),
        ],
        const SizedBox(height: 18),
        Row(
          children: [
            Expanded(child: OutlinedButton(onPressed: () => widget.onDone?.call(null), child: Text(s.t('cancel')))),
            const SizedBox(width: 10),
            Expanded(
              flex: 2,
              child: FilledButton(
                onPressed: canSubmit ? _submit : null,
                child:
                    _busy ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : Text(s.t('submit')),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _label(String t) => Padding(
        padding: const EdgeInsets.only(bottom: 6),
        child: Text(t, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
      );
}

class _TypeTile extends StatelessWidget {
  const _TypeTile({required this.type, required this.label, required this.selected, required this.onTap});
  final String type;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = Brand.typeColor(type);
    return InkWell(
      borderRadius: BorderRadius.circular(18),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          color: selected ? c.withValues(alpha: 0.14) : Theme.of(context).colorScheme.surface.withValues(alpha: 0.5),
          border: Border.all(color: selected ? c : Colors.grey.withValues(alpha: 0.25), width: 1.5),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(color: c.withValues(alpha: 0.16), borderRadius: BorderRadius.circular(12)),
              child: Icon(Brand.typeIcon(type), color: c, size: 22),
            ),
            const SizedBox(height: 6),
            Text(label,
                maxLines: 2,
                textAlign: TextAlign.center,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, height: 1.2)),
          ],
        ),
      ),
    );
  }
}

class _AddPhoto extends StatelessWidget {
  const _AddPhoto({required this.icon, required this.label, required this.onTap});
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          width: 86,
          height: 86,
          decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14), border: Border.all(color: Colors.grey.withValues(alpha: 0.4), width: 1.5)),
          child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [Icon(icon), const SizedBox(height: 4), Text(label, style: const TextStyle(fontSize: 11.5))]),
        ),
      );
}

/// Report detail card with community voting.
class ReportCard extends StatefulWidget {
  const ReportCard({super.key, required this.report, this.myPos, this.onClose, this.onUpdated});
  final Report report;
  final LatLng? myPos;
  final VoidCallback? onClose;
  final void Function(Report)? onUpdated;
  @override
  State<ReportCard> createState() => _ReportCardState();
}

class _ReportCardState extends State<ReportCard> {
  bool _busy = false;

  Future<void> _vote(int v) async {
    final services = ServicesScope.of(context);
    setState(() => _busy = true);
    try {
      final r = await services.api.vote(widget.report.id, v, widget.myPos);
      widget.onUpdated?.call(r);
      if (mounted) toast(context, services.settings.s.t('thanks'));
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
    final c = Brand.typeColor(r.type);
    final meta = services.config.value?.reportTypes[r.type];
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(color: c.withValues(alpha: 0.16), borderRadius: BorderRadius.circular(14)),
                child: Icon(Brand.typeIcon(r.type), color: c),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text((meta?.localized(s.lang) ?? r.type).toUpperCase(),
                        style: TextStyle(color: c, fontWeight: FontWeight.w800, fontSize: 11.5, letterSpacing: 0.5)),
                    Text(r.titleFor(s.lang), style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 17)),
                  ],
                ),
              ),
              if (widget.onClose != null) IconButton(onPressed: widget.onClose, icon: const Icon(Icons.close_rounded)),
            ],
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              StatusChip(status: r.status, label: s.t(r.status)),
              Text(fmtAgo(r.createdAt, s.lang), style: TextStyle(color: Theme.of(context).hintColor)),
              Text('▲ ${r.upvotes} · ▼ ${r.downvotes}', style: TextStyle(color: Theme.of(context).hintColor)),
            ],
          ),
          if (r.description.isNotEmpty) ...[const SizedBox(height: 8), Text(r.descriptionFor(s.lang))],
          if (r.photos.isNotEmpty) ...[
            const SizedBox(height: 10),
            SizedBox(
              height: 120,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: r.photos.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (_, i) => ClipRRect(
                  borderRadius: BorderRadius.circular(14),
                  child: Image.network(services.api.photoUrl(r.photos[i]),
                      height: 120,
                      cacheHeight: (120 * MediaQuery.devicePixelRatioOf(context)).round(), // decoded at display size: no jank
                      fit: BoxFit.cover,
                      loadingBuilder: (_, child, p) => p == null ? child : const SizedBox(width: 120, child: Center(child: CircularProgressIndicator(strokeWidth: 2))),
                      errorBuilder: (_, __, ___) => const SizedBox(width: 120, child: Icon(Icons.broken_image_outlined))),
                ),
              ),
            ),
          ],
          if (r.status == 'active' || r.status == 'needs_review' || r.status == 'pending') ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: FilledButton.icon(
                    style: FilledButton.styleFrom(backgroundColor: Brand.ok, foregroundColor: Colors.white),
                    onPressed: _busy ? null : () => _vote(1),
                    icon: const Icon(Icons.check_rounded),
                    label: Text(s.t('stillThere')),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton.icon(
                      onPressed: _busy ? null : () => _vote(-1),
                      icon: const Icon(Icons.thumb_down_alt_outlined),
                      label: Text(s.t('notThere'))),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.status, required this.label});
  final String status;
  final String label;
  @override
  Widget build(BuildContext context) {
    final c = switch (status) {
      'active' => Brand.ok,
      'rejected' => Brand.danger,
      'expired' => Colors.grey,
      _ => Brand.warn,
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      decoration: BoxDecoration(color: c.withValues(alpha: 0.16), borderRadius: BorderRadius.circular(99)),
      child: Text(label, style: TextStyle(color: c, fontWeight: FontWeight.w700, fontSize: 12)),
    );
  }
}

/// Debounced place search with suggestions.
class PlaceSearchField extends StatefulWidget {
  const PlaceSearchField(
      {super.key, required this.hint, this.near, required this.onPick, this.initial = '', this.leading, this.trailing, this.onActive});
  final String hint;
  final LatLng? near;
  final void Function(Place) onPick;
  final String initial;
  final Widget? leading;
  final Widget? trailing;

  /// Called when the field is focused or results appear, so a collapsed panel around it can open.
  final VoidCallback? onActive;
  @override
  State<PlaceSearchField> createState() => _PlaceSearchFieldState();
}

class _PlaceSearchFieldState extends State<PlaceSearchField> {
  late final _ctrl = TextEditingController(text: widget.initial);
  final _focus = FocusNode();
  Timer? _debounce;
  List<Place> _results = [];
  bool _loading = false;
  int _seq = 0; // newest search wins (older answers arriving late are ignored)

  @override
  void initState() {
    super.initState();
    _focus.addListener(() {
      if (_focus.hasFocus) widget.onActive?.call();
    });
  }

  @override
  void didUpdateWidget(PlaceSearchField old) {
    super.didUpdateWidget(old);
    if (old.initial != widget.initial && _ctrl.text != widget.initial) _ctrl.text = widget.initial;
  }

  void _onChanged(String q) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 320), () async {
      if (q.trim().length < 2) {
        setState(() => _results = []);
        return;
      }
      setState(() => _loading = true);
      final api = ServicesScope.of(context).api;
      final seq = ++_seq;
      var full = false;
      // the offline answer shows at once; the full one (with online geocoders) replaces it when it arrives
      api.geocode(q.trim(), widget.near, fast: true).then((r) {
        if (!mounted || full || seq != _seq || r.isEmpty) return;
        setState(() => _results = r);
        widget.onActive?.call();
      }).catchError((_) {});
      try {
        final r = await api.geocode(q.trim(), widget.near);
        full = true;
        if (mounted && seq == _seq) {
          setState(() => _results = r);
          if (r.isNotEmpty) widget.onActive?.call();
        }
      } catch (_) {
        // ignore transient search errors
      } finally {
        if (mounted && seq == _seq) setState(() => _loading = false);
      }
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _ctrl.dispose();
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final quiet = OutlineInputBorder(borderRadius: BorderRadius.circular(Radii.field), borderSide: BorderSide.none);
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        TextField(
          controller: _ctrl,
          focusNode: _focus,
          onChanged: _onChanged,
          onTap: widget.onActive,
          textInputAction: TextInputAction.search,
          decoration: InputDecoration(
            hintText: widget.hint,
            prefixIcon: widget.leading ?? const Icon(Icons.search_rounded),
            suffixIcon: _loading
                ? const Padding(
                    padding: EdgeInsets.all(14), child: SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)))
                : widget.trailing,
            fillColor: cs.surfaceContainer,
            contentPadding: const EdgeInsets.symmetric(vertical: 14),
            border: quiet,
            enabledBorder: quiet,
            focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(Radii.field), borderSide: BorderSide(color: cs.primary, width: 1.5)),
          ),
        ),
        if (_results.isNotEmpty)
          Container(
            margin: const EdgeInsets.only(top: 6),
            constraints: const BoxConstraints(maxHeight: 280),
            // a Material (not a coloured box) so the result rows' ink is visible
            child: Material(
              color: Theme.of(context).colorScheme.surface,
              borderRadius: BorderRadius.circular(18),
              clipBehavior: Clip.antiAlias,
              child: ListView.builder(
              shrinkWrap: true,
              padding: const EdgeInsets.symmetric(vertical: 6),
              itemCount: _results.length,
              itemBuilder: (_, i) => ListTile(
                dense: true,
                title: Text(_results[i].name, style: const TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text(_results[i].address, maxLines: 1, overflow: TextOverflow.ellipsis),
                onTap: () {
                  _ctrl.text = _results[i].name;
                  widget.onPick(_results[i]);
                  setState(() => _results = []);
                  FocusScope.of(context).unfocus();
                },
              ),
            ),
            ),
          ),
      ],
    );
  }
}

/// "Add a missing place" at a long-pressed point; sent to the moderators, then searchable for everyone.
class PlaceSuggestForm extends StatefulWidget {
  const PlaceSuggestForm({super.key, required this.at, this.onDone});
  final LatLng at;
  final VoidCallback? onDone;
  @override
  State<PlaceSuggestForm> createState() => _PlaceSuggestFormState();
}

class _PlaceSuggestFormState extends State<PlaceSuggestForm> {
  final _name = TextEditingController();
  final _address = TextEditingController();
  final _note = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    _address.dispose();
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    final s = services.settings.s;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          s.vi
              ? 'Cửa hàng, chung cư, văn phòng hay số nhà bản đồ chưa có? Gửi lên – người duyệt kiểm tra rồi thêm vào tìm kiếm cho mọi người.'
              : 'A shop, apartment block, office or house number the map is missing? Send it – a moderator checks it and adds it to search for everyone.',
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _name,
          maxLength: 160,
          autofocus: true,
          decoration: InputDecoration(labelText: s.vi ? 'Tên địa điểm' : 'Place name', counterText: ''),
        ),
        const SizedBox(height: 8),
        TextField(controller: _address, maxLength: 200, decoration: InputDecoration(labelText: s.vi ? 'Địa chỉ' : 'Address', counterText: '')),
        const SizedBox(height: 8),
        TextField(
          controller: _note,
          maxLength: 500,
          minLines: 1,
          maxLines: 3,
          decoration: InputDecoration(labelText: s.vi ? 'Ghi chú cho người duyệt (không bắt buộc)' : 'Note for the moderator (optional)', counterText: ''),
        ),
        const SizedBox(height: 6),
        Text('📍 ${widget.at.latitude.toStringAsFixed(5)}, ${widget.at.longitude.toStringAsFixed(5)}'),
        const SizedBox(height: 14),
        FilledButton(
          onPressed: _busy
              ? null
              : () async {
                  if (_name.text.trim().length < 2) return;
                  setState(() => _busy = true);
                  try {
                    await services.api.suggestPlace(_name.text.trim(), _address.text.trim(), _note.text.trim(), widget.at);
                    if (context.mounted) toast(context, s.vi ? 'Đã gửi – người duyệt sẽ kiểm tra sớm' : 'Sent – a moderator will check it soon');
                    widget.onDone?.call();
                  } on ApiException catch (e) {
                    if (context.mounted) toast(context, e.message, error: true);
                  } finally {
                    if (mounted) setState(() => _busy = false);
                  }
                },
          child: Text(s.t('submit')),
        ),
      ],
    );
  }
}

class FeedbackForm extends StatefulWidget {
  const FeedbackForm({super.key, this.at, this.onDone});
  final LatLng? at;
  final VoidCallback? onDone;
  @override
  State<FeedbackForm> createState() => _FeedbackFormState();
}

class _FeedbackFormState extends State<FeedbackForm> {
  String _kind = 'complaint';
  final _msg = TextEditingController();
  final _contact = TextEditingController();
  bool _busy = false;

  static const kinds = {
    'bug': ('Lỗi ứng dụng', 'App bug'),
    'feature': ('Đề xuất tính năng', 'Feature request'),
    'complaint': ('Phản ánh', 'Complaint'),
    'map_issue': ('Bản đồ sai', 'Map issue'),
    'other': ('Khác', 'Other'),
  };

  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    final s = services.settings.s;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final e in kinds.entries)
              ChoiceChip(
                  label: Text(s.vi ? e.value.$1 : e.value.$2), selected: _kind == e.key, onSelected: (_) => setState(() => _kind = e.key)),
          ],
        ),
        const SizedBox(height: 12),
        TextField(controller: _msg, minLines: 4, maxLines: 8, maxLength: 4000, decoration: InputDecoration(labelText: s.t('message'))),
        const SizedBox(height: 8),
        TextField(controller: _contact, maxLength: 200, decoration: InputDecoration(labelText: s.t('contact'), counterText: '')),
        const SizedBox(height: 14),
        FilledButton(
          onPressed: _busy
              ? null
              : () async {
                  if (_msg.text.trim().length < 5) return;
                  setState(() => _busy = true);
                  try {
                    await services.api
                        .feedback(_kind, _msg.text.trim(), _contact.text.trim().isEmpty ? null : _contact.text.trim(), widget.at);
                    if (context.mounted) toast(context, s.t('feedbackSent'));
                    widget.onDone?.call();
                  } on ApiException catch (e) {
                    if (context.mounted) toast(context, e.message, error: true);
                  } finally {
                    if (mounted) setState(() => _busy = false);
                  }
                },
          child: Text(s.t('submit')),
        ),
      ],
    );
  }
}
