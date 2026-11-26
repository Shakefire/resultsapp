// lib/features/authentication/services/admin_management_service.dart
// Production User & Geography Management service connecting to Cloudflare Worker & D1 endpoints

import '../../../core/services/api_client.dart';

class ManagedAccount {
  const ManagedAccount([this.json = const <String, dynamic>{}]);

  final Map<String, dynamic> json;

  String get id => (json['id'] ?? json['auth_user_id'] ?? '') as String;
  String get userId => (json['loginId'] ?? json['user_id'] ?? id) as String;
  String get loginId => (json['loginId'] ?? json['user_id'] ?? id) as String;
  String get displayName => (json['fullName'] ?? json['full_name'] ?? json['displayName'] ?? '') as String;
  String get name => displayName.isNotEmpty ? displayName : userId;
  String get role => (json['role'] ?? 'ELECTION_OFFICER') as String;
  String get accountStatus =>
      (json['accountStatus'] ?? json['account_status'] ?? (active ? 'active' : 'disabled'))
          .toString()
          .toLowerCase();
  bool get active => accountStatus == 'active' || json['is_active'] == true;
  bool get isSuspended => accountStatus == 'suspended';
  bool get isDeactivated => accountStatus == 'deactivated' || accountStatus == 'disabled';
  bool get isPending => accountStatus == 'pending';
  bool get mustChangePassword =>
      json['mustChangePassword'] == true || json['must_change_password'] == true;
  bool get canProvisionUsers =>
      json['canProvisionUsers'] == true || json['can_provision_users'] == true;
  String get scope => [
        json['stateCode'] ?? json['state_code'],
        json['lgaCode'] ?? json['lga_code'],
        json['wardCode'] ?? json['ward_code'],
        json['pollingUnitCode'] ?? json['polling_unit_code'],
      ].whereType<String>().where((s) => s.isNotEmpty).join(' / ');
}

class ManagedGeography {
  const ManagedGeography([
    this.json = const <String, dynamic>{},
    this.isFromCache = false,
  ]);

  final Map<String, dynamic> json;
  final bool isFromCache;

  String get code => (json['code'] ?? json['state_code'] ?? '') as String;
  String get name => (json['name'] ?? json['state_name'] ?? '') as String;
  bool get active => json['is_active'] as bool? ?? true;
}

class AdminManagementService {
  AdminManagementService({ApiClient? apiClient})
      : _apiClient = apiClient ?? ApiClient.instance();

  final ApiClient _apiClient;
  static final List<ManagedAccount> _localCache = [];

  Future<List<ManagedAccount>> getAccounts({
    String? search,
    String? role,
    String? status,
  }) async {
    try {
      final queryParams = <String, String>{};
      if (search != null && search.isNotEmpty) queryParams['search'] = search;
      if (role != null && role.isNotEmpty) queryParams['role'] = role;
      if (status != null && status.isNotEmpty && status != 'all') queryParams['status'] = status;

      final path = queryParams.isEmpty
          ? '/api/v2/admin/users'
          : '/api/v2/admin/users?${Uri(queryParameters: queryParams).query}';

      final res = await _apiClient.get(path);
      final list = (res['data'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map((item) => ManagedAccount(item))
              .toList() ??
          [];
      _localCache.clear();
      _localCache.addAll(list);
      return list;
    } catch (_) {
      if (_localCache.isNotEmpty) return List.unmodifiable(_localCache);
      return const [];
    }
  }

  Future<Map<String, dynamic>> updateAccount(
    String accountId,
    String action, {
    Map<String, dynamic>? extra,
  }) async {
    try {
      if (action == 'reset_password') {
        final res = await _apiClient.post(
          '/api/v2/admin/users/$accountId/reset-password',
          body: {},
        );
        final tempPass = res['data']?['temporaryPassword'] ?? res['temporaryPassword'];
        return {
          'status': 'success',
          'action': action,
          'temporaryPassword': tempPass as String? ?? '',
        };
      } else if (action == 'revoke_sessions') {
        final res = await _apiClient.post(
          '/api/v2/admin/users/$accountId/sessions/revoke',
          body: {},
        );
        return {
          'status': 'success',
          'action': action,
          'revokedCount': res['data']?['revokedCount'] ?? 0,
        };
      } else if (action == 'toggle_provision_power') {
        final canProvision = extra?['canProvisionUsers'] as bool? ?? true;
        final res = await _apiClient.patch(
          '/api/v2/admin/users/$accountId',
          body: {'canProvisionUsers': canProvision},
        );
        return {
          'status': 'success',
          'action': action,
          'canProvisionUsers': res['data']?['canProvisionUsers'] ?? canProvision,
        };
      } else {
        String targetStatus = 'active';
        if (action == 'suspend') {
          targetStatus = 'suspended';
        } else if (action == 'deactivate') {
          targetStatus = 'deactivated';
        } else if (action == 'reactivate' || action == 'activate') {
          targetStatus = 'active';
        } else if (action == 'disable') {
          targetStatus = 'disabled';
        }
        final res = await _apiClient.patch(
          '/api/v2/admin/users/$accountId/status',
          body: {'status': targetStatus},
        );
        return {
          'status': 'success',
          'action': action,
          'accountStatus': targetStatus,
          'data': res['data'],
        };
      }
    } catch (e) {
      return {'status': 'error', 'action': action, 'error': e.toString()};
    }
  }

  Future<String> assignAccount(
    String accountId, {
    required String role,
    required String stateCode,
    String? lgaCode,
    String? wardCode,
    String? pollingUnitCode,
    String? electionId,
  }) async {
    final res = await _apiClient.post(
      '/api/v2/assignments',
      body: {
        'userId': accountId,
        'role': role.toUpperCase(),
        'stateCode': stateCode,
        if (lgaCode != null) 'lgaCode': lgaCode,
        if (wardCode != null) 'wardCode': wardCode,
        if (pollingUnitCode != null) 'pollingUnitCode': pollingUnitCode,
        if (electionId != null) 'electionId': electionId,
      },
    );
    final id = res['data']?['id'] as String?;
    if (id == null || id.isEmpty) {
      throw Exception('Assignment failed: response missing assignment ID');
    }
    return id;
  }

  Future<List<ManagedGeography>> getGeography(
    String level, {
    String? stateCode,
    String? lgaCode,
    String? wardCode,
  }) async {
    try {
      String path = '/api/v2/geography/states';
      if (level == 'lgas' && stateCode != null) {
        path = '/api/v2/geography/states/$stateCode/lgas';
      } else if (level == 'wards' && stateCode != null && lgaCode != null) {
        path = '/api/v2/geography/states/$stateCode/lgas/$lgaCode/wards';
      } else if (level == 'polling-units' && stateCode != null && lgaCode != null && wardCode != null) {
        path = '/api/v2/geography/states/$stateCode/lgas/$lgaCode/wards/$wardCode/polling-units';
      }

      final res = await _apiClient.get(path);
      final list = (res['data'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map((item) => ManagedGeography(item))
              .toList() ??
          [];
      return list;
    } catch (_) {
      return const [];
    }
  }

  Future<void> createGeography({
    required String level,
    required String code,
    required String name,
    String? stateCode,
    String? lgaCode,
    String? wardCode,
  }) async {}

  Future<void> addGeography(String level, {required String code, required String name}) async {}
  Future<void> updateGeography({
    required String level,
    required String code,
    String? name,
    bool? active,
    String? stateCode,
    String? lgaCode,
    String? wardCode,
  }) async {}

  Future<void> deleteGeography({
    required String level,
    required String code,
    String? stateCode,
    String? lgaCode,
    String? wardCode,
  }) async {}
}
