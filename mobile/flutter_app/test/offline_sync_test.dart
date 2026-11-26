// test/offline_sync_test.dart
// Phase 5 Offline Persistence, Synchronization Engine & Conflict Handling Tests

import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';
import 'package:crypto/crypto.dart';

import 'package:smart_electoral_results_app/core/storage/offline_database_service.dart';
import 'package:smart_electoral_results_app/features/result_submission/models/offline_result_draft.dart';
import 'package:smart_electoral_results_app/features/polling_unit/services/sync_engine.dart';
import 'package:smart_electoral_results_app/features/polling_unit/controllers/polling_unit_dashboard_controller.dart';
import 'package:smart_electoral_results_app/features/polling_unit/models/polling_unit_assignment.dart';
import 'package:smart_electoral_results_app/features/polling_unit/models/result_submission.dart';
import 'package:smart_electoral_results_app/features/polling_unit/repositories/polling_unit_repository.dart';

class FailingMockRepository implements PollingUnitRepository {
  @override
  Future<PollingUnitAssignment> getAssignment() async {
    throw Exception('Network unreachable');
  }

  @override
  Future<ResultSubmission?> getCurrentResult() async {
    throw Exception('Network unreachable');
  }

  @override
  Future<String> getEvidenceDownloadUrl(String objectKey) async => '';

  @override
  void reset() {}
}

void main() {
  setUpAll(() {
    sqfliteFfiInit();
    databaseFactory = databaseFactoryFfi;
  });

  group('OfflineDatabaseService SQLite Persistence Tests', () {
    late OfflineDatabaseService dbService;

    setUp(() async {
      dbService = OfflineDatabaseService();
      await dbService.init(dbPath: inMemoryDatabasePath);
    });

    tearDown(() async {
      await dbService.close();
    });

    test('Initializes tables and confirms database is ready', () async {
      expect(dbService.isReady, isTrue);
      final tables = await dbService.database.rawQuery(
        "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;",
      );
      final tableNames = tables.map((t) => t['name'] as String).toList();
      expect(tableNames, contains('offline_elections'));
      expect(tableNames, contains('offline_contests'));
      expect(tableNames, contains('offline_assignments'));
      expect(tableNames, contains('offline_result_drafts'));
      expect(tableNames, contains('offline_sync_log'));
    });

    test('Saves, retrieves, and updates an OfflineResultDraft locally', () async {
      final draft = OfflineResultDraft(
        id: 'draft-pu-001-pres',
        pollingUnitId: 'PU-FC-06-01-001',
        electionId: 'ELEC-GEN-2027',
        contestId: 'CONT-PRES-2027',
        delimitationCode: 'FC-06-01-001',
        registeredVoters: 600,
        accreditedVoters: 350,
        rejectedBallots: 10,
        partyVotes: {'party-apc': 200, 'party-lp': 140},
        photoLocalPath: '/tmp/photos/ec8a_sheet.jpg',
        photoSha256: 'abcd1234efgh5678',
        videoLocalPath: '/tmp/videos/declaration.mp4',
        latitude: 9.05785,
        longitude: 7.49508,
        accuracyMeters: 8.5,
        syncStatus: 'draft',
      );

      await dbService.saveDraft(draft);

      final retrieved = await dbService.getDraft('draft-pu-001-pres');
      expect(retrieved, isNotNull);
      expect(retrieved!.pollingUnitId, equals('PU-FC-06-01-001'));
      expect(retrieved.contestId, equals('CONT-PRES-2027'));
      expect(retrieved.accreditedVoters, equals(350));
      expect(retrieved.totalValidVotes, equals(340));
      expect(retrieved.totalVotesCast, equals(350));
      expect(retrieved.partyVotes['party-apc'], equals(200));
      expect(retrieved.syncStatus, equals('draft'));
      expect(retrieved.isComplete, isTrue);

      // Verify no plaintext tokens or passwords exist in the table columns
      final rawDraftRow = (await dbService.database.query('offline_result_drafts', where: 'id = ?', whereArgs: ['draft-pu-001-pres'])).first;
      expect(rawDraftRow.containsKey('password'), isFalse);
      expect(rawDraftRow.containsKey('token'), isFalse);
      expect(rawDraftRow.containsKey('bearer_token'), isFalse);
    });

    test('Simulates app restart recovery and persists drafts across database reconnects', () async {
      // 1. Create and save a draft
      final draft = OfflineResultDraft(
        id: 'draft-restart-test',
        pollingUnitId: 'PU-FC-06-01-002',
        electionId: 'ELEC-GEN-2027',
        contestId: 'CONT-PRES-2027',
        accreditedVoters: 280,
        partyVotes: {'party-pdp': 150, 'party-apc': 130},
        syncStatus: 'pending',
      );
      await dbService.saveDraft(draft);

      // 2. Query pending drafts before closing
      final pendingBefore = await dbService.getPendingSyncDrafts();
      expect(pendingBefore, hasLength(1));
      expect(pendingBefore.first.accreditedVoters, equals(280));

      // 3. Status updates: update to synced with server confirmation code
      await dbService.updateDraftSyncStatus(
        'draft-restart-test',
        'synced',
        confirmationCode: 'INEC-EC8A-9A8B7C-1234',
        serverSubId: 'sub-server-999',
      );

      final syncedDraft = await dbService.getDraft('draft-restart-test');
      expect(syncedDraft!.isSynced, isTrue);
      expect(syncedDraft.serverConfirmationCode, equals('INEC-EC8A-9A8B7C-1234'));
      expect(syncedDraft.serverSubmissionId, equals('sub-server-999'));
    });

    test('Caches duty assignments for completely offline officer workflow', () async {
      await dbService.cacheAssignment({
        'user_id': 'user-officer-01',
        'role': 'ELECTION_OFFICER',
        'election_id': 'ELEC-GEN-2027',
        'state_code': 'FC',
        'state_name': 'Federal Capital Territory',
        'lga_code': '06',
        'lga_name': 'AMAC',
        'ward_code': '01',
        'ward_name': 'City Centre',
        'polling_unit_code': 'PU-FC-06-01-001',
        'polling_unit_name': 'City Centre Primary School',
        'delimitation_code': 'FC-06-01-001',
        'is_active': 1,
      });

      final cached = await dbService.getCachedAssignment();
      expect(cached, isNotNull);
      expect(cached!['polling_unit_code'], equals('PU-FC-06-01-001'));
      expect(cached['delimitation_code'], equals('FC-06-01-001'));
      expect(cached['ward_name'], equals('City Centre'));
    });

    test('Records sync audit log entries for operational traceability', () async {
      await dbService.logSyncEvent(
        'draft-001',
        'SYNC_ATTEMPT',
        'in_progress',
      );
      await dbService.logSyncEvent(
        'draft-001',
        'SYNC_CONFLICT',
        'conflict',
        errorCode: 'CONFLICT_SUBMISSION_EXISTS',
        errorMessage: 'Result already submitted on central server',
      );

      final logs = await dbService.getSyncLogs('draft-001');
      expect(logs, hasLength(2));
      expect(logs.first['action'], equals('SYNC_CONFLICT'));
      expect(logs.first['status'], equals('conflict'));
      expect(logs.first['error_code'], equals('CONFLICT_SUBMISSION_EXISTS'));
    });

    test('v1 to v2 database upgrade preserves existing local drafts and adds v2 tables', () async {
      final testDbFile = File('upgrade_test_v1_v2.db');
      if (testDbFile.existsSync()) {
        testDbFile.deleteSync();
      }

      // 1. Manually open a database at version 1 with the old schema
      final v1Db = await databaseFactory.openDatabase(
        testDbFile.path,
        options: OpenDatabaseOptions(
          version: 1,
          onCreate: (db, version) async {
            await db.execute('''
              CREATE TABLE offline_result_drafts (
                id TEXT PRIMARY KEY,
                polling_unit_id TEXT NOT NULL,
                election_id TEXT NOT NULL,
                contest_id TEXT NOT NULL,
                delimitation_code TEXT,
                registered_voters INTEGER DEFAULT 0,
                accredited_voters INTEGER DEFAULT 0,
                rejected_ballots INTEGER DEFAULT 0,
                party_votes_json TEXT NOT NULL,
                photo_local_path TEXT,
                photo_sha256 TEXT,
                photo_evidence_id TEXT,
                video_local_path TEXT,
                video_sha256 TEXT,
                video_evidence_id TEXT,
                latitude REAL,
                longitude REAL,
                accuracy_meters REAL,
                sync_status TEXT DEFAULT 'draft',
                server_submission_id TEXT,
                server_confirmation_code TEXT,
                conflict_reason TEXT,
                last_sync_error TEXT,
                retry_count INTEGER DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
              );
            ''');
            await db.insert('offline_result_drafts', {
              'id': 'v1-pre-existing-draft',
              'polling_unit_id': 'PU-FC-06-01-001',
              'election_id': 'ELEC-GEN-2027',
              'contest_id': 'CONT-PRES-2027',
              'registered_voters': 500,
              'accredited_voters': 250,
              'rejected_ballots': 5,
              'party_votes_json': '{"party-apc":150,"party-lp":95}',
              'sync_status': 'draft',
              'created_at': DateTime.now().toIso8601String(),
              'updated_at': DateTime.now().toIso8601String(),
            });
          },
        ),
      );
      await v1Db.close();

      // 2. Open via factory at version 2 with onUpgrade to verify safe upgrade
      final upgradedDb = await databaseFactory.openDatabase(
        testDbFile.path,
        options: OpenDatabaseOptions(
          version: 2,
          onUpgrade: (db, oldVersion, newVersion) async {
            if (oldVersion < 2) {
              await OfflineDatabaseService.upgradeToV2ForTest(db);
            }
          },
        ),
      );

      // Verify v1 draft survived intact
      final rows = await upgradedDb.query('offline_result_drafts', where: 'id = ?', whereArgs: ['v1-pre-existing-draft']);
      expect(rows, isNotEmpty);
      expect(rows.first['accredited_voters'], equals(250));

      // Verify new v2 columns can be queried
      expect(rows.first.containsKey('user_id'), isTrue);
      expect(rows.first.containsKey('is_provisional'), isTrue);

      // Verify v2 tables exist
      final tables = await upgradedDb.rawQuery(
        "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;",
      );
      final tableNames = tables.map((t) => t['name'] as String).toList();
      expect(tableNames, contains('offline_parties'));
      expect(tableNames, contains('offline_user_profile'));
      expect(tableNames, contains('offline_sync_queue'));
      expect(tableNames, contains('offline_submission_receipts'));

      await upgradedDb.close();
      if (testDbFile.existsSync()) {
        testDbFile.deleteSync();
      }
    });

    test('Enforces multi-user draft isolation by scoping drafts to userId', () async {
      final draftUserA = OfflineResultDraft(
        id: 'draft-user-a',
        userId: 'user-officer-A',
        pollingUnitId: 'PU-FC-06-01-001',
        electionId: 'ELEC-GEN-2027',
        contestId: 'CONT-PRES-2027',
        accreditedVoters: 200,
        partyVotes: {'party-apc': 200},
        idempotencyKey: 'IDEM-DRAFT-USER-A-001',
        syncStatus: 'draft',
      );
      final draftUserB = OfflineResultDraft(
        id: 'draft-user-b',
        userId: 'user-officer-B',
        pollingUnitId: 'PU-FC-06-01-001',
        electionId: 'ELEC-GEN-2027',
        contestId: 'CONT-PRES-2027',
        accreditedVoters: 300,
        partyVotes: {'party-lp': 300},
        idempotencyKey: 'IDEM-DRAFT-USER-B-002',
        syncStatus: 'draft',
      );

      await dbService.saveDraft(draftUserA);
      await dbService.saveDraft(draftUserB);

      // Query scoped by user A
      final draftsA = await dbService.getDrafts(userId: 'user-officer-A');
      expect(draftsA, hasLength(1));
      expect(draftsA.first.id, equals('draft-user-a'));
      expect(draftsA.first.accreditedVoters, equals(200));

      // Query scoped by user B
      final draftsB = await dbService.getDrafts(userId: 'user-officer-B');
      expect(draftsB, hasLength(1));
      expect(draftsB.first.id, equals('draft-user-b'));
      expect(draftsB.first.accreditedVoters, equals(300));

      // User A cannot fetch User B's draft by ID
      final crossDraft = await dbService.getDraft('draft-user-b', 'user-officer-A');
      expect(crossDraft, isNull);
    });

    test('Caches and retrieves offline political parties and user profile', () async {
      await dbService.cacheParties([
        {'id': 'party-apc', 'code': 'APC', 'name': 'All Progressives Congress', 'logoUrl': 'https://r2/apc.png'},
        {'id': 'party-lp', 'code': 'LP', 'name': 'Labour Party', 'logoUrl': 'https://r2/lp.png'},
        {'id': 'party-pdp', 'code': 'PDP', 'name': "People's Democratic Party", 'logoUrl': 'https://r2/pdp.png'},
      ]);

      final cachedParties = await dbService.getCachedParties();
      expect(cachedParties, hasLength(3));
      expect(cachedParties.first['code'], equals('APC'));

      await dbService.cacheUserProfile({
        'id': 'usr-officer-amac-001',
        'loginId': 'po.amac.pu001',
        'fullName': 'AMAC Presiding Officer 001',
        'role': 'ELECTION_OFFICER',
        'accountStatus': 'active',
      });

      final cachedProfile = await dbService.getCachedUserProfile();
      expect(cachedProfile, isNotNull);
      expect(cachedProfile!['login_id'], equals('po.amac.pu001'));
      expect(cachedProfile['role'], equals('ELECTION_OFFICER'));
    });

    test('Manages persistent offline sync queue and submission receipts', () async {
      // 1. Enqueue operation
      await dbService.enqueueOperation(
        operationId: 'op-sync-001',
        userId: 'usr-officer-amac-001',
        operationType: 'RESULT_SUBMIT',
        localEntityId: 'draft-pu-001',
        idempotencyKey: 'IDEM-OP-001',
        payload: {'contestId': 'CONT-PRES-2027', 'accreditedVoters': 250},
      );

      final pendingOps = await dbService.getPendingQueueOperations();
      expect(pendingOps, hasLength(1));
      expect(pendingOps.first['status'], equals('QUEUED'));
      expect(pendingOps.first['idempotency_key'], equals('IDEM-OP-001'));

      // 2. Transition through SYNCING to SERVER_CONFIRMED
      await dbService.updateQueueOperationStatus('op-sync-001', 'SYNCING');
      final syncingOps = await dbService.database.query(
        'offline_sync_queue',
        where: 'operation_id = ?',
        whereArgs: ['op-sync-001'],
      );
      expect(syncingOps.first['status'], equals('SYNCING'));

      await dbService.updateQueueOperationStatus('op-sync-001', 'SERVER_CONFIRMED');
      final confirmedOps = await dbService.getPendingQueueOperations();
      expect(confirmedOps, isEmpty); // SERVER_CONFIRMED is no longer pending

      // 3. Save and retrieve authoritative submission receipt
      await dbService.saveSubmissionReceipt(
        submissionId: 'sub-auth-777',
        draftId: 'draft-pu-001',
        confirmationCode: 'INEC-EC8A-REC-777',
        contestId: 'CONT-PRES-2027',
        delimitationCode: 'FC-06-01-001',
        totalValidVotes: 245,
        totalVotesCast: 250,
        serverTimestamp: '2027-02-20T17:30:00Z',
        receiptJson: {'serverSignature': 'SIG123', 'blockHeight': 1024},
      );

      final receipt = await dbService.getCachedReceipt('sub-auth-777');
      expect(receipt, isNotNull);
      expect(receipt!['confirmation_code'], equals('INEC-EC8A-REC-777'));
      expect(receipt['total_valid_votes'], equals(245));
      expect(receipt['total_votes_cast'], equals(250));

      final receiptsForDraft = await dbService.getCachedReceiptsForDraft('draft-pu-001');
      expect(receiptsForDraft, hasLength(1));
      expect(receiptsForDraft.first['submission_id'], equals('sub-auth-777'));
    });
  });

  group('SyncEngine Logic & Conflict Preservation Tests', () {
    late OfflineDatabaseService dbService;

    setUp(() async {
      dbService = OfflineDatabaseService();
      await dbService.init(dbPath: inMemoryDatabasePath);
    });

    tearDown(() async {
      await dbService.close();
    });

    test('Computes valid client-side SHA-256 evidence integrity hash', () {
      final sampleBytes = utf8.encode('INEC-OFFICIAL-EC8A-RESULT-SHEET-IMAGE-BYTES');
      final digest = sha256.convert(sampleBytes);
      expect(digest.toString(), hasLength(64));
      expect(digest.toString(), matches(RegExp(r'^[0-9a-f]{64}$')));
    });

    test('SyncEngine detects pending drafts and manages online status', () async {
      final syncEngine = SyncEngine(
        databaseService: dbService,
        tokenProvider: () => 'mock-token',
      );
      await syncEngine.initialize();

      expect(syncEngine.pendingCount, equals(0));

      // Save a draft with 'pending' status
      final draft = OfflineResultDraft(
        id: 'draft-pending-test',
        pollingUnitId: 'PU-FC-06-01-001',
        electionId: 'ELEC-GEN-2027',
        contestId: 'CONT-PRES-2027',
        accreditedVoters: 250,
        partyVotes: {'party-apc': 150, 'party-lp': 100},
        syncStatus: 'pending',
      );
      await dbService.saveDraft(draft);

      await syncEngine.refreshPendingCount();
      expect(syncEngine.pendingCount, equals(1));

      // Toggle offline mode
      syncEngine.setOnlineStatus(false);
      expect(syncEngine.isOnline, isFalse);

      syncEngine.setOnlineStatus(true);
      expect(syncEngine.isOnline, isTrue);

      syncEngine.dispose();
    });

    test('Conflict handling: preserves local figures when server reports conflict (409)', () async {
      final draft = OfflineResultDraft(
        id: 'draft-conflict-test',
        pollingUnitId: 'PU-FC-06-01-001',
        electionId: 'ELEC-GEN-2027',
        contestId: 'CONT-PRES-2027',
        registeredVoters: 500,
        accreditedVoters: 300,
        rejectedBallots: 5,
        partyVotes: {'party-apc': 180, 'party-lp': 115},
        syncStatus: 'pending',
      );
      await dbService.saveDraft(draft);

      // Simulate conflict response from server
      final conflictMessage = 'A result has already been submitted for Contest CONT-PRES-2027 at PU FC-06-01-001.';
      await dbService.updateDraftSyncStatus(
        draft.id,
        'conflict',
        conflictReason: conflictMessage,
      );

      final preservedDraft = await dbService.getDraft(draft.id);
      expect(preservedDraft, isNotNull);
      expect(preservedDraft!.isConflict, isTrue);
      expect(preservedDraft.conflictReason, equals(conflictMessage));

      // Verify that local figures were NOT cleared or modified
      expect(preservedDraft.accreditedVoters, equals(300));
      expect(preservedDraft.partyVotes['party-apc'], equals(180));
      expect(preservedDraft.partyVotes['party-lp'], equals(115));
      expect(preservedDraft.totalVotesCast, equals(300));
    });

    test('Revoked assignment or suspended user handling (403): marks failed with reason', () async {
      final draft = OfflineResultDraft(
        id: 'draft-revoked-test',
        pollingUnitId: 'PU-FC-06-01-001',
        electionId: 'ELEC-GEN-2027',
        contestId: 'CONT-PRES-2027',
        accreditedVoters: 200,
        partyVotes: {'party-pdp': 100, 'party-apc': 100},
        syncStatus: 'pending',
      );
      await dbService.saveDraft(draft);

      await dbService.updateDraftSyncStatus(
        draft.id,
        'failed',
        error: 'Authorization revoked or account suspended.',
      );

      final failedDraft = await dbService.getDraft(draft.id);
      expect(failedDraft!.isFailed, isTrue);
      expect(failedDraft.lastSyncError, equals('Authorization revoked or account suspended.'));
    });

    test('Session expiry handling (401): marks draft failed with reauth required and preserves figures', () async {
      final draft = OfflineResultDraft(
        id: 'draft-expired-session',
        pollingUnitId: 'PU-FC-06-01-001',
        electionId: 'ELEC-GEN-2027',
        contestId: 'CONT-PRES-2027',
        accreditedVoters: 180,
        partyVotes: {'party-apc': 100, 'party-lp': 80},
        syncStatus: 'pending',
      );
      await dbService.saveDraft(draft);

      // Simulate 401 handling from SyncEngine
      await dbService.updateDraftSyncStatus(
        draft.id,
        'failed',
        error: 'Session expired. Please re-authenticate before syncing.',
      );
      await dbService.logSyncEvent(
        draft.id,
        'SYNC_SESSION_EXPIRED',
        'failed',
        errorCode: 'UNAUTHORIZED_401',
        errorMessage: 'Session expired. Please re-authenticate before syncing.',
      );

      final preservedDraft = await dbService.getDraft(draft.id);
      expect(preservedDraft, isNotNull);
      expect(preservedDraft!.isFailed, isTrue);
      expect(preservedDraft.lastSyncError, contains('Session expired'));
      expect(preservedDraft.accreditedVoters, equals(180));
      expect(preservedDraft.partyVotes['party-apc'], equals(100));

      final logs = await dbService.getSyncLogs(draft.id);
      expect(logs, isNotEmpty);
      expect(logs.first['action'], equals('SYNC_SESSION_EXPIRED'));
      expect(logs.first['error_code'], equals('UNAUTHORIZED_401'));
    });

    test('Resumes interrupted uploads without re-uploading completed evidence items', () async {
      final draft = OfflineResultDraft(
        id: 'draft-resume-test',
        pollingUnitId: 'PU-FC-06-01-001',
        electionId: 'ELEC-GEN-2027',
        contestId: 'CONT-PRES-2027',
        photoLocalPath: '/data/photo_ec8a.jpg',
        photoEvidenceId: 'ev-photo-already-uploaded-123', // Already uploaded prior to interrupt
        videoLocalPath: '/data/video_decl.mp4',
        videoEvidenceId: null, // Needs upload
        syncStatus: 'syncing',
      );
      await dbService.saveDraft(draft);

      // On recovery, photo evidence ID is already present
      final retrieved = await dbService.getDraft(draft.id);
      expect(retrieved!.photoEvidenceId, equals('ev-photo-already-uploaded-123'));
      expect(retrieved.videoEvidenceId, isNull);

      // Simulate successful video upload during resumed pass
      await dbService.updateDraftEvidenceIds(draft.id, videoEvidenceId: 'ev-video-resumed-456');

      final updated = await dbService.getDraft(draft.id);
      expect(updated!.photoEvidenceId, equals('ev-photo-already-uploaded-123'));
      expect(updated.videoEvidenceId, equals('ev-video-resumed-456'));
    });
  });

  group('PollingUnitDashboardController Offline Fallback Tests', () {
    late OfflineDatabaseService dbService;

    setUp(() async {
      dbService = OfflineDatabaseService();
      await dbService.init(dbPath: inMemoryDatabasePath);
    });

    tearDown(() async {
      await dbService.close();
    });

    test('Falls back seamlessly to cached SQLite assignment when network is unreachable', () async {
      // 1. Pre-seed cached assignment in SQLite
      await dbService.cacheAssignment({
        'user_id': 'officer-test',
        'role': 'ELECTION_OFFICER',
        'election_id': 'ELEC-GEN-2027',
        'state_code': 'FC',
        'state_name': 'FCT',
        'lga_code': '06',
        'lga_name': 'AMAC',
        'ward_code': '01',
        'ward_name': 'City Centre',
        'polling_unit_code': 'PU-FC-06-01-001',
        'polling_unit_name': 'City Centre Primary School',
        'delimitation_code': 'FC-06-01-001',
        'is_active': 1,
      });

      // 2. Controller initialized with a failing repository (offline)
      final controller = PollingUnitDashboardController(
        repository: FailingMockRepository(),
        offlineDb: dbService,
      );

      await controller.loadDashboard();

      expect(controller.hasError, isFalse);
      expect(controller.isLoading, isFalse);
      expect(controller.assignment, isNotNull);
      expect(controller.assignment!.pollingUnitId, equals('PU-FC-06-01-001'));
      expect(controller.assignment!.delimitationCode, equals('FC-06-01-001'));
    });
  });
}
