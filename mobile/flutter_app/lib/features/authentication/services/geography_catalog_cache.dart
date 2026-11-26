// lib/features/authentication/services/geography_catalog_cache.dart
// Production geography catalog cache querying Cloudflare Worker & D1 geography APIs

import '../../../core/services/api_client.dart';

class GeographyCatalogCache {
  GeographyCatalogCache._({ApiClient? apiClient})
      : _apiClient = apiClient ?? ApiClient.instance();

  static final GeographyCatalogCache instance = GeographyCatalogCache._();
  final ApiClient _apiClient;
  final Map<String, List<Map<String, dynamic>>> _entries = {};

  String key({
    required String catalog,
    required String level,
    String? stateCode,
    String? lgaCode,
    String? wardCode,
  }) =>
      [catalog, level, stateCode ?? '-', lgaCode ?? '-', wardCode ?? '-'].join('/');

  Future<List<Map<String, dynamic>>?> read(String key) async => _entries[key];

  Future<void> write(String key, List<Map<String, dynamic>> rows) async {
    _entries[key] = rows;
  }

  Future<List<Map<String, dynamic>>> getStates() async {
    const cacheKey = 'nigeria/states/-/-/-';
    if (_entries.containsKey(cacheKey)) return _entries[cacheKey]!;

    try {
      final res = await _apiClient.get('/api/v2/geography/states');
      final list = (res['data'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .toList() ??
          [];
      if (list.isNotEmpty) {
        _entries[cacheKey] = list;
        return list;
      }
    } catch (_) {}

    return _entries[cacheKey] ?? const [];
  }

  Future<List<Map<String, dynamic>>> getLgas(String stateCode) async {
    final cacheKey = 'nigeria/lgas/$stateCode/-/-';
    if (_entries.containsKey(cacheKey)) return _entries[cacheKey]!;

    try {
      final res = await _apiClient.get('/api/v2/geography/states/$stateCode/lgas');
      final list = (res['data'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .toList() ??
          [];
      if (list.isNotEmpty) {
        _entries[cacheKey] = list;
        return list;
      }
    } catch (_) {}

    return _entries[cacheKey] ?? const [];
  }

  Future<List<Map<String, dynamic>>> getWards(String stateCode, String lgaCode) async {
    final cacheKey = 'nigeria/wards/$stateCode/$lgaCode/-';
    if (_entries.containsKey(cacheKey)) return _entries[cacheKey]!;

    try {
      final res = await _apiClient.get('/api/v2/geography/states/$stateCode/lgas/$lgaCode/wards');
      final list = (res['data'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .toList() ??
          [];
      if (list.isNotEmpty) {
        _entries[cacheKey] = list;
        return list;
      }
    } catch (_) {}

    return _entries[cacheKey] ?? const [];
  }

  Future<List<Map<String, dynamic>>> getPollingUnits(
    String stateCode,
    String lgaCode,
    String wardCode,
  ) async {
    final cacheKey = 'nigeria/pus/$stateCode/$lgaCode/$wardCode';
    if (_entries.containsKey(cacheKey)) return _entries[cacheKey]!;

    try {
      final res = await _apiClient.get('/api/v2/geography/states/$stateCode/lgas/$lgaCode/wards/$wardCode/polling-units');
      final list = (res['data'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .toList() ??
          [];
      if (list.isNotEmpty) {
        _entries[cacheKey] = list;
        return list;
      }
    } catch (_) {}

    return _entries[cacheKey] ?? const [];
  }

  void clear() {
    _entries.clear();
  }
}
