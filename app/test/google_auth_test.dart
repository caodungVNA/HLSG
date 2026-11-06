import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trackerrt/core/google_auth.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const channel = MethodChannel('vn.trackerrt/google');
  final messenger = TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;

  void nativeAnswers(Future<Object?> Function() answer) => messenger.setMockMethodCallHandler(channel, (_) => answer());

  tearDown(() => messenger.setMockMethodCallHandler(channel, null));

  group('a "cancelled" from Google', () {
    test('counts as closed when the person closed the sheet', () {
      for (final m in [
        null,
        'activity is cancelled by the user.',
        '[16] Cancelled by user.',
        '16: Cancelled by user.',
        'User cancelled the selector',
      ]) {
        expect(GoogleAuth.closedByPerson(m), isTrue, reason: '$m');
      }
    });

    test('is a failure when Google gives another reason', () {
      for (final m in [
        '[16] Account reauth failed.',
        '16: [28436] Caller has been temporarily blocked due to too many canceled sign-in prompts.',
        '[28444] Developer console is not set up correctly.',
      ]) {
        expect(GoogleAuth.closedByPerson(m), isFalse, reason: m);
      }
    });
  });

  group('idToken', () {
    test('hands back the token', () async {
      nativeAnswers(() async => 'id-token');
      expect(await GoogleAuth.idToken('client'), 'id-token');
    });

    test('is null when the person closed the sheet, so nothing else opens', () async {
      nativeAnswers(() async => throw PlatformException(code: 'cancelled', message: 'activity is cancelled by the user.'));
      expect(await GoogleAuth.idToken('client'), isNull);
    });

    test('throws on a "cancelled" that was not the person, so the website takes over', () async {
      nativeAnswers(() async => throw PlatformException(code: 'cancelled', message: '[16] Account reauth failed.'));
      await expectLater(GoogleAuth.idToken('client'), throwsA(isA<PlatformException>()));
    });

    test('throws when this build is not registered with Google', () async {
      nativeAnswers(() async => throw PlatformException(code: 'failed', message: '[28444] Developer console is not set up correctly.'));
      await expectLater(GoogleAuth.idToken('client'), throwsA(isA<PlatformException>()));
    });
  });
}
