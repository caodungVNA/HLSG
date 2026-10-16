// Re-applies TrackerRT's platform permissions/labels after `flutter create .` regenerates platform folders.
// Usage (from app/):  dart run tool/patch_platforms.dart
// Idempotent: running it twice changes nothing.
import 'dart:io';

void main() {
  _android();
  _ios();
  _macos();
  _web();
  stdout.writeln('Platform files patched.');
}

String _read(String p) => File(p).readAsStringSync();
void _write(String p, String s) => File(p).writeAsStringSync(s);

void _android() {
  const path = 'android/app/src/main/AndroidManifest.xml';
  if (!File(path).existsSync()) return;
  var s = _read(path);
  const perms = [
    'android.permission.INTERNET',
    'android.permission.ACCESS_FINE_LOCATION',
    'android.permission.ACCESS_COARSE_LOCATION',
    'android.permission.CAMERA',
    'android.permission.WAKE_LOCK',
  ];
  for (final p in perms) {
    if (!s.contains(p)) {
      s = s.replaceFirst(RegExp(r'<manifest[^>]*>'), '${RegExp(r'<manifest[^>]*>').firstMatch(s)!.group(0)}\n    <uses-permission android:name="$p"/>');
    }
  }
  if (!s.contains('android.hardware.camera')) {
    s = s.replaceFirst('<application', '<uses-feature android:name="android.hardware.camera" android:required="false"/>\n    <application');
  }
  s = s.replaceFirst('android:label="trackerrt"', 'android:label="TrackerRT"');
  // Allow plain-HTTP servers during development (e.g. http://10.0.2.2:8080). Production should use HTTPS.
  if (!s.contains('usesCleartextTraffic')) {
    s = s.replaceFirst('android:icon="@mipmap/ic_launcher"', 'android:icon="@mipmap/ic_launcher"\n        android:usesCleartextTraffic="true"');
  }
  _write(path, s);
}

const _iosKeys = {
  'NSLocationWhenInUseUsageDescription':
      'TrackerRT dùng vị trí để dẫn đường và cảnh báo công trình phía trước. / TrackerRT uses your location for navigation and alerts ahead.',
  'NSCameraUsageDescription': 'Chụp ảnh hiện trường để AI xác minh báo cáo. / Take a photo so AI can verify your report.',
  'NSPhotoLibraryUsageDescription': 'Chọn ảnh hiện trường để đính kèm báo cáo. / Attach a photo to your report.',
};

String _plistAdd(String s, Map<String, String> keys, {Map<String, String> bools = const {}}) {
  final idx = s.indexOf('<dict>') + '<dict>'.length;
  final buf = StringBuffer();
  keys.forEach((k, v) {
    if (!s.contains('<key>$k</key>')) buf.write('\n\t<key>$k</key>\n\t<string>$v</string>');
  });
  bools.forEach((k, v) {
    if (!s.contains('<key>$k</key>')) buf.write('\n\t<key>$k</key>\n\t<$v/>');
  });
  return s.substring(0, idx) + buf.toString() + s.substring(idx);
}

void _ios() {
  const path = 'ios/Runner/Info.plist';
  if (!File(path).existsSync()) return;
  var s = _plistAdd(_read(path), _iosKeys);
  s = s.replaceFirst(RegExp(r'<key>CFBundleDisplayName</key>\s*<string>[^<]*</string>'), '<key>CFBundleDisplayName</key>\n\t<string>TrackerRT</string>');
  _write(path, s);
}

void _macos() {
  const plist = 'macos/Runner/Info.plist';
  if (File(plist).existsSync()) _write(plist, _plistAdd(_read(plist), _iosKeys));
  for (final e in ['macos/Runner/DebugProfile.entitlements', 'macos/Runner/Release.entitlements']) {
    if (!File(e).existsSync()) continue;
    _write(
      e,
      _plistAdd(_read(e), const {}, bools: const {
        'com.apple.security.network.client': 'true',
        'com.apple.security.personal-information.location': 'true',
        'com.apple.security.device.camera': 'true',
        'com.apple.security.files.user-selected.read-only': 'true',
      }),
    );
  }
}

void _web() {
  const path = 'web/index.html';
  if (!File(path).existsSync()) return;
  var s = _read(path);
  s = s.replaceFirst(RegExp(r'<title>[^<]*</title>'), '<title>TrackerRT</title>');
  s = s.replaceFirst(RegExp(r'<meta name="description" content="[^"]*">'),
      '<meta name="description" content="TrackerRT – bản đồ giao thông thời gian thực / live traffic map">');
  _write(path, s);
}
