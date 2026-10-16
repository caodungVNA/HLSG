import 'dart:ui';

import 'package:flutter/material.dart';

import '../core/settings.dart';

/// Liquid-glass material: backdrop blur + saturation boost, translucent tint,
/// a bright specular rim on the top edge and a soft refraction sheen.
/// Density follows the user's "glass transparency" slider in Settings.
class Glass extends StatelessWidget {
  const Glass({
    super.key,
    required this.child,
    this.radius = 28,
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

  /// Floor for the tint opacity (e.g. coloured action buttons must stay vivid on a clear-glass setting).
  final double minOpacity;

  @override
  Widget build(BuildContext context) {
    final settings = SettingsScope.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    final level = settings.glass; // 0 clear … 1 frosted
    // Performance mode (or OS 'reduce motion'): skip the blur entirely, use a near-opaque surface instead.
    final lowPower = settings.performanceMode || MediaQuery.of(context).disableAnimations;
    final alpha = lowPower ? 0.94 : (0.12 + level * 0.8).clamp(minOpacity, 1.0);
    final sigma = 30 - level * 14;
    final base = tint ?? (dark ? const Color(0xFF121826) : const Color(0xFFFAFBFF));
    final borderRadius = shape == BoxShape.circle ? null : BorderRadius.circular(radius);
    final clipper = shape == BoxShape.circle
        ? ClipOval(child: _body(base, alpha, sigma, dark, null, lowPower))
        : ClipRRect(borderRadius: borderRadius!, child: _body(base, alpha, sigma, dark, borderRadius, lowPower));

    return DecoratedBox(
      decoration: BoxDecoration(
        shape: shape,
        borderRadius: borderRadius,
        boxShadow: elevation <= 0
            ? null
            : [
                BoxShadow(
                    color: Colors.black.withValues(alpha: dark ? 0.45 : 0.18),
                    blurRadius: 34,
                    offset: const Offset(0, 14),
                    spreadRadius: -10),
                BoxShadow(color: Colors.black.withValues(alpha: dark ? 0.25 : 0.06), blurRadius: 6, offset: const Offset(0, 2)),
              ],
      ),
      child: clipper,
    );
  }

  Widget _body(Color base, double alpha, double sigma, bool dark, BorderRadius? br, bool lowPower) {
    return _Blur(
      lowPower: lowPower,
      filter: ImageFilter.compose(
        outer: ImageFilter.blur(sigmaX: sigma, sigmaY: sigma),
        inner: const ColorFilter.matrix(_saturate180),
      ),
      // Tint and sheen must be separate layers: BoxDecoration ignores `color` when `gradient` is set.
      child: Container(
        decoration: BoxDecoration(
          shape: shape,
          borderRadius: br,
          color: base.withValues(alpha: alpha),
          border: Border.all(color: Colors.white.withValues(alpha: dark ? 0.16 : 0.75), width: 1),
        ),
        child: Container(
          padding: padding,
          decoration: BoxDecoration(
            shape: shape,
            borderRadius: br,
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                Colors.white.withValues(alpha: dark ? 0.10 : 0.38),
                Colors.white.withValues(alpha: 0.0),
                Colors.white.withValues(alpha: 0.0),
                Colors.white.withValues(alpha: dark ? 0.04 : 0.14),
              ],
              stops: const [0, 0.38, 0.7, 1],
            ),
          ),
          foregroundDecoration: BoxDecoration(
            shape: shape,
            borderRadius: br,
            // Specular rim: bright hairline along the top edge, fading downward.
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Colors.white.withValues(alpha: dark ? 0.16 : 0.45), Colors.white.withValues(alpha: 0)],
              stops: const [0, 0.06],
            ),
          ),
          child: Material(type: MaterialType.transparency, child: child),
        ),
      ),
    );
  }
}

// 1.8x saturation colour matrix (luminance-preserving).
const List<double> _saturate180 = <double>[
  1.5732, -0.5148, -0.0584, 0, 0, //
  -0.1708, 1.2292, -0.0584, 0, 0, //
  -0.1708, -0.5148, 1.6856, 0, 0, //
  0, 0, 0, 1, 0, //
];

/// iOS-style floating pill tab bar.
class GlassTabBar extends StatelessWidget {
  const GlassTabBar({super.key, required this.items, required this.index, required this.onTap});
  final List<({IconData icon, String label})> items;
  final int index;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final fg = Theme.of(context).colorScheme.onSurface;
    return Glass(
      radius: 999,
      padding: const EdgeInsets.all(6),
      child: Row(
        children: [
          for (var i = 0; i < items.length; i++)
            Expanded(
              child: Semantics(
                selected: i == index,
                button: true,
                label: items[i].label,
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => onTap(i),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 220),
                    curve: Curves.easeOutCubic,
                    height: 58,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(999),
                      color: i == index ? Colors.white.withValues(alpha: dark ? 0.14 : 0.66) : Colors.transparent,
                      boxShadow: i == index
                          ? [
                              BoxShadow(
                                  color: Colors.black.withValues(alpha: 0.18), blurRadius: 14, offset: const Offset(0, 6), spreadRadius: -6)
                            ]
                          : null,
                      border: i == index ? Border.all(color: Colors.white.withValues(alpha: dark ? 0.2 : 0.9)) : null,
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(items[i].icon, size: 24, color: fg.withValues(alpha: i == index ? 1 : 0.75)),
                        const SizedBox(height: 2),
                        Text(
                          items[i].label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: fg.withValues(alpha: i == index ? 1 : 0.75)),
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

/// Round glass action button (the separate circle next to the tab bar).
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
        child: Glass(
          shape: BoxShape.circle,
          tint: tint,
          minOpacity: tint != null ? 0.88 : 0,
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: onPressed,
            child: Center(child: Icon(icon, size: size * 0.42, color: iconColor ?? Theme.of(context).colorScheme.onSurface)),
          ),
        ),
      ),
    );
  }
}

/// Small round icon button used in floating stacks.
class GlassIconButton extends StatelessWidget {
  const GlassIconButton({super.key, required this.icon, required this.onPressed, this.tooltip, this.active = false});
  final IconData icon;
  final VoidCallback onPressed;
  final String? tooltip;
  final bool active;

  @override
  Widget build(BuildContext context) {
    return IconButton(
      tooltip: tooltip,
      onPressed: onPressed,
      icon: Icon(icon, color: active ? const Color(0xFF2563EB) : Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.85)),
    );
  }
}

/// Shows a modal bottom sheet built from glass.
Future<T?> showGlassSheet<T>(BuildContext context, {required String title, required Widget Function(BuildContext) builder}) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    barrierColor: Colors.black.withValues(alpha: 0.35),
    constraints: const BoxConstraints(maxWidth: 640),
    builder: (ctx) => Padding(
      padding: EdgeInsets.only(left: 8, right: 8, bottom: MediaQuery.of(ctx).viewInsets.bottom + 8),
      child: Glass(
        radius: 30,
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.9),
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
                    Expanded(child: Text(title, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800))),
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

/// Backdrop blur that shares one blur pass with every other glass surface on screen
/// (BackdropFilter.grouped inside the app-wide BackdropGroup) instead of one expensive pass per panel.
/// In performance mode the blur is skipped entirely.
class _Blur extends StatelessWidget {
  const _Blur({required this.lowPower, required this.filter, required this.child});
  final bool lowPower;
  final ImageFilter filter;
  final Widget child;

  @override
  Widget build(BuildContext context) => lowPower ? child : BackdropFilter.grouped(filter: filter, child: child);
}
