// test/dynamic_parties_and_math_validation_test.dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:smart_electoral_results_app/features/parties/models/political_party.dart';
import 'package:smart_electoral_results_app/features/parties/services/party_service.dart';
import 'package:smart_electoral_results_app/features/parties/services/admin_party_service.dart';
import 'package:smart_electoral_results_app/features/result_submission/models/result_figures.dart';
import 'package:smart_electoral_results_app/features/result_submission/models/submission_state.dart';
import 'package:smart_electoral_results_app/features/result_submission/services/local_draft_storage_service.dart';
import 'package:smart_electoral_results_app/features/result_submission/controllers/result_submission_controller.dart';
import 'package:smart_electoral_results_app/features/result_submission/services/ec8a_math_validation_engine.dart';
import 'package:smart_electoral_results_app/features/result_submission/presentation/screens/result_figures_screen.dart';
import 'package:smart_electoral_results_app/features/polling_unit/repositories/mock_polling_unit_repository.dart';

LocalPartyCatalog demoCatalog() => LocalPartyCatalog([
  const PoliticalParty(
    id: 'party-apc',
    code: 'APC',
    name: 'All Progressives Congress',
    registrationCode: 'INEC/PP/008',
    displayOrder: 1,
  ),
  const PoliticalParty(
    id: 'party-pdp',
    code: 'PDP',
    name: 'Peoples Democratic Party',
    registrationCode: 'INEC/PP/014',
    displayOrder: 2,
  ),
  const PoliticalParty(
    id: 'party-lp',
    code: 'LP',
    name: 'Labour Party',
    registrationCode: 'INEC/PP/011',
    displayOrder: 3,
  ),
]);

class MockDraftStorageService extends LocalDraftStorageService {
  @override
  Future<ResultSubmissionDraft?> loadDraft(String pollingUnitId, [String? electionId]) async => null;

  @override
  Future<void> saveDraft(ResultSubmissionDraft draft) async {}
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. DYNAMIC POLITICAL PARTY MANAGEMENT TESTS
  // ═══════════════════════════════════════════════════════════════════════════
  group('Dynamic Political Party Management', () {
    late LocalPartyCatalog catalog;
    late AdminPartyService adminService;
    late PartyService partyService;

    setUp(() {
      catalog = demoCatalog();
      adminService = AdminPartyService(catalog: catalog);
      partyService = PartyService(catalog: catalog, enablePersistence: false);
      PartyService.clearCache();
    });

    test('fetches dynamic parties from backend and orders them canonically', () async {
      final parties = await partyService.getPartiesForElection('ELEC-PRES-2027');

      expect(parties.length, equals(3));
      expect(parties[0].code, equals('APC'));
      expect(parties[1].code, equals('PDP'));
      expect(parties[2].code, equals('LP'));
    });

    test('admin creates a new political party and it dynamically becomes available', () async {
      final created = await adminService.createParty(
        code: 'NNPP',
        name: 'New Nigeria Peoples Party',
        registrationCode: 'INEC/PP/012',
      );

      expect(created.code, equals('NNPP'));
      expect(created.id, equals('party-nnpp'));

      // Re-fetch via party service
      final parties = await partyService.getPartiesForElection('ELEC-PRES-2027', forceRefresh: true);
      expect(parties.any((p) => p.code == 'NNPP'), isTrue);
    });

    test('admin deactivates a party without deleting its record', () async {
      await adminService.togglePartyActive('party-lp', false);

      final activeParties = await partyService.getPartiesForElection('ELEC-PRES-2027', forceRefresh: true);
      expect(activeParties.any((p) => p.id == 'party-lp'), isFalse);

      // Super admin can still view the deactivated party
      final allParties = await adminService.listParties(includeInactive: true);
      final lp = allParties.firstWhere((p) => p.id == 'party-lp');
      expect(lp.isActive, isFalse);
    });

    test('historical election results preserve original party IDs even when party is deactivated', () {
      final historicalFigures = ResultFigures(
        registeredVoters: 500,
        accreditedVoters: 300,
        partyVotes: {
          'party-apc': 150,
          'party-lp': 100, // Deactivated party
          'party-pdp': 40,
        },
        rejectedVotes: 10,
      );

      final jsonMap = historicalFigures.toJson();
      final restored = ResultFigures.fromJson(jsonMap);

      expect(restored.partyVotes['party-lp'], equals(100));
      expect(restored.totalValidVotes, equals(290));
      expect(restored.totalVotesCast, equals(300));
    });

    test('preserves existing entered draft values when party list changes', () {
      final initialDraftFigures = ResultFigures(
        accreditedVoters: 250,
        partyVotes: {'party-apc': 120, 'party-pdp': 80},
        rejectedVotes: 5,
      );

      // Add a third party to the draft
      final updatedFigures = initialDraftFigures.copyWith(
        partyVotes: {
          ...initialDraftFigures.partyVotes,
          'party-nnpp': 35,
        },
      );

      expect(updatedFigures.partyVotes['party-apc'], equals(120));
      expect(updatedFigures.partyVotes['party-pdp'], equals(80));
      expect(updatedFigures.partyVotes['party-nnpp'], equals(35));
      expect(updatedFigures.totalValidVotes, equals(235));
      expect(updatedFigures.totalVotesCast, equals(240));
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. REAL-TIME EC8A MATHEMATICAL VALIDATION ENGINE TESTS
  // ═══════════════════════════════════════════════════════════════════════════
  group('EC8AMathValidationEngine', () {
    test('correctly calculates total valid votes across variable dynamic parties', () {
      final report = EC8AMathValidationEngine.validate(
        accreditedVoters: 400,
        partyVotes: {
          'party-1': 100,
          'party-2': 150,
          'party-3': 75,
          'party-4': 25,
          'party-5': 30,
        },
        rejectedBallots: 10,
      );

      expect(report.totalValidVotes, equals(380));
      expect(report.totalVotesCast, equals(390));
      expect(report.isOverVoting, isFalse);
      expect(report.isValid, isTrue);
      expect(report.primarySeverity, equals(EC8AValidationSeverity.passed));
    });

    test('detects over-voting and outputs exact discrepancy', () {
      final report = EC8AMathValidationEngine.validate(
        accreditedVoters: 200,
        partyVotes: {
          'party-apc': 120,
          'party-pdp': 85,
        }, // 205 valid votes + 5 rejected = 210 cast > 200 accredited (discrepancy: 10)
        rejectedBallots: 5,
      );

      expect(report.totalValidVotes, equals(205));
      expect(report.totalVotesCast, equals(210));
      expect(report.isOverVoting, isTrue);
      expect(report.overVotingDiscrepancy, equals(10));
      expect(report.isValid, isFalse);
      expect(report.primarySeverity, equals(EC8AValidationSeverity.error));

      final overVotingMsg = report.messages.firstWhere((m) => m.title == 'Over-voting detected');
      expect(overVotingMsg.description, contains('Total votes cast exceed accredited voters by 10.'));
    });

    test('flags incomplete submissions with amber warning when party entries are empty', () {
      final report = EC8AMathValidationEngine.validate(
        accreditedVoters: 300,
        partyVotes: {
          'party-apc': 120,
          'party-pdp': null, // Missing input
          'party-lp': 50,
        },
        rejectedBallots: 5,
      );

      expect(report.isValid, isFalse);
      expect(report.primarySeverity, equals(EC8AValidationSeverity.incomplete));
      final incompleteMsg = report.messages.firstWhere((m) => m.title == 'Incomplete entry');
      expect(incompleteMsg.description, contains('Enter the votes recorded for all required political parties.'));
    });

    test('rejects negative vote entries with error severity', () {
      final report = EC8AMathValidationEngine.validate(
        accreditedVoters: 300,
        partyVotes: {
          'party-apc': -10,
          'party-pdp': 50,
        },
        rejectedBallots: 0,
      );

      expect(report.isValid, isFalse);
      expect(report.primarySeverity, equals(EC8AValidationSeverity.error));
      expect(report.messages.any((m) => m.title == 'Negative vote values'), isTrue);
    });

    test('handles zero votes correctly without treating them as missing', () {
      final report = EC8AMathValidationEngine.validate(
        accreditedVoters: 100,
        partyVotes: {
          'party-apc': 70,
          'party-pdp': 30,
          'party-zlp': 0, // Legitimate zero votes
        },
        rejectedBallots: 0,
      );

      expect(report.totalValidVotes, equals(100));
      expect(report.totalVotesCast, equals(100));
      expect(report.isValid, isTrue);
      expect(report.primarySeverity, equals(EC8AValidationSeverity.passed));
    });

    test('validates ballot paper reconciliation when issued and unused counts are supplied', () {
      // 500 issued = 450 used (430 valid + 20 rejected) + 50 unused -> BALANCED
      final balancedReport = EC8AMathValidationEngine.validate(
        accreditedVoters: 450,
        partyVotes: {'party-apc': 250, 'party-pdp': 180},
        rejectedBallots: 20,
        ballotsIssued: 500,
        ballotsUnused: 50,
      );
      expect(balancedReport.isValid, isTrue);

      // 500 issued != 450 used + 40 unused (diff of 10) -> DISCREPANCY
      final discrepancyReport = EC8AMathValidationEngine.validate(
        accreditedVoters: 450,
        partyVotes: {'party-apc': 250, 'party-pdp': 180},
        rejectedBallots: 20,
        ballotsIssued: 500,
        ballotsUnused: 40,
      );
      expect(discrepancyReport.isValid, isFalse);
      expect(discrepancyReport.messages.any((m) => m.title == 'Ballot Paper Discrepancy'), isTrue);
    });

    test('handles integer bounds safely without overflow', () {
      final report = EC8AMathValidationEngine.validate(
        accreditedVoters: 1000000,
        partyVotes: {
          'party-1': 500000,
          'party-2': 499990,
        },
        rejectedBallots: 10,
      );

      expect(report.totalValidVotes, equals(999990));
      expect(report.totalVotesCast, equals(1000000));
      expect(report.isValid, isTrue);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. UI RENDERING & SUBMIT-TRIGGERED VALIDATION TESTS
  // ═══════════════════════════════════════════════════════════════════════════
  group('EC8A Interface UI Rendering', () {
    testWidgets('renders dynamic political parties in neutral layout matching Form EC8A specification', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      final partyService = PartyService(catalog: demoCatalog(), enablePersistence: false);
      final controller = ResultSubmissionController(
        pollingUnitId: 'PU-LAG-001',
        repository: MockPollingUnitRepository(),
        partyService: partyService,
        draftStorage: MockDraftStorageService(),
      );
      await controller.initialize();

      await tester.pumpWidget(
        MaterialApp(
          home: ResultFiguresScreen(
            controller: controller,
            partyService: partyService,
            onNextStep: () {},
          ),
        ),
      );

      // Pump to resolve async loadDynamicParties
      await tester.pumpAndSettle();

      // Verify header sections
      expect(find.text('VOTER STATISTICS'), findsOneWidget);
      expect(find.text('REGISTERED VOTERS'), findsOneWidget);
      expect(find.text('ACCREDITED VOTERS'), findsOneWidget);
      expect(find.text('PARTY SCORES'), findsOneWidget);

      // Verify dynamically retrieved party vote labels are rendered
      expect(find.text('APC VOTES'), findsOneWidget);
      expect(find.text('PDP VOTES'), findsOneWidget);
      expect(find.text('LP VOTES'), findsOneWidget);
      expect(find.text('REJECTED / INVALID BALLOTS'), findsOneWidget);
      expect(find.text('TOTAL VOTES CAST'), findsOneWidget);

      // CRITICAL: Verify candidate names are NOT rendered anywhere on the form
      expect(find.text('Bola Ahmed Tinubu'), findsNothing);
      expect(find.text('Atiku Abubakar'), findsNothing);
      expect(find.text('Peter Gregory Obi'), findsNothing);

      // Verify Save & Continue to Photo button exists
      expect(find.text('SAVE & CONTINUE TO PHOTO'), findsOneWidget);
    });

    testWidgets('mathematical validation errors show on UI only when user attempts to submit', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      final partyService = PartyService(catalog: demoCatalog(), enablePersistence: false);
      final controller = ResultSubmissionController(
        pollingUnitId: 'PU-LAG-001',
        repository: MockPollingUnitRepository(),
        partyService: partyService,
        draftStorage: MockDraftStorageService(),
      );
      await controller.initialize();

      bool didProceed = false;

      await tester.pumpWidget(
        MaterialApp(
          home: ResultFiguresScreen(
            controller: controller,
            partyService: partyService,
            onNextStep: () {
              didProceed = true;
            },
          ),
        ),
      );

      await tester.pumpAndSettle();

      final textFields = find.byType(TextFormField);
      // textFields: [0: registered, 1: accredited, 2: APC, 3: PDP, 4: LP, 5: rejected]
      await tester.enterText(textFields.at(0), '150'); // Registered voters
      await tester.enterText(textFields.at(1), '100'); // Accredited voters
      await tester.enterText(textFields.at(2), '80');  // APC
      await tester.enterText(textFields.at(3), '30');  // PDP (80 + 30 = 110 > 100 accredited -> over-voting by 10)
      await tester.enterText(textFields.at(4), '0');   // LP
      await tester.enterText(textFields.at(5), '0');   // Rejected
      await tester.pumpAndSettle();

      // Verify that while typing, NO error banner is shown yet
      expect(find.text('Calculation Discrepancy'), findsNothing);

      // Verify live summary card updates in real time
      expect(find.text('110'), findsWidgets); // Total valid votes & total votes cast

      // User attempts to submit by tapping the button
      final submitButton = find.text('SAVE & CONTINUE TO PHOTO');
      await tester.tap(submitButton);
      await tester.pumpAndSettle();

      // NOW error shows on UI upon submit attempt
      expect(find.text('Calculation Discrepancy'), findsOneWidget);
      expect(
        find.textContaining('Total votes cast (110) exceed accredited voters (100) by 10'),
        findsOneWidget,
      );
      expect(didProceed, isFalse);

      // Correct APC to 70 (70 + 30 = 100 == 100 accredited -> balanced)
      await tester.enterText(textFields.at(2), '70');
      await tester.pumpAndSettle();

      // Error banner clears once balanced
      expect(find.text('Calculation Discrepancy'), findsNothing);

      // Tap submit again -> success
      await tester.tap(submitButton);
      await tester.pumpAndSettle();

      expect(didProceed, isTrue);
    });
  });
}
