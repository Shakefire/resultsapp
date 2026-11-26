// lib/features/authentication/services/remote_auth_service.dart
// Production authentication service connecting to Cloudflare Worker & D1 auth endpoints

import 'dart:convert';
import 'package:flutter/foundation.dart';
import '../../../core/services/api_client.dart';
import '../../../core/storage/session_storage.dart';
import '../models/user_model.dart';
import '../models/user_role.dart';
import 'auth_service.dart';

class RemoteAuthService implements AuthService {
  RemoteAuthService({ApiClient? apiClient})
      : _apiClient = apiClient ?? ApiClient.instance();

  final ApiClient _apiClient;
  UserModel? _cachedUser;

  static final RemoteAuthService _instance = RemoteAuthService();
  factory RemoteAuthService.instance() => _instance;

  UserRole? _mapBackendRole(String? roleStr) {
    if (roleStr == null) return null;
    switch (roleStr.toUpperCase()) {
      case 'SUPER_ADMIN':
        return UserRole.superAdmin;
      case 'STATE_ADMIN':
        return UserRole.stateAdmin;
      case 'LGA_ADMIN':
        return UserRole.lgaAdmin;
      case 'WARD_SUPERVISOR':
        return UserRole.wardAdmin;
      case 'ELECTION_OFFICER':
        return UserRole.pollingUnitStaff;
      default:
        return null;
    }
  }

  UserModel _parseUserFromPayload(Map<String, dynamic> data) {
    final userMap = (data['user'] as Map<String, dynamic>?) ?? {};
    final assignments = (data['assignments'] as List<dynamic>?)
            ?.whereType<Map<String, dynamic>>()
            .toList() ??
        [];

    // Select highest active duty assignment
    Map<String, dynamic>? primaryAssignment;
    for (final roleName in [
      'SUPER_ADMIN',
      'STATE_ADMIN',
      'LGA_ADMIN',
      'WARD_SUPERVISOR',
      'ELECTION_OFFICER'
    ]) {
      primaryAssignment = assignments.firstWhere(
        (a) => a['isActive'] == true && a['role'] == roleName,
        orElse: () => <String, dynamic>{},
      );
      if (primaryAssignment.isNotEmpty) break;
    }

    final roleStr = primaryAssignment?['role'] as String? ?? userMap['role'] as String?;
    final role = _mapBackendRole(roleStr);

    final stateCode = primaryAssignment?['stateCode'] as String? ?? userMap['stateCode'] as String?;
    final lgaCode = primaryAssignment?['lgaCode'] as String? ?? userMap['lgaCode'] as String?;
    final wardCode = primaryAssignment?['wardCode'] as String? ?? userMap['wardCode'] as String?;
    final puCode = primaryAssignment?['pollingUnitCode'] as String? ?? userMap['pollingUnitCode'] as String?;

    String? puId;
    if (puCode != null && stateCode != null && lgaCode != null && wardCode != null) {
      puId = '$stateCode-$lgaCode-$wardCode-$puCode';
    } else if (puCode != null) {
      puId = puCode;
    }

    return UserModel(
      id: (userMap['id'] ?? '') as String,
      userId: (userMap['loginId'] ?? userMap['userId'] ?? '') as String,
      fullName: (userMap['fullName'] ?? userMap['displayName'] ?? '') as String,
      role: role,
      stateId: stateCode,
      stateName: stateCode != null ? 'State $stateCode' : null,
      lgaId: lgaCode,
      lgaName: lgaCode != null ? 'LGA $lgaCode' : null,
      wardId: wardCode,
      wardName: wardCode != null ? 'Ward $wardCode' : null,
      pollingUnitId: puId,
      pollingUnitName: puId != null ? 'Polling Unit $puCode' : null,
      mustChangePassword: userMap['mustChangePassword'] == true || userMap['must_change_password'] == 1,
      canProvisionUsers: userMap['canProvisionUsers'] == true || userMap['can_provision_users'] == 1,
    );
  }

  @override
  Future<UserModel> login({
    required String userId,
    required String password,
  }) async {
    try {
      final res = await _apiClient.post(
        '/api/v2/auth/login',
        body: {
          'loginId': userId.trim(),
          'password': password,
        },
      );

      final data = res['data'] as Map<String, dynamic>?;
      if (data == null || data['token'] == null) {
        throw const AuthException('Invalid response structure received from authentication server.');
      }

      final user = _parseUserFromPayload(data);
      _cachedUser = user;

      // Securely persist token and user details to hardware keystore
      await writeSessionStorage(
        jsonEncode({
          'token': data['token'],
          'user': data['user'],
          'assignments': data['assignments'],
          'loginTimestamp': DateTime.now().toIso8601String(),
        }),
      );

      return user;
    } on ApiException catch (e) {
      if (e.statusCode == 401) {
        throw const AuthException('Invalid User ID or Password.');
      } else if (e.statusCode == 403) {
        throw const AuthException('Your account has been suspended or deactivated. Contact your supervisor.');
      } else if (e.statusCode == 429) {
        throw const AuthException('Too many failed attempts. Please wait 60 seconds before retrying.');
      }
      throw AuthException(e.message);
    } catch (e) {
      throw AuthException('Network authentication error: $e');
    }
  }

  @override
  Future<void> logout() async {
    try {
      await _apiClient.post('/api/v2/auth/logout');
    } catch (e) {
      debugPrint('[RemoteAuthService] Backend logout notice failed: $e');
    } finally {
      _cachedUser = null;
      await deleteSessionStorage();
    }
  }

  @override
  Future<bool> isAuthenticated() async {
    final user = await getCurrentUser();
    return user != null;
  }

  @override
  Future<UserModel?> getCurrentUser() async {
    if (_cachedUser != null) {
      return _cachedUser;
    }

    final rawSession = await readSessionStorage();
    if (rawSession == null || rawSession.isEmpty) {
      return null;
    }

    try {
      final sessionData = jsonDecode(rawSession) as Map<String, dynamic>;
      final localUser = _parseUserFromPayload(sessionData);

      // Verify active session with backend D1/KV
      try {
        final res = await _apiClient.get(
          '/api/v2/auth/me',
          timeout: const Duration(seconds: 4),
        );
        final freshData = res['data'] as Map<String, dynamic>?;
        if (freshData != null) {
          final validatedUser = _parseUserFromPayload(freshData);
          _cachedUser = validatedUser;
          return validatedUser;
        }
      } on ApiException catch (e) {
        if (e.statusCode == 401 || e.statusCode == 403) {
          // Server revoked session or disabled account — purge local storage
          await deleteSessionStorage();
          _cachedUser = null;
          return null;
        }
      }

      // If network unreachable, return cached local session for offline resilience
      _cachedUser = localUser;
      return localUser;
    } catch (e) {
      await deleteSessionStorage();
      return null;
    }
  }

  @override
  Future<void> resetPassword({
    required String userId,
    required String newPassword,
    String? currentPassword,
  }) async {
    try {
      await _apiClient.post(
        '/api/v2/auth/reset-password',
        body: {
          'loginId': userId.trim(),
          'newPassword': newPassword,
          if (currentPassword != null) 'currentPassword': currentPassword,
        },
      );
    } on ApiException catch (e) {
      throw AuthException(e.message);
    } catch (e) {
      throw AuthException('Failed to update password: $e');
    }
  }
}
