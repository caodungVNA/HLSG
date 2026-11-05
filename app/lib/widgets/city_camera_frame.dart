import 'package:flutter/material.dart';

const cityCameraBackdrop = Color(0xFF0B0F14);

/// The window on the city's camera page, cut to the picture: its name line (17 px) and control bar (53 px) stay outside.
/// A message covers it until the page has loaded, so it never flashes white.
class CityCameraFrame extends StatelessWidget {
  const CityCameraFrame({super.key, required this.ready, required this.message, required this.child});
  final bool ready;
  final String message;
  final Widget child;

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: AspectRatio(
          aspectRatio: 16 / 9,
          child: Stack(children: [
            Positioned(left: 0, right: 0, top: -17, bottom: -53, child: child),
            if (!ready)
              Positioned.fill(
                child: ColoredBox(
                  color: cityCameraBackdrop,
                  child: Center(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Text(message, textAlign: TextAlign.center, style: const TextStyle(color: Color(0xFF9AA4B2), fontSize: 13)),
                    ),
                  ),
                ),
              ),
          ]),
        ),
      );
}
