// lib/core/storage/session_storage_memory.dart

String? _memorySession;

Future<String?> readSessionStorage() async => _memorySession;

Future<void> writeSessionStorage(String value) async {
  _memorySession = value;
}

Future<void> deleteSessionStorage() async {
  _memorySession = null;
}
