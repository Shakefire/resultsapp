// lib/core/storage/session_storage_io.dart
// Hardware-backed secure storage for Android Keystore and iOS Keychain

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

const _storage = FlutterSecureStorage(
  aOptions: AndroidOptions(
    encryptedSharedPreferences: true,
  ),
  iOptions: IOSOptions(
    accessibility: KeychainAccessibility.first_unlock,
  ),
);

const String _kSessionKey = 'ser_v2_auth_session';

Future<String?> readSessionStorage() async {
  try {
    return await _storage.read(key: _kSessionKey);
  } catch (_) {
    return null;
  }
}

Future<void> writeSessionStorage(String value) async {
  try {
    await _storage.write(key: _kSessionKey, value: value);
  } catch (_) {
    // Non-fatal if secure write fails in mock/headless test environments
  }
}

Future<void> deleteSessionStorage() async {
  try {
    await _storage.delete(key: _kSessionKey);
  } catch (_) {
    // Non-fatal
  }
}
