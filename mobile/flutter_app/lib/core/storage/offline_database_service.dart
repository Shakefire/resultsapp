// lib/core/storage/offline_database_service.dart
// Phase 5 Persistent SQLite Offline Storage Service

import 'dart:io';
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
          version: 1,
          onCreate: (db, version) async {
            await _createTables(db);
          },
        ),
      );
    } finally {
      _isInitializing = false;
    }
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

    // 4. Offline Result Drafts Persistence Table
    await db.execute('''
      CREATE TABLE IF NOT EXISTS offline_result_drafts (
        id TEXT PRIMARY KEY,
        polling_unit_id TEXT NOT NULL,
        election_id TEXT NOT NULL,
        contest_id TEXT NOT NULL,
        delimitation_code TEXT,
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

    // 5. Offline Sync Audit Log Table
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

  Future<void> saveDraft(OfflineResultDraft draft) async {
    draft.updatedAt = DateTime.now();
    await database.insert(
      'offline_result_drafts',
      draft.toDbMap(),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<OfflineResultDraft?> getDraft(String id) async {
    final rows = await database.query(
      'offline_result_drafts',
      where: 'id = ?',
      whereArgs: [id],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return OfflineResultDraft.fromDbMap(rows.first);
  }

  Future<OfflineResultDraft?> getDraftForPuAndContest(
    String pollingUnitId,
    String contestId, [
    String? electionId,
  ]) async {
    String where = 'polling_unit_id = ? AND contest_id = ?';
    List<dynamic> whereArgs = [pollingUnitId, contestId];
    if (electionId != null && electionId.isNotEmpty) {
      where += ' AND election_id = ?';
      whereArgs.add(electionId);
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
  }) async {
    String? where;
    List<dynamic>? whereArgs;

    if (pollingUnitId != null && syncStatus != null) {
      where = 'polling_unit_id = ? AND sync_status = ?';
      whereArgs = [pollingUnitId, syncStatus];
    } else if (pollingUnitId != null) {
      where = 'polling_unit_id = ?';
      whereArgs = [pollingUnitId];
    } else if (syncStatus != null) {
      where = 'sync_status = ?';
      whereArgs = [syncStatus];
    }

    final rows = await database.query(
      'offline_result_drafts',
      where: where,
      whereArgs: whereArgs,
      orderBy: 'updated_at DESC',
    );
    return rows.map((r) => OfflineResultDraft.fromDbMap(r)).toList();
  }

  Future<List<OfflineResultDraft>> getPendingSyncDrafts() async {
    final rows = await database.query(
      'offline_result_drafts',
      where: "sync_status IN ('pending', 'syncing', 'failed')",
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

  // ─── Sync Logging ────────────────────────────────────────────────────────────

  Future<void> logSyncEvent(
    String draftId,
    String action,
    String status, {
    String? errorCode,
    String? errorMessage,
  }) async {
    await database.insert('offline_sync_log', {
      'id': 'log-${DateTime.now().millisecondsSinceEpoch}-${draftId.substring(0, 8)}',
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
    await database.delete('offline_sync_log');
  }

  Future<void> close() async {
    if (_db != null && _db!.isOpen) {
      await _db!.close();
      _db = null;
    }
  }
}
