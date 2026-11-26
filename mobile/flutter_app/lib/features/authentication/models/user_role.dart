// lib/features/authentication/models/user_role.dart

/// Enum representing all possible user roles in the system.
enum UserRole {
  superAdmin,
  stateAdmin,
  lgaAdmin,
  wardAdmin,
  pollingUnitStaff,
}

/// Extension for human-readable display names and registration eligibility.
extension UserRoleExtension on UserRole {
  /// Clean human-readable name for display in the UI.
  String get displayName {
    switch (this) {
      case UserRole.superAdmin:
        return 'Super Administrator';
      case UserRole.stateAdmin:
        return 'State Administrator';
      case UserRole.lgaAdmin:
        return 'LGA Administrator';
      case UserRole.wardAdmin:
        return 'Ward Supervisor';
      case UserRole.pollingUnitStaff:
        return 'Election Officer';
    }
  }

  /// Whether this role can be selected during public registration.
  /// Super Admin is NEVER available during normal registration.
  bool get isRegisterable {
    return this != UserRole.superAdmin;
  }

  /// Canonical role code matching backend CANONICAL_ROLES.
  String get code {
    switch (this) {
      case UserRole.superAdmin:
        return 'SUPER_ADMIN';
      case UserRole.stateAdmin:
        return 'STATE_ADMIN';
      case UserRole.lgaAdmin:
        return 'LGA_ADMIN';
      case UserRole.wardAdmin:
        return 'WARD_SUPERVISOR';
      case UserRole.pollingUnitStaff:
        return 'ELECTION_OFFICER';
    }
  }

  /// All roles that can be selected during registration.
  static List<UserRole> get registrationRoles =>
      UserRole.values.where((r) => r.isRegisterable).toList();
}
