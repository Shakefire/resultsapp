// lib/core/services/api_client.dart
// Kept so existing screens can surface a typed error. There is no network client.

/// Typed error used by screens when a local operation fails.
class ApiException implements Exception {
  final String message;
  final int? statusCode;
  final String? code;

  const ApiException(this.message, {this.statusCode, this.code});

  @override
  String toString() => 'ApiException($statusCode): $message';
}
