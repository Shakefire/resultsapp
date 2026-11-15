// lib/core/storage/session_storage_web.dart
import 'dart:html' as html;

const _sessionKey = 'election.auth-session.v1';

Future<String?> readSessionStorage() async =>
    html.window.localStorage[_sessionKey];

Future<void> writeSessionStorage(String value) async {
  html.window.localStorage[_sessionKey] = value;
}

Future<void> deleteSessionStorage() async {
  html.window.localStorage.remove(_sessionKey);
}
