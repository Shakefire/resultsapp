// test/mocks/mock_auth_service.dart
// Test double strictly used for deterministic unit tests, isolated from runtime builds
import 'package:smart_electoral_results_app/features/authentication/models/user_model.dart';
import 'package:smart_electoral_results_app/features/authentication/models/user_role.dart';
import 'package:smart_electoral_results_app/features/authentication/services/auth_service.dart';

class MockAuthService implements AuthService {
  MockAuthService._() {
    _claimedAccounts['ers-0001'] = _ClaimedAccount(
      user: const UserModel(id: 'usr_1', userId: 'ERS-0001', fullName: 'Adaeze Okafor', role: UserRole.pollingUnitStaff),
      password: 'password123',
    );
    _claimedAccounts['ers-0002'] = _ClaimedAccount(
      user: const UserModel(id: 'usr_2', userId: 'ERS-0002', fullName: 'Emeka Chukwuemeka', role: UserRole.pollingUnitStaff),
      password: 'password123',
    );
    _claimedAccounts['ers-0003'] = _ClaimedAccount(
      user: const UserModel(id: 'usr_3', userId: 'ERS-0003', fullName: 'Fatima Bello', role: UserRole.pollingUnitStaff),
      password: 'secret123!',
    );
    _claimedAccounts['sa-hq'] = _ClaimedAccount(
      user: const UserModel(id: 'usr_hq', userId: 'SA-HQ', fullName: 'National Admin', role: UserRole.superAdmin),
      password: 'Password1!',
    );
    _claimedAccounts['sa-001'] = _ClaimedAccount(
      user: const UserModel(id: 'usr_sa1', userId: 'SA-001', fullName: 'Super Administrator', role: UserRole.superAdmin),
      password: 'Admin1234!',
    );
    _claimedAccounts['pu-lag-age-w01-u001'] = _ClaimedAccount(
      user: const UserModel(
        id: 'usr_pu1',
        userId: 'PU-LAG-AGE-W01-U001',
        fullName: 'Polling Unit Staff',
        role: UserRole.pollingUnitStaff,
        pollingUnitId: 'PU-LAG-AGE-W01-U001',
        pollingUnitName: 'Agege Central Primary School',
        wardName: 'Ward 01',
        lgaName: 'Agege',
        stateName: 'Lagos',
      ),
      password: 'Field1234!',
    );
    _claimedAccounts['wa-lag-age-w01'] = _ClaimedAccount(
      user: const UserModel(
        id: 'usr_wa1',
        userId: 'WA-LAG-AGE-W01',
        fullName: 'Ward Collation Officer',
        role: UserRole.wardAdmin,
        wardName: 'Ward 01',
        lgaName: 'Agege',
        stateName: 'Lagos',
      ),
      password: 'Admin1234!',
    );
    _claimedAccounts['la-lag-age'] = _ClaimedAccount(
      user: const UserModel(
        id: 'usr_la1',
        userId: 'LA-LAG-AGE',
        fullName: 'LGA Collation Officer',
        role: UserRole.lgaAdmin,
        lgaName: 'Agege',
        stateName: 'Lagos',
      ),
      password: 'Admin1234!',
    );
    _claimedAccounts['sta-lag'] = _ClaimedAccount(
      user: const UserModel(
        id: 'usr_sta1',
        userId: 'STA-LAG',
        fullName: 'State Collation Officer',
        role: UserRole.stateAdmin,
        stateName: 'Lagos',
      ),
      password: 'Admin1234!',
    );
  }

  static final MockAuthService _instance = MockAuthService._();
  factory MockAuthService() => _instance;

  final Map<String, _ClaimedAccount> _claimedAccounts = {};
  UserModel? _currentUser;

  int get rosterCount => _claimedAccounts.length;

  Future<void> _authDelay() async {
    await Future.delayed(const Duration(milliseconds: 10));
  }

  @override
  Future<UserModel> login({
    required String userId,
    required String password,
  }) async {
    await _authDelay();

    final key = userId.trim().toLowerCase();
    final account = _claimedAccounts[key];

    if (account == null || account.password != password) {
      throw const AuthException('Invalid User ID or password.');
    }

    final userWithRole = account.user.copyWith(
      role: account.user.role ?? _determineRole(key),
      pollingUnitId: account.user.pollingUnitId ?? 'PU 0047',
      pollingUnitName: account.user.pollingUnitName ?? 'Gwarinpa Primary School',
      wardName: account.user.wardName ?? 'Ward 03',
      lgaName: account.user.lgaName ?? 'AMAC',
      stateName: account.user.stateName ?? 'FCT',
    );

    _currentUser = userWithRole;
    return userWithRole;
  }

  UserRole _determineRole(String key) {
    if (key.startsWith('admin-')) {
      return UserRole.stateAdmin;
    } else if (key.startsWith('lga-')) {
      return UserRole.lgaAdmin;
    } else if (key.startsWith('ward-')) {
      return UserRole.wardAdmin;
    }
    return UserRole.pollingUnitStaff;
  }

  @override
  Future<void> logout() async {
    await Future.delayed(const Duration(milliseconds: 10));
    _currentUser = null;
  }

  @override
  Future<bool> isAuthenticated() async => _currentUser != null;

  @override
  Future<UserModel?> getCurrentUser() async => _currentUser;

  @override
  Future<void> resetPassword({
    required String userId,
    required String newPassword,
    String? currentPassword,
  }) async {
    await _authDelay();

    final key = userId.trim().toLowerCase();
    final account = _claimedAccounts[key];

    if (account == null) {
      throw const AuthException(
        'This User ID has not been registered. Please register first.',
      );
    }

    if (currentPassword != null && account.password != currentPassword) {
      throw const AuthException('Current password does not match.');
    }

    _claimedAccounts[key] = _ClaimedAccount(
      user: account.user,
      password: newPassword,
    );
  }

  void seedAccount(UserModel user, String password) {
    _claimedAccounts[user.userId.trim().toLowerCase()] = _ClaimedAccount(
      user: user,
      password: password,
    );
  }

  void clearSession() {
    _currentUser = null;
  }
}

class _ClaimedAccount {
  const _ClaimedAccount({required this.user, required this.password});
  final UserModel user;
  final String password;
}
