import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart';

import '../core/models.dart';
import '../core/services.dart';
import 'forms.dart';

/// The "Đi nhanh" editor for Home and School: type the address (with suggestions), or take the spot the map shows /
/// where you are, give it a name, then save, change or delete it. Kept on this device only.
class QuickPlaceEditor extends StatefulWidget {
  const QuickPlaceEditor({super.key, required this.initialKey, required this.here, this.me});
  final String initialKey; // 'home' | 'school'
  final LatLng here;
  final LatLng? me;

  @override
  State<QuickPlaceEditor> createState() => _QuickPlaceEditorState();
}

class _QuickPlaceEditorState extends State<QuickPlaceEditor> {
  late String _key = widget.initialKey;
  // a draft per place, so switching Nhà / Trường keeps what was picked
  final Map<String, Place?> _drafts = {};
  final _name = TextEditingController();
  bool _busy = false;
  bool _loaded = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_loaded) return;
    _loaded = true;
    final st = ServicesScope.of(context).settings;
    for (final k in const ['home', 'school']) {
      _drafts[k] = st.quickPlace(k);
    }
    _name.text = _drafts[_key]?.name ?? '';
  }

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  void _set(Place? p) => setState(() {
        _drafts[_key] = p;
        _name.text = p?.name ?? '';
      });

  Future<void> _usePoint(LatLng at) async {
    final api = ServicesScope.of(context).api;
    final keep = _name.text.trim();
    _set(Place(keep, '', at));
    setState(() => _busy = true);
    try {
      final r = await api.reverse(at);
      if (mounted && r != null) _set(Place(keep.isNotEmpty ? keep : r.name, r.address, at));
    } catch (_) {
      // offline: the bare point is still fine
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final services = ServicesScope.of(context);
    final st = services.settings;
    final s = st.s;
    final d = _drafts[_key];
    final label = s.t(_key == 'home' ? 'quickHome' : 'quickSchool');
    final hint = Theme.of(context).hintColor;

    void close(String msg) {
      final messenger = ScaffoldMessenger.maybeOf(context);
      Navigator.of(context).pop();
      messenger?.showSnackBar(SnackBar(content: Text(msg.replaceAll('{p}', label))));
    }

    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
      SegmentedButton<String>(
        showSelectedIcon: false,
        segments: [
          ButtonSegment(value: 'home', label: Text(s.t('quickHome')), icon: const Icon(Icons.home_rounded)),
          ButtonSegment(value: 'school', label: Text(s.t('quickSchool')), icon: const Icon(Icons.school_rounded)),
        ],
        selected: {_key},
        onSelectionChanged: (v) => setState(() {
          _key = v.first;
          _name.text = _drafts[_key]?.name ?? '';
        }),
      ),
      const SizedBox(height: 16),
      Text(s.t('quickAddress'), style: const TextStyle(fontWeight: FontWeight.w600)),
      const SizedBox(height: 6),
      PlaceSearchField(
        key: ValueKey('qpe-$_key'),
        hint: s.t('quickAddressPh'),
        near: widget.me ?? widget.here,
        onPick: (p) => _set(p),
      ),
      const SizedBox(height: 8),
      Wrap(spacing: 8, runSpacing: 8, children: [
        ActionChip(
          avatar: const Icon(Icons.map_outlined, size: 18),
          label: Text(s.t('quickUseMap')),
          onPressed: _busy ? null : () => _usePoint(widget.here),
        ),
        if (widget.me != null)
          ActionChip(
            avatar: const Icon(Icons.my_location_rounded, size: 18),
            label: Text(s.t('quickUseMe')),
            onPressed: _busy ? null : () => _usePoint(widget.me!),
          ),
      ]),
      const SizedBox(height: 14),
      if (d == null)
        Text(s.t('quickEmpty'), style: TextStyle(color: hint))
      else ...[
        TextField(
          controller: _name,
          maxLength: 80,
          decoration: InputDecoration(labelText: s.t('quickName'), hintText: label, counterText: ''),
        ),
        const SizedBox(height: 6),
        Row(children: [
          Icon(Icons.place_rounded, size: 16, color: Theme.of(context).colorScheme.primary),
          const SizedBox(width: 4),
          Expanded(
            child: Text(
              d.address.isNotEmpty ? d.address : '${d.point.latitude.toStringAsFixed(5)}, ${d.point.longitude.toStringAsFixed(5)}',
              style: TextStyle(color: hint, fontSize: 13),
            ),
          ),
          if (_busy) const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2)),
        ]),
      ],
      const SizedBox(height: 18),
      Row(children: [
        if (st.quickPlace(_key) != null)
          TextButton(
            style: TextButton.styleFrom(foregroundColor: Theme.of(context).colorScheme.error),
            onPressed: () {
              st.setQuickPlace(_key, null);
              close(s.t('quickForgot'));
            },
            child: Text(s.t('quickDelete')),
          ),
        const Spacer(),
        TextButton(onPressed: () => Navigator.of(context).pop(), child: Text(s.t('cancel'))),
        const SizedBox(width: 8),
        FilledButton(
          onPressed: d == null || _busy
              ? null
              : () {
                  st.setQuickPlace(_key, Place(_name.text.trim(), d.address, d.point));
                  close(s.t('quickSavedMsg'));
                },
          child: Text(s.t('quickSave')),
        ),
      ]),
    ]);
  }
}
