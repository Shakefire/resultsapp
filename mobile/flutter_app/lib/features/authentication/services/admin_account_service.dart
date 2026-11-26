// lib/features/authentication/services/admin_account_service.dart
// Production account provisioning connecting to Cloudflare Worker & D1 geography/users endpoints

import '../../../core/services/api_client.dart';
import '../models/user_role.dart';

class GeographyOption {
  const GeographyOption({
    required this.code,
    required this.name,
    this.isFromCache = false,
  });

  final String code;
  final String name;
  final bool isFromCache;

  factory GeographyOption.fromJson(
    Map<String, dynamic> json, {
    bool isFromCache = false,
  }) =>
      GeographyOption(
        code: (json['code'] ?? json['state_code'] ?? json['lga_code'] ?? json['ward_code'] ?? '') as String,
        name: (json['name'] ?? json['state_name'] ?? json['lga_name'] ?? json['ward_name'] ?? '') as String,
        isFromCache: isFromCache,
      );
}

class ProvisionedAccount {
  const ProvisionedAccount({
    required this.userId,
    required this.temporaryPassword,
  });

  final String userId;
  final String temporaryPassword;
}

class AdminAccountService {
  AdminAccountService({ApiClient? apiClient})
      : _apiClient = apiClient ?? ApiClient.instance();

  final ApiClient _apiClient;

  Future<List<GeographyOption>> getGeography({
    required String level,
    String? stateCode,
    String? lgaCode,
    String? wardCode,
  }) async {
    try {
      String endpoint;
      if (level == 'states') {
        endpoint = '/api/v2/geography/states';
      } else if (level == 'lgas' && stateCode != null) {
        endpoint = '/api/v2/geography/states/$stateCode/lgas';
      } else if (level == 'wards' && stateCode != null && lgaCode != null) {
        endpoint = '/api/v2/geography/states/$stateCode/lgas/$lgaCode/wards';
      } else if (level == 'polling-units' && stateCode != null && lgaCode != null && wardCode != null) {
        endpoint = '/api/v2/geography/states/$stateCode/lgas/$lgaCode/wards/$wardCode/polling-units';
      } else {
        return const [];
      }

      final res = await _apiClient.get(endpoint);
      final list = (res['data'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map((item) => GeographyOption(
                    code: (item['code'] ?? item['state_code'] ?? item['lga_code'] ?? item['ward_code'] ?? '') as String,
                    name: (item['name'] ?? item['state_name'] ?? item['lga_name'] ?? item['ward_name'] ?? '') as String,
                  ))
              .toList() ??
          [];
      return list;
    } catch (_) {
      return const [];
    }
  }

  Future<ProvisionedAccount> createAccount({
    String? fullName,
    dynamic role,
    String? stateCode,
    String? lgaCode,
    String? wardCode,
    String? pollingUnitCode,
    bool canProvisionUsers = false,
    String? loginId,
    String? displayName,
  }) async {
    String roleStr;
    if (role is UserRole) {
      roleStr = role.code;
    } else {
      final raw = role?.toString().split('.').last.toUpperCase() ?? 'ELECTION_OFFICER';
      if (raw == 'POLLINGUNITSTAFF' || raw == 'POLLING_UNIT_STAFF') {
        roleStr = 'ELECTION_OFFICER';
      } else if (raw == 'WARDADMIN' || raw == 'WARD_ADMIN') {
        roleStr = 'WARD_SUPERVISOR';
      } else {
        roleStr = raw;
      }
    }
    final effectiveLoginId = loginId ?? 'USR-${DateTime.now().millisecondsSinceEpoch % 10000}';

    try {
      final res = await _apiClient.post(
        '/api/v2/admin/users',
        body: {
          'loginId': effectiveLoginId,
          'fullName': fullName ?? displayName ?? effectiveLoginId,
          'role': roleStr,
          if (stateCode != null) 'stateCode': stateCode,
          if (lgaCode != null) 'lgaCode': lgaCode,
          if (wardCode != null) 'wardCode': wardCode,
          if (pollingUnitCode != null) 'pollingUnitCode': pollingUnitCode,
          'canProvisionUsers': canProvisionUsers,
        },
      );

      final data = res['data'] as Map<String, dynamic>?;
      final tempPass = data?['temporaryPassword'] as String?;
      if (tempPass == null || tempPass.isEmpty) {
        throw Exception('Account creation did not return a temporary password');
      }
      return ProvisionedAccount(
        userId: data?['loginId'] as String? ?? effectiveLoginId,
        temporaryPassword: tempPass,
      );
    } catch (e) {
      rethrow;
    }
  }

  Future<void> setProvisioningPermission(String userId, bool canProvision) async {
    await _apiClient.patch(
      '/api/v2/admin/users/$userId/status',
      body: {'canProvisionUsers': canProvision},
    );
  }
}
