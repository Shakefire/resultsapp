// lib/core/storage/offline_database_service.dart
// Phase 5 Persistent SQLite Offline Storage Service

import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';
import 'package:sqflite/sqflite.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';
import '../../features/result_submission/models/offline_result_draft.dart';

class OfflineDatabaseService {
  OfflineDatabaseService({Database? testDb}) : _db = testDb;

  Database? _db;
  bool _isInitializing = false;

  Database get database {
    if (_db == null) {
      throw StateError('OfflineDatabaseService must be initialized before use. Call init().');
    }
    return _db!;
  }

  bool get isReady => _db != null && _db!.isOpen;

  Future<void> init({String? dbPath, Database? testDb}) async {
    if (testDb != null) {
      _db = testDb;
      return;
    }
    if (_db != null && _db!.isOpen) return;
    if (_isInitializing) {
      while (_isInitializing) {
        await Future.delayed(const Duration(milliseconds: 50));
      }
      return;
    }

    _isInitializing = true;
    try {
      // 1. Initialize FFI on desktop and test environments
      if (!kIsWeb && (Platform.isWindows || Platform.isLinux || Platform.isMacOS)) {
        sqfliteFfiInit();
        databaseFactory = databaseFactoryFfi;
      }

      // 2. Resolve database file path
      String resolvedPath;
      if (dbPath != null) {
        resolvedPath = dbPath;
      } else if (kIsWeb) {
        resolvedPath = inMemoryDatabasePath;
      } else {
        try {
          final docDir = await getApplicationDocumentsDirectory()
              .timeout(const Duration(milliseconds: 100));
          resolvedPath = '${docDir.path}/smart_election_offline_v2.db';
        } catch (_) {
          resolvedPath = inMemoryDatabasePath;
        }
      }

      // 3. Open or create SQLite database
      _db = await databaseFactory.openDatabase(
        resolvedPath,
        options: OpenDatabaseOptions(
          version: 2,
          onCreate: (db, version) async {
            await _createTables(db);
          },
          onUpgrade: (db, oldVersion, newVersion) async {
            if (oldVersion < 2) {
              await _upgradeToV2(db);
            }
          },
        ),
      );
    } finally {
      _isInitializing = false;
    }
  }

  static Future<void> upgradeToV2ForTest(Database db) => _upgradeToV2(db);

  static Future<void> _upgradeToV2(Database db) async {
    // 1. Create new v2 tables
    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_parties (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        logo_url TEXT,
        updated_at TEXT NOT NULL
      );
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_user_profile (
        id TEXT PRIMARY KEY,
        login_id TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role TEXT NOT NULL,
        account_status TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_sync_queue (
        operation_id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        operation_type TEXT NOT NULL,
        local_entity_id TEXT NOT NULL,
        idempotency_key TEXT NOT NULL UNIQUE,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        attempt_count INTEGER NOT NULL DEFAULT 0,
        last_attempt_at TEXT,
        next_retry_at TEXT,
        status TEXT NOT NULL DEFAULT 'QUEUED',
        last_error TEXT
      );
    ''');

    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_submission_receipts (
        submission_id TEXT PRIMARY KEY,
        draft_id TEXT NOT NULL,
        confirmation_code TEXT NOT NULL,
        contest_id TEXT NOT NULL,
        delimitation_code TEXT NOT NULL,
        total_valid_votes INTEGER NOT NULL,
        total_votes_cast INTEGER NOT NULL,
        server_timestamp TEXT NOT NULL,
        receipt_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    ''');

    // 2. Add columns to offline_result_drafts if missing
    try {
      final cols = await db.rawQuery("PRAGMA table_info(offline_result_drafts);");
      final colNames = cols.map((c) => c['name'] as String).toSet();
      if (!colNames.contains('user_id')) {
        await db.execute('ALTER TABLE offline_result_drafts ADD COLUMN user_id TEXT;');
      }
      if (!colNames.contains('is_provisional')) {
        await db.execute('ALTER TABLE offline_result_drafts ADD COLUMN is_provisional INTEGER NOT NULL DEFAULT 0;');
      }
    } catch (_) {}
  }

  static Future<void> _createTables(Database db) async {
    // 1. Offline Elections Cache Table
    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_elections (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        status TEXT NOT NULL,
        opens_at TEXT,
        closes_at TEXT,
        created_at TEXT NOT NULL
      );
    ''');

    // 2. Offline Contests Cache Table
    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_contests (
        id TEXT PRIMARY KEY,
        election_id TEXT NOT NULL,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        contest_type TEXT NOT NULL,
        geographic_scope TEXT NOT NULL,
        state_code TEXT,
        lga_code TEXT,
        ward_code TEXT,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    ''');

    // 3. Offline Duty Assignments Cache Table
    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_assignments (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        role TEXT NOT NULL,
        election_id TEXT,
        state_code TEXT NOT NULL,
        state_name TEXT,
        lga_code TEXT NOT NULL,
        lga_name TEXT,
        ward_code TEXT NOT NULL,
        ward_name TEXT,
        polling_unit_code TEXT NOT NULL,
        polling_unit_name TEXT NOT NULL,
        delimitation_code TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );
    ''');

    // 4. Offline Parties Table
    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_parties (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        logo_url TEXT,
        updated_at TEXT NOT NULL
      );
    ''');

    // 5. Offline User Profile Table
    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_user_profile (
        id TEXT PRIMARY KEY,
        login_id TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role TEXT NOT NULL,
        account_status TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    ''');

    // 6. Offline Result Drafts Persistence Table
    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_result_drafts (
        id TEXT PRIMARY KEY,
        polling_unit_id TEXT NOT NULL,
        election_id TEXT NOT NULL,
        contest_id TEXT NOT NULL,
        delimitation_code TEXT,
        user_id TEXT,
        is_provisional INTEGER NOT NULL DEFAULT 0,
        registered_voters INTEGER NOT NULL DEFAULT 0,
        accredited_voters INTEGER NOT NULL DEFAULT 0,
        ballots_issued INTEGER,
        ballots_unused INTEGER,
        spoiled_ballots INTEGER,
        rejected_ballots INTEGER NOT NULL DEFAULT 0,
        total_valid_votes INTEGER NOT NULL DEFAULT 0,
        total_votes_cast INTEGER NOT NULL DEFAULT 0,
        party_votes_json TEXT NOT NULL DEFAULT '{}',
        photo_local_path TEXT,
        photo_sha256 TEXT,
        photo_file_size INTEGER,
        photo_evidence_id TEXT,
        video_local_path TEXT,
        video_sha256 TEXT,
        video_file_size INTEGER,
        video_duration_seconds INTEGER,
        video_evidence_id TEXT,
        latitude REAL,
        longitude REAL,
        accuracy_meters REAL,
        device_timestamp TEXT NOT NULL,
        idempotency_key TEXT UNIQUE,
        sync_status TEXT NOT NULL DEFAULT 'draft',
        retry_count INTEGER NOT NULL DEFAULT 0,
        last_sync_error TEXT,
        conflict_reason TEXT,
        server_submission_id TEXT,
        server_confirmation_code TEXT,
        server_timestamp TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    ''');

    // 7. Offline Sync Queue Table
    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_sync_queue (
        operation_id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        operation_type TEXT NOT NULL,
        local_entity_id TEXT NOT NULL,
        idempotency_key TEXT NOT NULL UNIQUE,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        attempt_count INTEGER NOT NULL DEFAULT 0,
        last_attempt_at TEXT,
        next_retry_at TEXT,
        status TEXT NOT NULL DEFAULT 'QUEUED',
        last_error TEXT
      );
    ''');

    // 8. Offline Submission Receipts Table
    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_submission_receipts (
        submission_id TEXT PRIMARY KEY,
        draft_id TEXT NOT NULL,
        confirmation_code TEXT NOT NULL,
        contest_id TEXT NOT NULL,
        delimitation_code TEXT NOT NULL,
        total_valid_votes INTEGER NOT NULL,
        total_votes_cast INTEGER NOT NULL,
        server_timestamp TEXT NOT NULL,
        receipt_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    ''');

    // 9. Offline Sync Audit Log Table
    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_sync_log (
        id TEXT PRIMARY KEY,
        draft_id TEXT NOT NULL,
        action TEXT NOT NULL,
        status TEXT NOT NULL,
        error_code TEXT,
        error_message TEXT,
        timestamp TEXT NOT NULL
      );
    ''');
  }

  // ─── Draft Management ────────────────────────────────────────────────────────

  Future<void> saveDraft(OfflineResultDraft draft, [String? userId]) async {
    draft.updatedAt = DateTime.now();
    if (userId != null) {
      draft.userId = userId;
    }
    await database.insert(
      'offline_result_drafts',
      draft.toDbMap(),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<OfflineResultDraft?> getDraft(String id, [String? userId]) async {
    String where = 'id = ?';
    List<dynamic> whereArgs = [id];
    if (userId != null && userId.isNotEmpty) {
      where += ' AND (user_id = ? OR user_id IS NULL)';
      whereArgs.add(userId);
    }
    final rows = await database.query(
      'offline_result_drafts',
      where: where,
      whereArgs: whereArgs,
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return OfflineResultDraft.fromDbMap(rows.first);
  }

  Future<OfflineResultDraft?> getDraftForPuAndContest(
    String pollingUnitId,
    String contestId, [
    String? electionId,
    String? userId,
  ]) async {
    String where = 'polling_unit_id = ? AND contest_id = ?';
    List<dynamic> whereArgs = [pollingUnitId, contestId];
    if (electionId != null && electionId.isNotEmpty) {
      where += ' AND election_id = ?';
      whereArgs.add(electionId);
    }
    if (userId != null && userId.isNotEmpty) {
      where += ' AND (user_id = ? OR user_id IS NULL)';
      whereArgs.add(userId);
    }
    final rows = await database.query(
      'offline_result_drafts',
      where: where,
      whereArgs: whereArgs,
      orderBy: 'updated_at DESC',
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return OfflineResultDraft.fromDbMap(rows.first);
  }

  Future<List<OfflineResultDraft>> getDrafts({
    String? pollingUnitId,
    String? syncStatus,
    String? userId,
  }) async {
    final whereParts = <String>[];
    final whereArgs = <dynamic>[];

    if (pollingUnitId != null) {
      whereParts.add('polling_unit_id = ?');
      whereArgs.add(pollingUnitId);
    }
    if (syncStatus != null) {
      whereParts.add('sync_status = ?');
      whereArgs.add(syncStatus);
    }
    if (userId != null && userId.isNotEmpty) {
      whereParts.add('(user_id = ? OR user_id IS NULL)');
      whereArgs.add(userId);
    }

    final where = whereParts.isNotEmpty ? whereParts.join(' AND ') : null;

    final rows = await database.query(
      'offline_result_drafts',
      where: where,
      whereArgs: whereArgs.isNotEmpty ? whereArgs : null,
      orderBy: 'updated_at DESC',
    );
    return rows.map((r) => OfflineResultDraft.fromDbMap(r)).toList();
  }

  Future<List<OfflineResultDraft>> getPendingSyncDrafts([String? userId]) async {
    String where = "sync_status IN ('pending', 'syncing', 'failed', 'QUEUED', 'SYNCING', 'SYNC_FAILED')";
    final whereArgs = <dynamic>[];
    if (userId != null && userId.isNotEmpty) {
      where += " AND (user_id = ? OR user_id IS NULL)";
      whereArgs.add(userId);
    }

    final rows = await database.query(
      'offline_result_drafts',
      where: where,
      whereArgs: whereArgs.isNotEmpty ? whereArgs : null,
      orderBy: 'created_at ASC',
    );
    return rows.map((r) => OfflineResultDraft.fromDbMap(r)).toList();
  }

  Future<void> updateDraftSyncStatus(
    String draftId,
    String status, {
    String? error,
    String? conflictReason,
    String? serverSubId,
    String? confirmationCode,
    String? serverTimestamp,
  }) async {
    final values = <String, dynamic>{
      'sync_status': status,
      'updated_at': DateTime.now().toIso8601String(),
    };
    if (error != null) values['last_sync_error'] = error;
    if (conflictReason != null) values['conflict_reason'] = conflictReason;
    if (serverSubId != null) values['server_submission_id'] = serverSubId;
    if (confirmationCode != null) values['server_confirmation_code'] = confirmationCode;
    if (serverTimestamp != null) values['server_timestamp'] = serverTimestamp;

    await database.update(
      'offline_result_drafts',
      values,
      where: 'id = ?',
      whereArgs: [draftId],
    );
  }

  Future<void> updateDraftEvidenceIds(
    String draftId, {
    String? photoEvidenceId,
    String? photoSha256,
    String? videoEvidenceId,
    String? videoSha256,
  }) async {
    final values = <String, dynamic>{
      'updated_at': DateTime.now().toIso8601String(),
    };
    if (photoEvidenceId != null) values['photo_evidence_id'] = photoEvidenceId;
    if (photoSha256 != null) values['photo_sha256'] = photoSha256;
    if (videoEvidenceId != null) values['video_evidence_id'] = videoEvidenceId;
    if (videoSha256 != null) values['video_sha256'] = videoSha256;

    await database.update(
      'offline_result_drafts',
      values,
      where: 'id = ?',
      whereArgs: [draftId],
    );
  }

  Future<void> incrementDraftRetryCount(String draftId, String error) async {
    await database.rawUpdate(
      '''
      UPDATE offline_result_drafts 
      SET retry_count = retry_count + 1, 
          last_sync_error = ?,
          updated_at = ?
      WHERE id = ?
      ''',
      [error, DateTime.now().toIso8601String(), draftId],
    );
  }

  Future<void> deleteDraft(String draftId) async {
    await database.delete(
      'offline_result_drafts',
      where: 'id = ?',
      whereArgs: [draftId],
    );
  }

  // ─── Cache Management ────────────────────────────────────────────────────────

  Future<void> cacheElections(List<Map<String, dynamic>> elections) async {
    final batch = database.batch();
    for (final e in elections) {
      batch.insert(
        'offline_elections',
        {
          'id': e['id'],
          'code': e['code'] ?? e['election_code'] ?? '',
          'name': e['name'] ?? '',
          'status': e['status'] ?? 'open',
          'opens_at': e['opens_at'],
          'closes_at': e['closes_at'],
          'created_at': e['created_at'] ?? DateTime.now().toIso8601String(),
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    await batch.commit(noResult: true);
  }

  Future<List<Map<String, dynamic>>> getCachedElections() async {
    return database.query('offline_elections', orderBy: 'created_at ASC');
  }

  Future<void> cacheContests(List<Map<String, dynamic>> contests) async {
    final batch = database.batch();
    for (final c in contests) {
      batch.insert(
        'offline_contests',
        {
          'id': c['id'],
          'election_id': c['election_id'] ?? c['electionId'] ?? '',
          'code': c['code'] ?? '',
          'name': c['name'] ?? '',
          'contest_type': c['contest_type'] ?? c['contestType'] ?? '',
          'geographic_scope': c['geographic_scope'] ?? c['geographicScope'] ?? '',
          'state_code': c['state_code'] ?? c['stateCode'],
          'lga_code': c['lga_code'] ?? c['lgaCode'],
          'ward_code': c['ward_code'] ?? c['wardCode'],
          'status': c['status'] ?? 'open',
          'created_at': c['created_at'] ?? DateTime.now().toIso8601String(),
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    await batch.commit(noResult: true);
  }

  Future<List<Map<String, dynamic>>> getCachedContests({String? electionId}) async {
    if (electionId != null && electionId.isNotEmpty) {
      return database.query('offline_contests', where: 'election_id = ?', whereArgs: [electionId]);
    }
    return database.query('offline_contests');
  }

  Future<void> cacheAssignment(Map<String, dynamic> assignment) async {
    await database.insert(
      'offline_assignments',
      {
        'id': assignment['id'] ?? 'assign-${DateTime.now().millisecondsSinceEpoch}',
        'user_id': assignment['user_id'] ?? assignment['userId'],
        'role': assignment['role'] ?? 'ELECTION_OFFICER',
        'election_id': assignment['election_id'] ?? assignment['electionId'],
        'state_code': assignment['state_code'] ?? assignment['stateCode'] ?? '',
        'state_name': assignment['state_name'] ?? assignment['stateName'] ?? '',
        'lga_code': assignment['lga_code'] ?? assignment['lgaCode'] ?? '',
        'lga_name': assignment['lga_name'] ?? assignment['lgaName'] ?? '',
        'ward_code': assignment['ward_code'] ?? assignment['wardCode'] ?? '',
        'ward_name': assignment['ward_name'] ?? assignment['wardName'] ?? '',
        'polling_unit_code': assignment['polling_unit_code'] ?? assignment['pollingUnitCode'] ?? '',
        'polling_unit_name': assignment['polling_unit_name'] ?? assignment['pollingUnitName'] ?? '',
        'delimitation_code': assignment['delimitation_code'] ?? assignment['delimitationCode'] ?? '',
        'is_active': (assignment['is_active'] ?? assignment['isActive']) == true || (assignment['is_active'] ?? 1) == 1 ? 1 : 0,
        'created_at': assignment['created_at'] ?? DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<Map<String, dynamic>?> getCachedAssignment([String? pollingUnitId]) async {
    final rows = await database.query(
      'offline_assignments',
      where: 'is_active = 1',
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return rows.first;
  }

  // ─── Party Management ────────────────────────────────────────────────────────
  Future<void> cacheParties(List<Map<String, dynamic>> parties) async {
    final batch = database.batch();
    for (final p in parties) {
      batch.insert(
        'offline_parties',
        {
          'id': p['id'] ?? p['code'],
          'code': p['code'] ?? '',
          'name': p['name'] ?? '',
          'logo_url': p['logo_url'] ?? p['logoUrl'],
          'updated_at': DateTime.now().toIso8601String(),
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    await batch.commit(noResult: true);
  }

  Future<List<Map<String, dynamic>>> getCachedParties() async {
    return database.query('offline_parties', orderBy: 'code ASC');
  }

  // ─── User Profile Cache (No Passwords or Tokens in SQLite) ──────────────────
  Future<void> cacheUserProfile(Map<String, dynamic> user) async {
    await database.insert(
      'offline_user_profile',
      {
        'id': user['id'] ?? user['userId'] ?? 'user-current',
        'login_id': user['login_id'] ?? user['loginId'] ?? '',
        'full_name': user['full_name'] ?? user['fullName'] ?? '',
        'role': user['role'] ?? 'ELECTION_OFFICER',
        'account_status': user['account_status'] ?? user['accountStatus'] ?? 'active',
        'updated_at': DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<Map<String, dynamic>?> getCachedUserProfile([String? userId]) async {
    String? where;
    List<dynamic>? whereArgs;
    if (userId != null && userId.isNotEmpty) {
      where = 'id = ? OR login_id = ?';
      whereArgs = [userId, userId];
    }
    final rows = await database.query(
      'offline_user_profile',
      where: where,
      whereArgs: whereArgs,
      orderBy: 'updated_at DESC',
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return rows.first;
  }

  // ─── Submission Receipt Management ───────────────────────────────────────────
  Future<void> saveSubmissionReceipt({
    required String submissionId,
    required String draftId,
    required String confirmationCode,
    required String contestId,
    required String delimitationCode,
    required int totalValidVotes,
    required int totalVotesCast,
    required String serverTimestamp,
    required Map<String, dynamic> receiptJson,
  }) async {
    await database.insert(
      'offline_submission_receipts',
      {
        'submission_id': submissionId,
        'draft_id': draftId,
        'confirmation_code': confirmationCode,
        'contest_id': contestId,
        'delimitation_code': delimitationCode,
        'total_valid_votes': totalValidVotes,
        'total_votes_cast': totalVotesCast,
        'server_timestamp': serverTimestamp,
        'receipt_json': jsonEncode(receiptJson),
        'created_at': DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<Map<String, dynamic>?> getCachedReceipt(String submissionId) async {
    final rows = await database.query(
      'offline_submission_receipts',
      where: 'submission_id = ?',
      whereArgs: [submissionId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final row = Map<String, dynamic>.from(rows.first);
    if (row['receipt_json'] is String) {
      try {
        row['receipt'] = jsonDecode(row['receipt_json'] as String);
      } catch (_) {}
    }
    return row;
  }

  Future<List<Map<String, dynamic>>> getCachedReceiptsForDraft(String draftId) async {
    final rows = await database.query(
      'offline_submission_receipts',
      where: 'draft_id = ?',
      whereArgs: [draftId],
      orderBy: 'created_at DESC',
    );
    return rows.map((r) {
      final copy = Map<String, dynamic>.from(r);
      if (copy['receipt_json'] is String) {
        try {
          copy['receipt'] = jsonDecode(copy['receipt_json'] as String);
        } catch (_) {}
      }
      return copy;
    }).toList();
  }

  // ─── Sync Queue Operations (Section 6) ──────────────────────────────────────
  Future<void> enqueueOperation({
    required String operationId,
    required String userId,
    required String operationType,
    required String localEntityId,
    required String idempotencyKey,
    required Map<String, dynamic> payload,
  }) async {
    await database.insert(
      'offline_sync_queue',
      {
        'operation_id': operationId,
        'user_id': userId,
        'operation_type': operationType,
        'local_entity_id': localEntityId,
        'idempotency_key': idempotencyKey,
        'payload_json': jsonEncode(payload),
        'created_at': DateTime.now().toIso8601String(),
        'attempt_count': 0,
        'status': 'QUEUED',
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<List<Map<String, dynamic>>> getPendingQueueOperations([String? userId]) async {
    String where = "status IN ('QUEUED', 'SYNC_FAILED', 'pending', 'failed')";
    List<dynamic> whereArgs = [];
    if (userId != null && userId.isNotEmpty) {
      where += " AND user_id = ?";
      whereArgs.add(userId);
    }
    return database.query(
      'offline_sync_queue',
      where: where,
      whereArgs: whereArgs.isNotEmpty ? whereArgs : null,
      orderBy: 'created_at ASC',
    );
  }

  Future<void> updateQueueOperationStatus(
    String operationId,
    String status, {
    String? error,
    DateTime? nextRetryAt,
  }) async {
    final now = DateTime.now().toIso8601String();
    await database.rawUpdate(
      '''
      UPDATE offline_sync_queue
      SET attempt_count = attempt_count + 1,
          status = ?,
          last_attempt_at = ?,
          last_error = ?,
          next_retry_at = ?
      WHERE operation_id = ?
      ''',
      [
        status,
        now,
        error,
        nextRetryAt?.toIso8601String(),
        operationId,
      ],
    );
  }

  // ─── Sync Logging ────────────────────────────────────────────────────────────

  Future<void> logSyncEvent(
    String draftId,
    String action,
    String status, {
    String? errorCode,
    String? errorMessage,
  }) async {
    await database.insert('offline_sync_log', {
      'id': 'log-${DateTime.now().microsecondsSinceEpoch}-${draftId.length >= 8 ? draftId.substring(0, 8) : draftId}-${math.Random().nextInt(1000000)}',
      'draft_id': draftId,
      'action': action,
      'status': status,
      'error_code': errorCode,
      'error_message': errorMessage,
      'timestamp': DateTime.now().toIso8601String(),
    });
  }

  Future<List<Map<String, dynamic>>> getSyncLogs(String draftId) async {
    return database.query(
      'offline_sync_log',
      where: 'draft_id = ?',
      whereArgs: [draftId],
      orderBy: 'timestamp DESC',
    );
  }

  Future<void> clearAll() async {
    if (!isReady) return;
    await database.delete('offline_result_drafts');
    await database.delete('offline_assignments');
    await database.delete('offline_contests');
    await database.delete('offline_elections');
    await database.delete('offline_parties');
    await database.delete('offline_user_profile');
    await database.delete('offline_sync_queue');
    await database.delete('offline_submission_receipts');
    await database.delete('offline_sync_log');
  }

  Future<void> close() async {
    if (_db != null && _db!.isOpen) {
      await _db!.close();
      _db = null;
    }
  }
}
