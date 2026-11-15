// lib/features/authentication/services/geography_catalog_cache.dart
// V2 mock stub — no backend yet.

class GeographyCatalogCache {
  GeographyCatalogCache._();

  static final GeographyCatalogCache instance = GeographyCatalogCache._();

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

  Future<List<Map<String, dynamic>>> getStates() async => [];
  Future<List<Map<String, dynamic>>> getLgas(String stateCode) async => [];
  Future<List<Map<String, dynamic>>> getWards(String stateCode, String lgaCode) async => [];
  Future<List<Map<String, dynamic>>> getPollingUnits(String stateCode, String lgaCode, String wardCode) async => [];

  void clear() {
    _entries.clear();
  }
}
