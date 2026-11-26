// lib/features/parties/services/party_service.dart
import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';
import '../../../core/services/api_client.dart';
import '../models/political_party.dart';

/// In-memory party list shared by the result form and the admin party screen.
class LocalPartyCatalog {
  LocalPartyCatalog(List<PoliticalParty> parties) : parties = List.of(parties);

  final List<PoliticalParty> parties;

  List<PoliticalParty> activeSorted() {
    final list = parties.where((party) => party.isActive).toList();
    list.sort((a, b) {
      final orderComp = a.displayOrder.compareTo(b.displayOrder);
      if (orderComp != 0) return orderComp;
      return a.code.compareTo(b.code);
    });
    return list;
  }
}

/// Service responsible for retrieving political parties for the result form.
/// Queries the backend API /api/v2/parties and caches to persistent storage.
class PartyService {
  PartyService({
    LocalPartyCatalog? catalog,
    this.enablePersistence = true,
    ApiClient? apiClient,
  })  : _catalog = catalog,
        _apiClient = apiClient ?? ApiClient.instance();

  final LocalPartyCatalog? _catalog;
  final bool enablePersistence;
  final ApiClient _apiClient;

  /// In-memory cache by election ID
  static final Map<String, List<PoliticalParty>> _memoryCache = {};

  static void clearCache() {
    _memoryCache.clear();
  }

  /// Default baseline registered INEC parties used when completely offline.
  static const List<PoliticalParty> defaultFallbackParties = [
    PoliticalParty(id: 'party-a', code: 'A', name: 'Accord', registrationCode: 'INEC/PP/001', displayOrder: 1),
    PoliticalParty(id: 'party-aa', code: 'AA', name: 'Action Alliance', registrationCode: 'INEC/PP/002', displayOrder: 2),
    PoliticalParty(id: 'party-adp', code: 'ADP', name: 'Action Democratic Party', registrationCode: 'INEC/PP/003', displayOrder: 3),
    PoliticalParty(id: 'party-app', code: 'APP', name: 'Action Peoples Party', registrationCode: 'INEC/PP/004', displayOrder: 4),
    PoliticalParty(id: 'party-aac', code: 'AAC', name: 'African Action Congress', registrationCode: 'INEC/PP/005', displayOrder: 5),
    PoliticalParty(id: 'party-adc', code: 'ADC', name: 'African Democratic Congress', registrationCode: 'INEC/PP/006', displayOrder: 6),
    PoliticalParty(id: 'party-apga', code: 'APGA', name: 'All Progressives Grand Alliance', registrationCode: 'INEC/PP/007', displayOrder: 7),
    PoliticalParty(id: 'party-apc', code: 'APC', name: 'All Progressives Congress', registrationCode: 'INEC/PP/008', displayOrder: 8),
    PoliticalParty(id: 'party-apm', code: 'APM', name: 'Allied Peoples Movement', registrationCode: 'INEC/PP/009', displayOrder: 9),
    PoliticalParty(id: 'party-bp', code: 'BP', name: 'Boot Party', registrationCode: 'INEC/PP/010', displayOrder: 10),
    PoliticalParty(id: 'party-lp', code: 'LP', name: 'Labour Party', registrationCode: 'INEC/PP/011', displayOrder: 11),
    PoliticalParty(id: 'party-nnpp', code: 'NNPP', name: 'New Nigeria Peoples Party', registrationCode: 'INEC/PP/012', displayOrder: 12),
    PoliticalParty(id: 'party-nrm', code: 'NRM', name: 'National Rescue Movement', registrationCode: 'INEC/PP/013', displayOrder: 13),
    PoliticalParty(id: 'party-pdp', code: 'PDP', name: 'Peoples Democratic Party', registrationCode: 'INEC/PP/014', displayOrder: 14),
    PoliticalParty(id: 'party-prp', code: 'PRP', name: 'Peoples Redemption Party', registrationCode: 'INEC/PP/015', displayOrder: 15),
    PoliticalParty(id: 'party-sdp', code: 'SDP', name: 'Social Democratic Party', registrationCode: 'INEC/PP/016', displayOrder: 16),
    PoliticalParty(id: 'party-ypp', code: 'YPP', name: 'Young Progressives Party', registrationCode: 'INEC/PP/017', displayOrder: 17),
    PoliticalParty(id: 'party-zlp', code: 'ZLP', name: 'Zenith Labour Party', registrationCode: 'INEC/PP/018', displayOrder: 18),
  ];

  /// Retrieves eligible political parties for a given election from API or cache.
  Future<List<PoliticalParty>> getPartiesForElection(String electionId, {bool forceRefresh = false}) async {
    if (_catalog != null) {
      return _catalog.activeSorted();
    }

    final cacheKey = 'parties_election_$electionId';

    if (!forceRefresh && _memoryCache.containsKey(electionId) && _memoryCache[electionId]!.isNotEmpty) {
      return _memoryCache[electionId]!;
    }

    // 1. Fetch real party list from backend
    try {
      final res = await _apiClient.get('/api/v2/parties');
      final list = (res['data'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map((p) => PoliticalParty(
                    id: (p['id'] ?? '') as String,
                    code: (p['code'] ?? '') as String,
                    name: (p['name'] ?? '') as String,
                    registrationCode: (p['registrationCode'] ?? p['registration_code'] ?? '') as String,
                    displayOrder: (p['displayOrder'] ?? p['display_order'] as num?)?.toInt() ?? 100,
                  ))
              .toList() ??
          [];

      if (list.isNotEmpty) {
        _memoryCache[electionId] = list;
        await _persistParties(cacheKey, list);
        return list;
      }
    } catch (e) {
      debugPrint('[PartyService] Network fetch failed, falling back to cache: $e');
    }

    // 2. Try reading from persistent offline storage
    final cached = await _loadPersistedParties(cacheKey);
    if (cached.isNotEmpty) {
      _memoryCache[electionId] = cached;
      return cached;
    }

    // 3. If both remote and local offline caches are empty, do not fabricate parties
    throw Exception('No registered political parties found in offline storage. Connect to network to synchronize ballot parties.');
  }

  Future<File?> _getCacheFile(String key) async {
    if (!enablePersistence || kIsWeb) return null;
    try {
      final dir = await getApplicationDocumentsDirectory()
          .timeout(const Duration(milliseconds: 300));
      final partiesDir = Directory('${dir.path}/parties');
      if (!await partiesDir.exists()) {
        await partiesDir.create(recursive: true);
      }
      return File('${partiesDir.path}/$key.json');
    } catch (_) {
      return null;
    }
  }

  Future<void> _persistParties(String key, List<PoliticalParty> parties) async {
    try {
      final file = await _getCacheFile(key);
      if (file == null) return;
      final jsonList = parties.map((p) => p.toJson()).toList();
      await file.writeAsString(jsonEncode(jsonList));
    } catch (_) {}
  }

  Future<List<PoliticalParty>> _loadPersistedParties(String key) async {
    try {
      final file = await _getCacheFile(key);
      if (file == null || !await file.exists()) return [];
      final content = await file.readAsString();
      final decoded = jsonDecode(content) as List<dynamic>;
      return decoded
          .map((item) => PoliticalParty.fromJson(item as Map<String, dynamic>))
          .toList();
    } catch (_) {
      return [];
    }
  }
}
