import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Sign in with Google inside the Android app (Credential Manager, see MainActivity.kt): Google's account sheet opens
/// over the app and returns an ID token for `POST /api/account/google`, no browser. Other platforms sign in on the
/// website.
class GoogleAuth {
  static const _channel = MethodChannel('vn.trackerrt/google');

  static bool get available => !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

  /// The Google ID token, or null when the user closed the sheet. Throws when this phone cannot sign in here (no Google
  /// Play services, or this build's signing key is not registered with the Google project).
  static Future<String?> idToken(String clientId) async {
    try {
      return await _channel.invokeMethod<String>('signIn', {'clientId': clientId});
    } on PlatformException catch (e) {
      if (e.code == 'cancelled' && closedByPerson(e.message)) return null;
      rethrow;
    }
  }

  /// Google reports more than a closed sheet as "cancelled" (for example "[16] Account reauth failed"), and those failures
  /// must not end in silence: only the wordings of a sheet the person closed count as closed.
  static bool closedByPerson(String? message) {
    if (message == null) return true;
    final m = message.toLowerCase();
    return m.contains('cancel') && m.contains('user');
  }

  /// The profile tab is open and nobody is signed in: Android 14+ prepares the account sheet, so a tap opens it at once.
  static void warmUp(String clientId) {
    if (!available) return;
    _channel.invokeMethod<void>('warmUp', {'clientId': clientId}).catchError((_) {});
  }

  /// Signed out on this phone: Google forgets which account the app used.
  static Future<void> signOut() async {
    if (!available) return;
    try {
      await _channel.invokeMethod<void>('signOut');
    } catch (_) {/* nothing to clear */}
  }
}
