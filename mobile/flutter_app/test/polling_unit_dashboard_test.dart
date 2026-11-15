// test/polling_unit_dashboard_test.dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:smart_electoral_results_app/core/theme/app_theme.dart';
import 'package:smart_electoral_results_app/features/authentication/controllers/auth_controller.dart';
import 'package:smart_electoral_results_app/features/authentication/services/mock_auth_service.dart';
import 'package:smart_electoral_results_app/features/polling_unit/controllers/polling_unit_dashboard_controller.dart';
import 'package:smart_electoral_results_app/features/polling_unit/models/polling_unit_assignment.dart';
import 'package:smart_electoral_results_app/features/polling_unit/models/result_submission.dart';
import 'package:smart_electoral_results_app/features/polling_unit/repositories/mock_polling_unit_repository.dart';
import 'package:smart_electoral_results_app/features/polling_unit/presentation/screens/polling_unit_dashboard_screen.dart';
import 'package:smart_electoral_results_app/features/polling_unit/presentation/widgets/dashboard_header.dart';

void main() {
  group('DashboardHeader Greeting Logic', () {
    test('dynamic greeting returns appropriate time string', () {
      final greeting = DashboardHeader.getGreeting();
      expect(
        greeting,
        anyOf(['Good morning', 'Good afternoon', 'Good evening']),
      );
    });
  });

  group('ResultStatus Model & Extension (Direct Collation)', () {
    test('notSubmitted has correct titles and actions', () {
      const status = ResultStatus.notSubmitted;
      expect(status.displayTitle, equals('Not submitted'));
      expect(status.actionLabel, equals('START RESULT COLLECTION'));
    });

    test('submitted has direct collation action and title', () {
      const status = ResultStatus.submitted;
      expect(status.displayTitle, equals('Submitted'));
      expect(status.actionLabel, equals('VIEW SUBMISSION'));
    });

    test('verified has view submission action', () {
      const status = ResultStatus.verified;
      expect(status.displayTitle, equals('Verified'));
      expect(status.actionLabel, equals('VIEW SUBMISSION'));
    });
  });

  group('PollingUnitDashboard Widget Tests', () {
    late MockPollingUnitRepository mockRepo;
    late PollingUnitDashboardController dashboardController;
    late AuthController authController;

    setUp(() {
      mockRepo = MockPollingUnitRepository(
        initialAssignment: const PollingUnitAssignment(
          pollingUnitId: 'PU 0047',
          pollingUnitName: 'Gwarinpa Primary School',
          ward: 'Ward 03',
          lga: 'AMAC',
          state: 'FCT',
          location: 'Gwarinpa Primary School, Abuja',
        ),
        initialResult: ResultSubmission.initial(),
      );
      dashboardController = PollingUnitDashboardController(repository: mockRepo);
      authController = AuthController(authService: MockAuthService());
    });

    Widget createWidgetUnderTest() {
      return MaterialApp(
        theme: AppTheme.light,
        home: PollingUnitDashboardScreen(
          authController: authController,
          dashboardController: dashboardController,
        ),
      );
    }

    testWidgets('Renders assignment and not-submitted initial state correctly',
        (WidgetTester tester) async {
      await tester.pumpWidget(createWidgetUnderTest());

      // Initial loading state
      expect(find.byType(CircularProgressIndicator), findsOneWidget);

      // Finish async load
      await tester.pumpAndSettle();

      // Check Assignment section
      expect(find.text('POLLING UNIT'), findsOneWidget);
      expect(find.text('PU 0047'), findsOneWidget);
      expect(find.text('Ward 03 · AMAC'), findsOneWidget);
      expect(find.text('Gwarinpa Primary School'), findsOneWidget);

      // Check Result section (Not submitted)
      expect(find.text('RESULT'), findsOneWidget);
      expect(find.text('Not submitted'), findsNWidgets(2)); // badge + card title
      expect(find.text('START RESULT COLLECTION'), findsOneWidget);

      // Check Bottom Nav tabs (Home, Collection, Submissions, Profile)
      expect(find.text('Home'), findsOneWidget);
      expect(find.text('Collection'), findsOneWidget);
      expect(find.text('Submissions'), findsOneWidget);
      expect(find.text('Profile'), findsOneWidget);
    });

    testWidgets('Updates UI when result is submitted (Direct Collation)',
        (WidgetTester tester) async {
      mockRepo.setResult(ResultSubmission(
        id: 'res_123',
        status: ResultStatus.submitted,
        submittedAt: DateTime(2027, 2, 25, 17, 30),
      ));

      await tester.pumpWidget(createWidgetUnderTest());
      await tester.pumpAndSettle();

      // Check Submitted state under direct collation
      expect(find.text('Submitted'), findsNWidgets(2));
      expect(find.text('VIEW SUBMISSION'), findsOneWidget);
    });

    testWidgets('Updates UI when result is verified',
        (WidgetTester tester) async {
      mockRepo.setResult(const ResultSubmission(
        id: 'res_123',
        status: ResultStatus.verified,
      ));

      await tester.pumpWidget(createWidgetUnderTest());
      await tester.pumpAndSettle();

      // Check Verified state
      expect(find.text('Verified'), findsNWidgets(2));
      expect(find.text('VIEW SUBMISSION'), findsOneWidget);
    });

    testWidgets('Bottom navigation tab switching functions properly',
        (WidgetTester tester) async {
      await tester.pumpWidget(createWidgetUnderTest());
      await tester.pumpAndSettle();

      // Switch to Collection tab
      await tester.tap(find.text('Collection'));
      await tester.pumpAndSettle();
      expect(find.text('Result Collection'), findsOneWidget);

      // Switch to Submissions tab
      await tester.tap(find.text('Submissions'));
      await tester.pumpAndSettle();
      expect(find.text('Station Submissions'), findsOneWidget);

      // Switch to Profile tab
      await tester.tap(find.text('Profile'));
      await tester.pumpAndSettle();
      expect(find.text('LOGOUT'), findsOneWidget);
    });
  });
}
