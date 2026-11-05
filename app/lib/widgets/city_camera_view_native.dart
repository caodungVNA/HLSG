import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

import 'city_camera_frame.dart';

/// Android: the city's page in a web view inside the sheet; closing the sheet ends it, and with it the picture's refreshes.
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
  bool _failed = false;
  late final WebViewController _web;

  @override
  void initState() {
    super.initState();
    final host = Uri.parse(widget.url).host;
    _web = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(cityCameraBackdrop)
      ..setNavigationDelegate(NavigationDelegate(
        // this page only: nothing in the window leads anywhere else
        onNavigationRequest: (r) => Uri.parse(r.url).host == host ? NavigationDecision.navigate : NavigationDecision.prevent,
        onPageFinished: (_) {
          if (mounted) setState(() => _ready = true);
        },
        onWebResourceError: (e) {
          if (e.isForMainFrame == true && mounted) setState(() => _failed = true);
        },
      ))
      ..loadRequest(Uri.parse(widget.url));
  }

  @override
  Widget build(BuildContext context) => CityCameraFrame(
        ready: _ready && !_failed,
        message: _failed ? widget.failed : widget.waiting,
        child: WebViewWidget(controller: _web),
      );
}
