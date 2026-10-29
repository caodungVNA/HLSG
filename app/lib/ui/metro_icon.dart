import 'package:flutter/material.dart';

/// "Metro construction progress": the front of a metro train over a progress bar, so it never looks like the metro
/// map layer (🚇) or the transit icons. Same drawing as IconMetroProgress on the web and the Wear OS vector.
class MetroProgressIcon extends StatelessWidget {
  const MetroProgressIcon({super.key, this.size = 24, this.color});
  final double size;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final c = color ?? IconTheme.of(context).color ?? Theme.of(context).colorScheme.onSurface;
    return SizedBox.square(dimension: size, child: CustomPaint(painter: _MetroPainter(c)));
  }
}

class _MetroPainter extends CustomPainter {
  _MetroPainter(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 24);
    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.9
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    final fill = Paint()..color = color;
    // body, windscreen, lights
    canvas.drawRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(5.5, 2.5, 13, 13.5), const Radius.circular(4)), stroke);
    canvas.drawRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(8, 5.5, 8, 4), const Radius.circular(1.2)), stroke);
    canvas.drawCircle(const Offset(9, 12.7), 1.1, fill);
    canvas.drawCircle(const Offset(15, 12.7), 1.1, fill);
    // progress bar: two thirds done
    canvas.drawLine(const Offset(4, 20.5), const Offset(20, 20.5), stroke..color = color.withValues(alpha: 0.35));
    canvas.drawLine(const Offset(4, 20.5), const Offset(14.5, 20.5), stroke..color = color);
  }

  @override
  bool shouldRepaint(_MetroPainter old) => old.color != color;
}
