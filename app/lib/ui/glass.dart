import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'theme.dart';

/// Solid card surface used for every floating panel: opaque fill, hairline border, soft shadow.
/// (Kept under its original name so every screen picks up the new design without call-site changes.)
class Glass extends StatelessWidget {
  const Glass({
    super.key,
    required this.child,
    this.radius = 16,
    this.padding = EdgeInsets.zero,
    this.tint,
    this.shape = BoxShape.rectangle,
    this.elevation = 1,
    this.minOpacity = 0,
  });

  final Widget child;
  final double radius;
  final EdgeInsetsGeometry padding;
  final Color? tint;
  final BoxShape shape;
  final double elevation;

  /// Unused since the solid redesign; kept for source compatibility.
  final double minOpacity;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final fill = tint ?? Theme.of(context).colorScheme.surface;
    // Large radii from the old pill design are capped so panels read as cards, not capsules.
    final r = radius >= 999 ? 999.0 : radius.clamp(0, 18).toDouble();
    final borderRadius = shape == BoxShape.circle ? null : BorderRadius.circular(r);
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        color: fill,
        shape: shape,
        borderRadius: borderRadius,
        // a soft card: hairline border, layered soft shadow
        border: Border.all(color: dark ? const Color(0xFF2D2A27) : const Color(0xFFE7E3DB)),
        boxShadow: elevation <= 0
            ? null
            : [
                BoxShadow(color: Colors.black.withValues(alpha: dark ? 0.45 : 0.07), blurRadius: 20, offset: const Offset(0, 6), spreadRadius: -6),
              ],
      ),
      child: ClipRRect(
        borderRadius: borderRadius ?? BorderRadius.circular(999),
        child: Material(type: MaterialType.transparency, child: child),
      ),
    );
  }
}

/// Bottom navigation: a solid bar; the selected item is tinted with the primary colour.
class GlassTabBar extends StatelessWidget {
  const GlassTabBar({super.key, required this.items, required this.index, required this.onTap});
  final List<({IconData icon, String label})> items;
  final int index;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Glass(
      radius: 16,
      padding: const EdgeInsets.all(6),
      child: Row(
        children: [
          for (var i = 0; i < items.length; i++)
            Expanded(
              child: Semantics(
                selected: i == index,
                button: true,
                label: items[i].label,
                child: InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: () => onTap(i),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 180),
                    height: 58,
                    // the open tab: a soft coral pill
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(14),
                      color: i == index ? Brand.accent.withValues(alpha: 0.12) : Colors.transparent,
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(items[i].icon, size: 25, color: i == index ? Brand.accent : cs.onSurface.withValues(alpha: 0.6)),
                        const SizedBox(height: 2),
                        // long labels ("Đóng góp/Báo cáo") shrink to fit instead of being cut off
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 3),
                          child: FittedBox(
                            fit: BoxFit.scaleDown,
                            child: Text(
                              items[i].label,
                              maxLines: 1,
                              style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: i == index ? FontWeight.w900 : FontWeight.w600,
                                letterSpacing: 0.2,
                                color: i == index ? Brand.accent : cs.onSurface.withValues(alpha: 0.65),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// Primary floating action (e.g. "Report"): a large rounded square in a solid colour.
class GlassCircleButton extends StatelessWidget {
  const GlassCircleButton(
      {super.key, required this.icon, required this.onPressed, this.size = 70, this.tint, this.iconColor, this.tooltip});
  final IconData icon;
  final VoidCallback onPressed;
  final double size;
  final Color? tint;
  final Color? iconColor;
  final String? tooltip;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip ?? '',
      child: SizedBox(
        width: size,
        height: size,
        child: Material(
          color: tint ?? Theme.of(context).colorScheme.surface,
          elevation: 3,
          shadowColor: Colors.black45,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          child: InkWell(
            borderRadius: BorderRadius.circular(18),
            onTap: onPressed,
            child: Center(child: Icon(icon, size: size * 0.44, color: iconColor ?? Theme.of(context).colorScheme.onSurface)),
          ),
        ),
      ),
    );
  }
}

/// Icon button used in the floating control stacks (large hit target).
class GlassIconButton extends StatelessWidget {
  const GlassIconButton({super.key, this.icon, this.glyph, required this.onPressed, this.tooltip, this.active = false})
      : assert(icon != null || glyph != null);
  final IconData? icon;

  /// a drawn icon instead of a font icon (e.g. MetroProgressIcon)
  final Widget? glyph;
  final VoidCallback onPressed;
  final String? tooltip;
  final bool active;

  @override
  Widget build(BuildContext context) {
    return IconButton(
      tooltip: tooltip,
      onPressed: onPressed,
      iconSize: 26,
      padding: const EdgeInsets.all(12),
      color: active ? Brand.blue : Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.85),
      icon: glyph ?? Icon(icon),
    );
  }
}

/// Modal bottom sheet on a solid card.
Future<T?> showGlassSheet<T>(BuildContext context, {required String title, required Widget Function(BuildContext) builder}) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    barrierColor: Colors.black.withValues(alpha: 0.4),
    constraints: const BoxConstraints(maxWidth: 680),
    builder: (ctx) => Padding(
      padding: EdgeInsets.only(left: 8, right: 8, bottom: MediaQuery.of(ctx).viewInsets.bottom + 8),
      child: Glass(
        radius: 18,
        child: ConstrainedBox(
          // room left above the keyboard, so the field being typed in stays visible
          constraints: BoxConstraints(
              maxHeight: math.max(160, MediaQuery.of(ctx).size.height * 0.9 - MediaQuery.of(ctx).viewInsets.bottom)),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const SizedBox(height: 8),
              Container(
                  width: 44,
                  height: 5,
                  decoration: BoxDecoration(color: Colors.grey.withValues(alpha: 0.5), borderRadius: BorderRadius.circular(9))),
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 10, 8, 4),
                child: Row(
                  children: [
                    Expanded(child: Text(title, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800))),
                    IconButton(onPressed: () => Navigator.of(ctx).pop(), icon: const Icon(Icons.close_rounded)),
                  ],
                ),
              ),
              Flexible(child: SingleChildScrollView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 20), child: builder(ctx))),
            ],
          ),
        ),
      ),
    ),
  );
}
