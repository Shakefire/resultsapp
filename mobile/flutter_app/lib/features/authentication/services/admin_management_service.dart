// lib/features/authentication/services/admin_management_service.dart
// V2 offline stub — real backend pending Phase 2.

class ManagedAccount {
  const ManagedAccount([this.json = const <String, dynamic>{}]);

  final Map<String, dynamic> json;

  String get id => (json['auth_user_id'] ?? json['id'] ?? '') as String;
  String get userId => (json['user_id'] ?? json['loginId'] ?? id) as String;
  String get loginId => (json['user_id'] ?? json['loginId'] ?? id) as String;
  String get displayName => (json['full_name'] ?? json['displayName'] ?? '') as String;
  String get name => displayName;
  String get role => (json['role'] ?? 'polling_unit_staff') as String;
  bool get active => json['is_active'] as bool? ?? true;
  String get scope => [
        json['state_code'],
        json['lga_code'],
        json['ward_code'],
        json['polling_unit_code'],
      ].whereType<String>().join(' / ');
}

class ManagedGeography {
  const ManagedGeography([
    this.json = const <String, dynamic>{},
    this.isFromCache = false,
  ]);

  final Map<String, dynamic> json;
  final bool isFromCache;

  String get code => (json['code'] ?? '') as String;
  String get name => (json['name'] ?? '') as String;
  bool get active => json['is_active'] as bool? ?? true;
}

class AdminManagementService {
  AdminManagementService();

  static final List<ManagedAccount> _mockAccounts = [
    const ManagedAccount({
      'auth_user_id': 'usr_sa1',
      'user_id': 'SA-001',
      'full_name': 'Super Administrator',
      'role': 'super_admin',
      'is_active': true,
      'state_code': 'FCT',
    }),
    const ManagedAccount({
      'auth_user_id': 'usr_pu1',
      'user_id': 'PU-LAG-AGE-W01-U001',
      'full_name': 'Polling Unit Staff',
      'role': 'polling_unit_staff',
      'is_active': true,
      'state_code': 'LAG',
      'lga_code': 'AGE',
      'ward_code': 'W01',
      'polling_unit_code': 'U001',
    }),
  ];

  static final List<ManagedGeography> _mockGeography = [
    const ManagedGeography({'code': 'FC', 'name': 'Federal Capital Territory', 'is_active': true}),
    const ManagedGeography({'code': 'LA', 'name': 'Lagos State', 'is_active': true}),
    const ManagedGeography({'code': 'KN', 'name': 'Kano State', 'is_active': true}),
    const ManagedGeography({'code': 'RV', 'name': 'Rivers State', 'is_active': true}),
  ];

  Future<List<ManagedAccount>> getAccounts() async => List.unmodifiable(_mockAccounts);

  Future<Map<String, dynamic>> updateAccount(String accountId, String action) async {
    final index = _mockAccounts.indexWhere((a) => a.id == accountId);
    if (index >= 0) {
      final current = _mockAccounts[index];
      final currentJson = Map<String, dynamic>.from(current.json);
      if (action == 'activate') currentJson['is_active'] = true;
      if (action == 'deactivate') currentJson['is_active'] = false;
      _mockAccounts[index] = ManagedAccount(currentJson);
    }
    return {'status': 'success', 'action': action};
  }

  Future<String> assignAccount(
    String accountId, {
    required String role,
    required String stateCode,
    String? lgaCode,
    String? wardCode,
    String? pollingUnitCode,
  }) async {
    return 'PU-$stateCode-${lgaCode ?? "01"}';
  }

  Future<List<ManagedGeography>> getGeography(
    String level, {
    String? stateCode,
    String? lgaCode,
    String? wardCode,
  }) async {
    return List.unmodifiable(_mockGeography);
  }

  Future<void> createGeography({
    required String level,
    required String code,
    required String name,
    String? stateCode,
    String? lgaCode,
    String? wardCode,
  }) async {
    _mockGeography.add(ManagedGeography({'code': code, 'name': name, 'is_active': true}));
  }

  Future<void> updateGeography({
    required String level,
    required String code,
    required String? name,
    required bool? active,
    String? stateCode,
    String? lgaCode,
    String? wardCode,
  }) async {
    final index = _mockGeography.indexWhere((g) => g.code == code);
    if (index >= 0) {
      final current = _mockGeography[index];
      final map = Map<String, dynamic>.from(current.json);
      if (name != null) map['name'] = name;
      if (active != null) map['is_active'] = active;
      _mockGeography[index] = ManagedGeography(map);
    }
  }

  Future<void> resetPassword(String userId) async {}

  Future<void> setStatus(String userId, bool active) async {}
}
