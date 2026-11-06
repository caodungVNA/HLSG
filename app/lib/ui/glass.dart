import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'theme.dart';

/// Solid card surface used for everything floating over the map: opaque fill, hairline border, soft shadow.
/// (Kept under its original name so every screen picks up the new design without call-site changes.)
class Glass extends StatelessWidget {
  const Glass({
    super.key,
    required this.child,
    this.radius = Radii.card,
    this.corners,
    this.padding = EdgeInsets.zero,
    this.tint,
    this.shape = BoxShape.rectangle,
    this.elevation = 1,
    this.minOpacity = 0,
    this.hairline = true,
  });

  final Widget child;
  final double radius;

  /// Different corners instead of [radius], for a surface that touches an edge of the screen.
  final BorderRadius? corners;
  final EdgeInsetsGeometry padding;
  final Color? tint;
  final BoxShape shape;
  final double elevation;

  /// Unused since the solid redesign; kept for source compatibility.
  final double minOpacity;

  /// The border; a dark surface on a light map has no need of a light one.
  final bool hairline;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final dark = theme.brightness == Brightness.dark;
    final fill = tint ?? theme.colorScheme.surface;
    final borderRadius = shape == BoxShape.circle ? null : (corners ?? BorderRadius.circular(radius));
    return Container(
      decoration: BoxDecoration(
        color: fill,
        shape: shape,
        borderRadius: borderRadius,
        // a soft card: hairline border, layered soft shadow
        border: hairline ? Border.all(color: theme.colorScheme.outlineVariant) : null,
        boxShadow: elevation <= 0
            ? null
            : [
                BoxShadow(color: Colors.black.withValues(alpha: dark ? 0.45 : 0.07), blurRadius: 20, offset: const Offset(0, 6), spreadRadius: -6),
              ],
      ),
      // the clip follows the card's own edge and the padding stays inside it: corners never cut into text or controls
      child: ClipRRect(
        borderRadius: borderRadius ?? BorderRadius.circular(Radii.pill),
        child: Material(type: MaterialType.transparency, child: Padding(padding: padding, child: child)),
      ),
    );
  }
}

/// A panel docked to the bottom edge of the screen: full width, rounded only where it faces the map, a shadow going up.
class DockedSheet extends StatelessWidget {
  const DockedSheet({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      decoration: BoxDecoration(
        color: theme.colorScheme.surface,
        borderRadius: Radii.sheetTop,
        border: Border(top: BorderSide(color: theme.colorScheme.outlineVariant)),
        boxShadow: [
          BoxShadow(color: Colors.black.withValues(alpha: theme.brightness == Brightness.dark ? 0.45 : 0.08), blurRadius: 30, offset: const Offset(0, -8)),
        ],
      ),
      child: ClipRRect(borderRadius: Radii.sheetTop, child: Material(type: MaterialType.transparency, child: child)),
    );
  }
}

/// The handle at the top of a sheet.
class SheetGrip extends StatelessWidget {
  const SheetGrip({super.key});

  @override
  Widget build(BuildContext context) => Container(
        width: 38,
        height: 5,
        decoration: BoxDecoration(color: Theme.of(context).colorScheme.outline, borderRadius: BorderRadius.circular(Radii.pill)),
      );
}

/// The tabs of the bottom bar; the selected one is tinted with the primary colour.
class GlassTabBar extends StatelessWidget {
  const GlassTabBar({super.key, required this.items, required this.index, required this.onTap});
  final List<({IconData icon, String label})> items;
  final int index;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Row(
      children: [
        for (var i = 0; i < items.length; i++)
          Expanded(
            child: Semantics(
              selected: i == index,
              button: true,
              label: items[i].label,
              child: InkWell(
                borderRadius: BorderRadius.circular(Radii.control),
                onTap: () => onTap(i),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 180),
                  height: 52,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(Radii.control),
                    color: i == index ? Brand.accent.withValues(alpha: 0.12) : Colors.transparent,
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(items[i].icon, size: 24, color: i == index ? Brand.accent : cs.onSurface.withValues(alpha: 0.6)),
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
                              fontSize: 12,
                              fontWeight: i == index ? FontWeight.w800 : FontWeight.w600,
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
    );
  }
}

/// Primary action in the bottom bar ("Report"): a rounded square in a solid colour.
class GlassCircleButton extends StatelessWidget {
  const GlassCircleButton(
      {super.key, required this.icon, required this.onPressed, this.size = 52, this.tint, this.iconColor, this.tooltip});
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
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.fab)),
          child: InkWell(
            borderRadius: BorderRadius.circular(Radii.fab),
            onTap: onPressed,
            child: Center(child: Icon(icon, size: size * 0.5, color: iconColor ?? Theme.of(context).colorScheme.onSurface)),
          ),
        ),
      ),
    );
  }
}

/// Icon button used in the floating control stacks.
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
      iconSize: 24,
      padding: const EdgeInsets.all(12),
      color: active ? Brand.blue : Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.85),
      icon: glyph ?? Icon(icon),
    );
  }
}

/// Modal bottom sheet, docked to the bottom edge of the screen.
Future<T?> showGlassSheet<T>(BuildContext context, {required String title, required Widget Function(BuildContext) builder}) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    elevation: 0,
    barrierColor: Colors.black.withValues(alpha: 0.4),
    constraints: const BoxConstraints(maxWidth: 680),
    builder: (ctx) {
      final mq = MediaQuery.of(ctx);
      final kb = mq.viewInsets.bottom;
      return Padding(
        padding: EdgeInsets.only(bottom: kb),
        child: DockedSheet(
          child: ConstrainedBox(
            // room left above the keyboard, so the field being typed in stays visible
            constraints: BoxConstraints(maxHeight: math.max(160, mq.size.height * 0.9 - kb)),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const SizedBox(height: 8),
                const SheetGrip(),
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 10, 8, 4),
                  child: Row(
                    children: [
                      Expanded(child: Text(title, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800))),
                      IconButton(onPressed: () => Navigator.of(ctx).pop(), icon: const Icon(Icons.close_rounded)),
                    ],
                  ),
                ),
                Flexible(
                  child: SingleChildScrollView(
                    // the sheet reaches the bottom of the screen: its content stays above the system's bar
                    padding: EdgeInsets.fromLTRB(20, 4, 20, 20 + (kb > 0 ? 0 : mq.padding.bottom)),
                    child: builder(ctx),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    },
  );
}
