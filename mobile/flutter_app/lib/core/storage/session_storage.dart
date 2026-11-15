// lib/core/storage/session_storage.dart
import 'session_storage_memory.dart'
    if (dart.library.io) 'session_storage_io.dart'
    if (dart.library.html) 'session_storage_web.dart'
    as platform;

Future<String?> readSessionStorage() => platform.readSessionStorage();

Future<void> writeSessionStorage(String value) =>
    platform.writeSessionStorage(value);

Future<void> deleteSessionStorage() => platform.deleteSessionStorage();
