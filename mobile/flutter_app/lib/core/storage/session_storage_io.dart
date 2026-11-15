// lib/core/storage/session_storage_io.dart
import 'dart:io';

import 'package:path_provider/path_provider.dart';

Future<File> _sessionFile() async {
  final directory = await getApplicationSupportDirectory();
  return File(
    '${directory.path}${Platform.pathSeparator}auth-session-v1.json',
  );
}

Future<String?> readSessionStorage() async {
  try {
    final file = await _sessionFile();
    if (!await file.exists()) return null;
    return file.readAsString();
  } catch (_) {
    return null;
  }
}

Future<void> writeSessionStorage(String value) async {
  try {
    final file = await _sessionFile();
    await file.writeAsString(value, flush: true);
  } catch (_) {
    // Non-fatal if storage persistence fails
  }
}

Future<void> deleteSessionStorage() async {
  try {
    final file = await _sessionFile();
    if (await file.exists()) {
      await file.delete();
    }
  } catch (_) {
    // Non-fatal
  }
}
