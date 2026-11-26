// lib/features/parties/services/admin_party_service.dart
// Production Admin Party Service connecting to Cloudflare Worker & D1 parties endpoints

import '../../../core/services/api_client.dart';
import '../models/political_party.dart';
import 'party_service.dart';

/// Administrator service for managing political parties.
class AdminPartyService {
  AdminPartyService({
    LocalPartyCatalog? catalog,
    ApiClient? apiClient,
  })  : _catalog = catalog ?? sharedCatalog,
        _isCustomCatalog = catalog != null && !identical(catalog, sharedCatalog),
        _apiClient = apiClient ?? ApiClient.instance();

  static final LocalPartyCatalog sharedCatalog = LocalPartyCatalog([]);

  final LocalPartyCatalog _catalog;
  final bool _isCustomCatalog;
  final ApiClient _apiClient;

  Future<List<PoliticalParty>> listParties({bool includeInactive = true}) async {
    // Only attempt remote sync if not explicitly using a custom isolated test catalog
    if (!_isCustomCatalog) {
      try {
        final res = await _apiClient.get('/api/v2/parties');
        final list = (res['data'] as List<dynamic>?)
                ?.whereType<Map<String, dynamic>>()
                .map((p) => PoliticalParty(
                      id: (p['id'] ?? '') as String,
                      code: (p['code'] ?? '') as String,
                      name: (p['name'] ?? '') as String,
                      registrationCode: (p['registrationCode'] ?? p['registration_code'] ?? '') as String,
                      isActive: (p['isActive'] ?? p['is_active'] ?? true) as bool,
                      displayOrder: (p['displayOrder'] ?? p['display_order'] as num?)?.toInt() ?? 0,
                    ))
                .toList() ??
            [];

        if (list.isNotEmpty) {
          _catalog.parties.clear();
          _catalog.parties.addAll(list);
        }
      } catch (_) {
        // Fallback to local catalog
      }
    }

    final list = includeInactive
        ? List<PoliticalParty>.of(_catalog.parties)
        : _catalog.parties.where((party) => party.isActive).toList();
    list.sort((a, b) {
      final orderComp = a.displayOrder.compareTo(b.displayOrder);
      if (orderComp != 0) return orderComp;
      return a.code.compareTo(b.code);
    });
    return list;
  }

  Future<PoliticalParty> createParty({
    required String code,
    required String name,
    String? registrationCode,
    bool isActive = true,
    int displayOrder = 0,
  }) async {
    final trimmedCode = code.trim().toUpperCase();
    final trimmedName = name.trim();
    final trimmedRegCode = registrationCode?.trim();

    PoliticalParty party;
    if (!_isCustomCatalog) {
      final res = await _apiClient.post(
        '/api/v2/parties',
        body: {
          'code': trimmedCode,
          'name': trimmedName,
          if (trimmedRegCode != null) 'registrationCode': trimmedRegCode,
          'isActive': isActive,
          'displayOrder': displayOrder,
        },
      );
      final data = res['data'] as Map<String, dynamic>? ?? {};
      party = PoliticalParty(
        id: (data['id'] ?? data['code'] ?? 'party-${trimmedCode.toLowerCase()}') as String,
        code: (data['code'] ?? trimmedCode) as String,
        name: (data['name'] ?? trimmedName) as String,
        registrationCode: (data['registrationCode'] ?? data['registration_code'] ?? trimmedRegCode) as String?,
        isActive: (data['isActive'] ?? data['is_active'] ?? isActive) as bool,
        displayOrder: (data['displayOrder'] ?? data['display_order'] as num?)?.toInt() ?? displayOrder,
      );
    } else {
      party = PoliticalParty(
        id: 'party-${trimmedCode.toLowerCase()}',
        code: trimmedCode,
        name: trimmedName,
        registrationCode: trimmedRegCode,
        isActive: isActive,
        displayOrder: displayOrder,
      );
    }

    _catalog.parties.removeWhere((p) => p.code == party.code);
    _catalog.parties.add(party);
    PartyService.clearCache();
    return party;
  }

  Future<PoliticalParty> updateParty(
    String id, {
    String? code,
    String? name,
    String? registrationCode,
    bool? isActive,
    int? displayOrder,
  }) async {
    final trimmedCode = code?.trim().toUpperCase();
    final trimmedName = name?.trim();
    final trimmedRegCode = registrationCode?.trim();

    if (!_isCustomCatalog) {
      await _apiClient.patch(
        '/api/v2/parties/$id',
        body: {
          if (trimmedCode != null) 'code': trimmedCode,
          if (trimmedName != null) 'name': trimmedName,
          if (trimmedRegCode != null) 'registrationCode': trimmedRegCode,
          if (isActive != null) 'isActive': isActive,
          if (displayOrder != null) 'displayOrder': displayOrder,
        },
      );
    }

    final index = _catalog.parties.indexWhere((party) => party.id == id || party.code == id);
    if (index >= 0) {
      final updated = _catalog.parties[index].copyWith(
        code: trimmedCode,
        name: trimmedName,
        registrationCode: trimmedRegCode,
        isActive: isActive,
        displayOrder: displayOrder,
      );
      _catalog.parties[index] = updated;
      PartyService.clearCache();
      return updated;
    } else {
      final fallback = PoliticalParty(
        id: id,
        code: trimmedCode ?? id,
        name: trimmedName ?? id,
        registrationCode: trimmedRegCode,
        isActive: isActive ?? true,
        displayOrder: displayOrder ?? 0,
      );
      _catalog.parties.add(fallback);
      PartyService.clearCache();
      return fallback;
    }
  }

  Future<void> togglePartyActive(String id, bool isActive) async {
    await updateParty(id, isActive: isActive);
  }

  Future<void> deactivateParty(String id) async {
    await togglePartyActive(id, false);
  }
}
