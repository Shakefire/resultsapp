// test/collation_test.dart
// Phase 6 Collation Engine, Hierarchy Models, and UI Tests

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';
import 'package:smart_electoral_results_app/features/authentication/models/user_model.dart';
import 'package:smart_electoral_results_app/features/authentication/models/user_role.dart';
import 'package:smart_electoral_results_app/features/collation/models/collation_models.dart';
import 'package:smart_electoral_results_app/features/collation/services/collation_remote_service.dart';
import 'package:smart_electoral_results_app/features/polling_unit/controllers/polling_unit_dashboard_controller.dart';
import 'package:smart_electoral_results_app/features/polling_unit/models/polling_unit_assignment.dart';
import 'package:smart_electoral_results_app/features/polling_unit/models/result_submission.dart';
import 'package:smart_electoral_results_app/features/polling_unit/presentation/screens/results_tab_screen.dart';
import 'package:smart_electoral_results_app/features/polling_unit/repositories/mock_polling_unit_repository.dart';

class MockCollationService extends CollationRemoteService {
  MockCollationService({this.mockOverview, this.recalculateResult = true});

  final CollationOverview? mockOverview;
  final bool recalculateResult;
  int recalculateCalls = 0;

  @override
  Future<CollationOverview> getOverview({String? token}) async {
    return mockOverview ??
        const CollationOverview(
          scope: CollationScope(
            role: 'SUPER_ADMIN',
            level: 'national',
            entityCode: 'NATIONAL',
            entityName: 'Federation of Nigeria',
          ),
          contests: [
            ContestCollationSummary(
              contestId: 'CONT-PRES-2027',
              contestName: 'Presidential Election 2027',
              electionId: 'ELEC-GEN-2027',
              geographicScope: 'national',
              level: 'national',
              entityCode: 'NATIONAL',
              entityName: 'Federation of Nigeria',
              registeredVoters: 1000,
              accreditedVoters: 600,
              totalValidVotes: 580,
              totalVotesCast: 600,
              totalPollingUnits: 10,
              submittedPollingUnits: 8,
              outstandingPollingUnits: 2,
              coveragePercentage: 80.0,
              partyVotes: [
                PartyVoteTally(
                  partyId: 'party-apc',
                  partyCode: 'APC',
                  partyName: 'All Progressives Congress',
                  candidateName: 'Candidate A',
                  voteCount: 300,
                  percentage: 51.72,
                ),
                PartyVoteTally(
                  partyId: 'party-lp',
                  partyCode: 'LP',
                  partyName: 'Labour Party',
                  candidateName: 'Candidate B',
                  voteCount: 280,
                  percentage: 48.28,
                ),
              ],
              leader: PartyVoteTally(
                partyId: 'party-apc',
                partyCode: 'APC',
                partyName: 'All Progressives Congress',
                candidateName: 'Candidate A',
                voteCount: 300,
                percentage: 51.72,
              ),
              status: 'in_progress',
              activeAnomaliesCount: 2,
            ),
          ],
        );
  }

  @override
  Future<bool> recalculate(String contestId, {String? token}) async {
    recalculateCalls++;
    return recalculateResult;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() {
    sqfliteFfiInit();
    databaseFactory = databaseFactoryFfi;
  });

  group('Phase 6 Collation Models Serialization Tests', () {
    test('PartyVoteTally fromJson and toJson round-trip', () {
      final json = {
        'partyId': 'party-apc',
        'partyCode': 'APC',
        'partyName': 'All Progressives Congress',
        'candidateName': 'Bola Tinubu',
        'voteCount': 500,
        'percentage': 62.5,
      };

      final tally = PartyVoteTally.fromJson(json);
      expect(tally.partyId, 'party-apc');
      expect(tally.partyCode, 'APC');
      expect(tally.voteCount, 500);
      expect(tally.percentage, 62.5);

      final out = tally.toJson();
      expect(out['partyCode'], 'APC');
      expect(out['voteCount'], 500);
    });

    test('ContestCollationSummary accurately computes turnout rate', () {
      const summary = ContestCollationSummary(
        contestId: 'c1',
        contestName: 'Presidential',
        electionId: 'e1',
        geographicScope: 'national',
        level: 'national',
        entityCode: 'NATIONAL',
        entityName: 'Federation of Nigeria',
        registeredVoters: 1000,
        accreditedVoters: 750,
        totalValidVotes: 700,
        totalVotesCast: 750,
        totalPollingUnits: 10,
        submittedPollingUnits: 7,
        outstandingPollingUnits: 3,
        coveragePercentage: 70.0,
        partyVotes: [],
        status: 'in_progress',
      );

      expect(summary.turnoutRate, 75.0);
      expect(summary.outstandingPollingUnits, 3);
      expect(summary.coveragePercentage, 70.0);
    });

    test('CollationAnomaly parses discrepancy fields correctly', () {
      final json = {
        'id': 'anom-1',
        'contestId': 'c1',
        'level': 'station',
        'stateCode': 'FC',
        'lgaCode': '06',
        'wardCode': '01',
        'pollingUnitCode': '001',
        'anomalyType': 'OVER_VOTING',
        'severity': 'CRITICAL',
        'description': 'Over-voting detected at station',
        'isResolved': 0,
      };

      final anomaly = CollationAnomaly.fromJson(json);
      expect(anomaly.id, 'anom-1');
      expect(anomaly.anomalyType, 'OVER_VOTING');
      expect(anomaly.severity, 'CRITICAL');
      expect(anomaly.isResolved, false);
    });
  });

  group('ResultsTabScreen Collation Integration Widget Tests', () {
    late PollingUnitDashboardController controller;
    late MockCollationService mockCollation;

    setUp(() {
      controller = PollingUnitDashboardController(
        repository: MockPollingUnitRepository(
          initialAssignment: const PollingUnitAssignment(
            pollingUnitId: 'PU 0047',
            pollingUnitName: 'Gwarinpa Primary School',
            ward: 'Ward 03',
            lga: 'AMAC',
            state: 'FCT',
            location: 'Abuja',
          ),
          initialResult: ResultSubmission.initial(),
        ),
      );
      mockCollation = MockCollationService();
    });

    testWidgets('renders collation coverage progress and active anomalies alert for Admins',
        (tester) async {
      const adminUser = UserModel(
        id: 'user-state-fct',
        userId: 'admin.fct',
        fullName: 'State Admin FCT',
        role: UserRole.stateAdmin,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ResultsTabScreen(
              controller: controller,
              user: adminUser,
              collationService: mockCollation,
              onSubmitResultPressed: () {},
              onViewSubmissionPressed: () {},
            ),
          ),
        ),
      );

      // Settle async operations in ResultsTabScreen
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 50));

      // Verifies State Collation Title
      expect(find.text('State Collation Center'), findsOneWidget);
      expect(find.text('Collation Coverage'), findsOneWidget);
      expect(find.text('80.0%'), findsOneWidget);
      expect(find.textContaining('8 of 10 Polling Units reported'), findsOneWidget);

      // Verifies Active Anomalies Alert Card
      expect(find.textContaining('2 Anomaly Flag(s) Detected'), findsOneWidget);

      // Verifies Party Vote Distribution
      expect(find.text('APC'), findsOneWidget);
      expect(find.text('LP'), findsOneWidget);
      expect(find.text('Party Vote Share'), findsOneWidget);

      // Verifies Recalculate Button
      expect(find.text('RECALCULATE COLLATION TALLIES'), findsOneWidget);
    });

    testWidgets('Admin clicking recalculate triggers collation recalculation service',
        (tester) async {
      const adminUser = UserModel(
        id: 'user-super-admin',
        userId: 'superadmin',
        fullName: 'Super Administrator',
        role: UserRole.superAdmin,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ResultsTabScreen(
              controller: controller,
              user: adminUser,
              collationService: mockCollation,
              onSubmitResultPressed: () {},
              onViewSubmissionPressed: () {},
            ),
          ),
        ),
      );

      await tester.pump();
      await tester.pump(const Duration(milliseconds: 50));

      // Scroll to find and tap the recalculate button
      final btnFinder = find.text('RECALCULATE COLLATION TALLIES');
      await tester.ensureVisible(btnFinder);
      await tester.tap(btnFinder);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 50));

      expect(mockCollation.recalculateCalls, 1);
    });
  });
}
