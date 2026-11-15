// lib/features/authentication/services/auth_service.dart
import '../models/user_model.dart';

/// Abstract authentication service interface.
abstract class AuthService {
  /// Logs in with userId and password.
  /// Throws [AuthException] on failure.
  Future<UserModel> login({
    required String userId,
    required String password,
  });

  /// Logs out the current session.
  Future<void> logout();

  /// Returns true if a session currently exists.
  Future<bool> isAuthenticated();

  /// Returns the current user model, or null if not authenticated.
  Future<UserModel?> getCurrentUser();

  /// Resets password for the given userId.
  /// Throws [AuthException] on failure.
  Future<void> resetPassword({
    required String userId,
    required String newPassword,
    String? currentPassword,
  });
}

/// Typed exception for authentication errors.
class AuthException implements Exception {
  const AuthException(this.message);
  final String message;

  @override
  String toString() => 'AuthException: $message';
}
