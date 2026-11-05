import 'package:flutter/material.dart';
import 'package:web/web.dart' as web;

import 'city_camera_frame.dart';

/// The web build: the city's page in a frame inside the sheet; closing the sheet removes it, and with it the picture's refreshes.
class CityCameraView extends StatefulWidget {
  const CityCameraView({super.key, required this.url, required this.waiting, required this.failed});
  final String url;
  final String waiting;
  final String failed;

  @override
  State<CityCameraView> createState() => _CityCameraViewState();
}

class _CityCameraViewState extends State<CityCameraView> {
  bool _ready = false;

  @override
  Widget build(BuildContext context) => CityCameraFrame(
        ready: _ready,
        message: widget.waiting,
        child: HtmlElementView.fromTagName(
          tagName: 'iframe',
          onElementCreated: (element) {
            final frame = element as web.HTMLIFrameElement
              ..src = widget.url
              ..referrerPolicy = 'no-referrer'
              ..setAttribute('sandbox', 'allow-scripts allow-same-origin');
            frame.style
              ..border = '0'
              ..width = '100%'
              ..height = '100%';
            frame.onLoad.first.then((_) {
              if (mounted) setState(() => _ready = true);
            });
          },
        ),
      );
}
