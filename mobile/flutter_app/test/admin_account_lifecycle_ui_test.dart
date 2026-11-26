// test/admin_account_lifecycle_ui_test.dart
// Verification of Account Provisioning & Lifecycle Management UI Screens

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:smart_electoral_results_app/features/authentication/models/user_model.dart';
import 'package:smart_electoral_results_app/features/authentication/models/user_role.dart';
import 'package:smart_electoral_results_app/features/authentication/presentation/screens/admin_management_screen.dart';
import 'package:smart_electoral_results_app/features/authentication/presentation/screens/admin_account_provision_screen.dart';
import 'package:smart_electoral_results_app/features/authentication/presentation/screens/forgot_password_screen.dart';
import 'package:smart_electoral_results_app/features/authentication/services/admin_management_service.dart';
import 'package:smart_electoral_results_app/features/authentication/services/admin_account_service.dart';

class MockAdminManagementService extends AdminManagementService {
  MockAdminManagementService({this.mockAccounts = const []});

  final List<ManagedAccount> mockAccounts;

  @override
  Future<List<ManagedAccount>> getAccounts({String? search, String? role, String? status}) async {
    return mockAccounts;
  }

  @override
  Future<Map<String, dynamic>> updateAccount(String accountId, String action, {Map<String, dynamic>? extra}) async {
    if (action == 'reset_password') {
      return {'status': 'success', 'temporaryPassword': 'MockTempPass123!'};
    }
    if (action == 'revoke_sessions') {
      return {'status': 'success', 'revokedCount': 2};
    }
    return {'status': 'success', 'accountStatus': action == 'suspend' ? 'suspended' : 'active'};
  }
}

class MockAdminAccountService extends AdminAccountService {
  @override
  Future<List<GeographyOption>> getGeography({
    required String level,
    String? stateCode,
    String? lgaCode,
    String? wardCode,
  }) async {
    if (level == 'states') {
      return const [GeographyOption(code: 'LA', name: 'Lagos State')];
    }
    if (level == 'lgas') {
      return const [GeographyOption(code: '08', name: 'Ikeja')];
    }
    if (level == 'wards') {
      return const [GeographyOption(code: '01', name: 'Alausa')];
    }
    if (level == 'polling_units') {
      return const [GeographyOption(code: '001', name: 'Secretariat Gate')];
    }
    return const [];
  }

  @override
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
    return ProvisionedAccount(
      userId: loginId ?? 'usr-test-999',
      temporaryPassword: 'GeneratedSecure123!',
    );
  }
}

void main() {
  const superAdminUser = UserModel(
    id: 'user-super-admin-01',
    userId: 'admin.super',
    fullName: 'Super Administrator',
    role: UserRole.superAdmin,
    canProvisionUsers: true,
  );

  final testAccounts = [
    const ManagedAccount({
      'id': 'usr-1',
      'loginId': 'officer.ikeja.01',
      'fullName': 'Babajide Cole',
      'role': 'ELECTION_OFFICER',
      'accountStatus': 'active',
      'stateCode': 'LA',
      'lgaCode': '08',
    }),
    const ManagedAccount({
      'id': 'usr-2',
      'loginId': 'officer.ikeja.02',
      'fullName': 'Chioma Okafor',
      'role': 'ELECTION_OFFICER',
      'accountStatus': 'suspended',
      'stateCode': 'LA',
      'lgaCode': '08',
    }),
  ];

  group('AdminManagementScreen UI Tests', () {
    testWidgets('renders search bar, status filter chips, and badges', (tester) async {
      final mockService = MockAdminManagementService(mockAccounts: testAccounts);

      await tester.pumpWidget(
        MaterialApp(
          home: AdminManagementScreen(
            service: mockService,
            actingUser: superAdminUser,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Verify search input is present
      expect(find.byType(TextField), findsOneWidget);
      expect(find.text('Search by User ID, Name, or Jurisdiction...'), findsOneWidget);

      // Verify status filter chips are present
      expect(find.text('All'), findsOneWidget);
      expect(find.text('Active'), findsOneWidget);
      expect(find.text('Suspended'), findsOneWidget);
      expect(find.text('Deactivated'), findsOneWidget);
      expect(find.text('Pending'), findsOneWidget);

      // Verify badges and accounts rendered
      expect(find.textContaining('Babajide Cole'), findsOneWidget);
      expect(find.textContaining('Chioma Okafor'), findsOneWidget);
      expect(find.text('ACTIVE'), findsOneWidget);
      expect(find.text('SUSPENDED'), findsOneWidget);

      // Filter by searching for "Chioma"
      await tester.enterText(find.byType(TextField), 'Chioma');
      await tester.pumpAndSettle();

      expect(find.textContaining('Chioma Okafor'), findsOneWidget);
      expect(find.textContaining('Babajide Cole'), findsNothing);
    });

    testWidgets('shows action popup menu with temporary password and session revocation options', (tester) async {
      final mockService = MockAdminManagementService(mockAccounts: testAccounts);

      await tester.pumpWidget(
        MaterialApp(
          home: AdminManagementScreen(
            service: mockService,
            actingUser: superAdminUser,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Open popup menu on first account
      final popupFinder = find.byType(PopupMenuButton<String>).first;
      await tester.tap(popupFinder);
      await tester.pumpAndSettle();

      expect(find.text('Issue temporary password'), findsOneWidget);
      expect(find.text('Suspend account'), findsOneWidget);
      expect(find.text('Revoke all device sessions'), findsOneWidget);
    });
  });

  group('AdminAccountProvisionScreen UI Tests', () {
    testWidgets('renders User ID input and excludes SUPER_ADMIN role', (tester) async {
      final mockAccountService = MockAdminAccountService();

      await tester.pumpWidget(
        MaterialApp(
          home: AdminAccountProvisionScreen(
            service: mockAccountService,
            actingUser: superAdminUser,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Verify User ID input
      expect(find.text('User ID / Login ID (Optional)'), findsOneWidget);

      // Verify Full name input
      expect(find.text('Full name'), findsOneWidget);

      // Verify role dropdown does not contain Super Admin
      final dropdownFinder = find.byType(DropdownButtonFormField<UserRole>);
      expect(dropdownFinder, findsOneWidget);
      await tester.tap(dropdownFinder);
      await tester.pumpAndSettle();

      expect(find.text('Super Administrator'), findsNothing); // Strictly excluded
      expect(find.text('State Administrator'), findsOneWidget);
      expect(find.text('LGA Administrator'), findsOneWidget);
    });
  });

  group('ForgotPasswordScreen UI Tests', () {
    testWidgets('displays administrator-controlled recovery policy dialog upon submit', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: ForgotPasswordScreen(),
        ),
      );
      await tester.pumpAndSettle();

      // Enter User ID
      await tester.enterText(find.byType(TextFormField), 'po.amac.01');
      await tester.pumpAndSettle();

      // Tap View Instructions
      await tester.tap(find.text('VIEW INSTRUCTIONS'));
      await tester.pumpAndSettle();

      // Verify Administrator-Controlled Password Recovery dialog appears
      expect(find.text('Administrator-Controlled Password Recovery'), findsOneWidget);
      expect(find.textContaining('public password self-reset is disabled'), findsOneWidget);
      expect(find.text('Understood'), findsOneWidget);
    });
  });
}
