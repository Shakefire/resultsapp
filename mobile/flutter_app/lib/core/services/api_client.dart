// lib/core/services/api_client.dart
// Production HTTP client with Bearer authentication, correlation tracking, and typed errors

import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../config/backend_config.dart';
import '../storage/session_storage.dart';

/// Typed error returned by backend or network failures.
class ApiException implements Exception {
  final String message;
  final int? statusCode;
  final String? code;
  final dynamic details;

  const ApiException(this.message, {this.statusCode, this.code, this.details});

  @override
  String toString() => 'ApiException($statusCode, code: $code): $message';
}

class ApiClient {
  ApiClient({
    String? baseUrl,
    http.Client? httpClient,
  })  : baseUrl = baseUrl ?? BackendConfig.apiBaseUrl,
        _client = httpClient ?? http.Client();

  final String baseUrl;
  final http.Client _client;

  static final ApiClient _instance = ApiClient();
  factory ApiClient.instance() => _instance;

  Future<String?> _getToken() async {
    final rawSession = await readSessionStorage();
    if (rawSession == null || rawSession.isEmpty) return null;
    try {
      final decoded = jsonDecode(rawSession) as Map<String, dynamic>;
      return decoded['token'] as String? ?? decoded['session_token'] as String?;
    } catch (_) {
      return null;
    }
  }

  Map<String, String> _buildHeaders(Map<String, String>? customHeaders, String? token) {
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-Request-Id': 'req-${DateTime.now().millisecondsSinceEpoch}-${(DateTime.now().microsecondsSinceEpoch % 10000)}',
    };
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }
    if (customHeaders != null) {
      headers.addAll(customHeaders);
    }
    return headers;
  }

  Uri _buildUri(String path, [Map<String, String>? queryParams]) {
    final cleanPath = path.startsWith('/') ? path : '/$path';
    final fullUrl = '$baseUrl$cleanPath';
    final baseUri = Uri.parse(fullUrl);
    if (queryParams != null && queryParams.isNotEmpty) {
      return baseUri.replace(queryParameters: queryParams);
    }
    return baseUri;
  }

  ApiException _handleErrorResponse(http.Response res) {
    try {
      final body = jsonDecode(res.body);
      if (body is Map<String, dynamic> && body['error'] != null) {
        final err = body['error'];
        if (err is Map<String, dynamic>) {
          return ApiException(
            err['message'] as String? ?? 'Request failed (${res.statusCode})',
            statusCode: res.statusCode,
            code: err['code'] as String?,
            details: err['details'],
          );
        } else if (err is String) {
          return ApiException(err, statusCode: res.statusCode);
        }
      }
    } catch (_) {}
    return ApiException(
      'Server returned status code ${res.statusCode}',
      statusCode: res.statusCode,
    );
  }

  Future<Map<String, dynamic>> get(
    String path, {
    Map<String, String>? queryParams,
    Map<String, String>? headers,
    Duration timeout = const Duration(seconds: 15),
  }) async {
    final token = await _getToken();
    final uri = _buildUri(path, queryParams);
    try {
      final res = await _client
          .get(uri, headers: _buildHeaders(headers, token))
          .timeout(timeout);

      if (res.statusCode >= 200 && res.statusCode < 300) {
        if (res.body.isEmpty) return <String, dynamic>{};
        final decoded = jsonDecode(res.body);
        if (decoded is Map<String, dynamic>) return decoded;
        return {'data': decoded};
      }
      throw _handleErrorResponse(res);
    } on ApiException {
      rethrow;
    } catch (e) {
      debugPrint('[ApiClient] GET $uri failed: $e');
      throw ApiException('Network connection failed: $e');
    }
  }

  Future<Map<String, dynamic>> post(
    String path, {
    dynamic body,
    Map<String, String>? headers,
    Duration timeout = const Duration(seconds: 15),
  }) async {
    final token = await _getToken();
    final uri = _buildUri(path);
    final payload = body != null ? jsonEncode(body) : null;
    try {
      final res = await _client
          .post(uri, headers: _buildHeaders(headers, token), body: payload)
          .timeout(timeout);

      if (res.statusCode >= 200 && res.statusCode < 300) {
        if (res.body.isEmpty) return <String, dynamic>{};
        final decoded = jsonDecode(res.body);
        if (decoded is Map<String, dynamic>) return decoded;
        return {'data': decoded};
      }
      throw _handleErrorResponse(res);
    } on ApiException {
      rethrow;
    } catch (e) {
      debugPrint('[ApiClient] POST $uri failed: $e');
      throw ApiException('Network connection failed: $e');
    }
  }

  Future<Map<String, dynamic>> patch(
    String path, {
    dynamic body,
    Map<String, String>? headers,
    Duration timeout = const Duration(seconds: 15),
  }) async {
    final token = await _getToken();
    final uri = _buildUri(path);
    final payload = body != null ? jsonEncode(body) : null;
    try {
      final res = await _client
          .patch(uri, headers: _buildHeaders(headers, token), body: payload)
          .timeout(timeout);

      if (res.statusCode >= 200 && res.statusCode < 300) {
        if (res.body.isEmpty) return <String, dynamic>{};
        final decoded = jsonDecode(res.body);
        if (decoded is Map<String, dynamic>) return decoded;
        return {'data': decoded};
      }
      throw _handleErrorResponse(res);
    } on ApiException {
      rethrow;
    } catch (e) {
      debugPrint('[ApiClient] PATCH $uri failed: $e');
      throw ApiException('Network connection failed: $e');
    }
  }

  Future<Map<String, dynamic>> delete(
    String path, {
    Map<String, String>? headers,
    Duration timeout = const Duration(seconds: 15),
  }) async {
    final token = await _getToken();
    final uri = _buildUri(path);
    try {
      final res = await _client
          .delete(uri, headers: _buildHeaders(headers, token))
          .timeout(timeout);

      if (res.statusCode >= 200 && res.statusCode < 300) {
        if (res.body.isEmpty) return <String, dynamic>{};
        final decoded = jsonDecode(res.body);
        if (decoded is Map<String, dynamic>) return decoded;
        return {'data': decoded};
      }
      throw _handleErrorResponse(res);
    } on ApiException {
      rethrow;
    } catch (e) {
      debugPrint('[ApiClient] DELETE $uri failed: $e');
      throw ApiException('Network connection failed: $e');
    }
  }

  /// Direct binary/multipart upload for Cloudflare R2 evidence
  Future<Map<String, dynamic>> uploadEvidence({
    required Uint8List bytes,
    required String filename,
    required String mimeType,
    required String evidenceType,
    String? submissionId,
    Duration timeout = const Duration(seconds: 30),
  }) async {
    final token = await _getToken();
    final uri = _buildUri('/api/v2/evidence/upload');

    try {
      final request = http.MultipartRequest('POST', uri);
      if (token != null && token.isNotEmpty) {
        request.headers['Authorization'] = 'Bearer $token';
      }
      request.headers['X-Request-Id'] = 'req-${DateTime.now().millisecondsSinceEpoch}';
      request.fields['evidenceType'] = evidenceType;
      if (submissionId != null) {
        request.fields['submissionId'] = submissionId;
      }

      request.files.add(
        http.MultipartFile.fromBytes(
          'file',
          bytes,
          filename: filename,
        ),
      );

      final streamedResponse = await request.send().timeout(timeout);
      final res = await http.Response.fromStream(streamedResponse);

      if (res.statusCode >= 200 && res.statusCode < 300) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        return decoded;
      }
      throw _handleErrorResponse(res);
    } on ApiException {
      rethrow;
    } catch (e) {
      debugPrint('[ApiClient] Evidence upload failed: $e');
      throw ApiException('Evidence upload failed: $e');
    }
  }
}
