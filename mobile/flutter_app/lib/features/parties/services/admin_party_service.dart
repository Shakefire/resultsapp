// lib/features/parties/services/admin_party_service.dart
// Local demonstration catalog. A backend will replace this later.

import '../models/political_party.dart';
import 'party_service.dart';

/// Administrator service for managing the on-device political party list.
class AdminPartyService {
  AdminPartyService({LocalPartyCatalog? catalog})
      : _catalog = catalog ?? sharedCatalog;

  static final LocalPartyCatalog sharedCatalog =
      LocalPartyCatalog(List<PoliticalParty>.of(PartyService.defaultFallbackParties));

  final LocalPartyCatalog _catalog;

  Future<List<PoliticalParty>> listParties({bool includeInactive = true}) async {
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
    final party = PoliticalParty(
      id: 'party-${code.trim().toLowerCase()}',
      code: code.trim().toUpperCase(),
      name: name.trim(),
      registrationCode: registrationCode?.trim(),
      isActive: isActive,
      displayOrder: displayOrder,
    );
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
    final index = _catalog.parties.indexWhere((party) => party.id == id);
    if (index < 0) {
      throw Exception('Party not found');
    }
    final updated = _catalog.parties[index].copyWith(
      code: code?.trim().toUpperCase(),
      name: name?.trim(),
      registrationCode: registrationCode?.trim(),
      isActive: isActive,
      displayOrder: displayOrder,
    );
    _catalog.parties[index] = updated;
    PartyService.clearCache();
    return updated;
  }

  Future<void> togglePartyActive(String id, bool isActive) async {
    await updateParty(id, isActive: isActive);
  }

  Future<void> deactivateParty(String id) async {
    await togglePartyActive(id, false);
  }
}
