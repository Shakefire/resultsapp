// lib/features/authentication/services/admin_account_service.dart
// Local geography options for the account form.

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
        code: (json['code'] ?? '') as String,
        name: (json['name'] ?? '') as String,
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
  AdminAccountService();

  Future<List<GeographyOption>> getGeography({
    required String level,
    String? stateCode,
    String? lgaCode,
    String? wardCode,
  }) async {
    if (level == 'states') {
      return const [
        GeographyOption(code: 'FC', name: 'Federal Capital Territory'),
        GeographyOption(code: 'LA', name: 'Lagos State'),
        GeographyOption(code: 'KN', name: 'Kano State'),
        GeographyOption(code: 'RV', name: 'Rivers State'),
      ];
    }
    if (level == 'lgas') {
      return const [
        GeographyOption(code: 'AMAC', name: 'Abuja Municipal Area Council'),
        GeographyOption(code: 'BWA', name: 'Bwari'),
        GeographyOption(code: 'GWA', name: 'Gwagwalada'),
      ];
    }
    if (level == 'wards') {
      return const [
        GeographyOption(code: 'W01', name: 'Ward 01 - City Centre'),
        GeographyOption(code: 'W02', name: 'Ward 02 - Garki'),
        GeographyOption(code: 'W03', name: 'Ward 03 - Gwarinpa'),
      ];
    }
    return const [
      GeographyOption(code: 'PU001', name: 'PU 001 - Central Primary School'),
      GeographyOption(code: 'PU002', name: 'PU 002 - Community Town Hall'),
      GeographyOption(code: 'PU047', name: 'PU 047 - Gwarinpa Primary School'),
    ];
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
    final generatedId = loginId ?? 'USR-${DateTime.now().millisecondsSinceEpoch % 10000}';
    return ProvisionedAccount(
      userId: generatedId,
      temporaryPassword: 'TempPassword123!',
    );
  }

  Future<void> setProvisioningPermission(String userId, bool canProvision) async {}
}
