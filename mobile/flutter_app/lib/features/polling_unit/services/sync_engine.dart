// lib/features/polling_unit/services/sync_engine.dart
// Phase 5 Offline Synchronization Engine with Revalidation, Idempotency & Conflict Handling

import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import '../../../core/storage/offline_database_service.dart';
import '../../result_submission/models/offline_result_draft.dart';
import 'polling_unit_remote_service.dart';

enum SyncEventStatus {
  idle,
  syncing,
  success,
  conflict,
  error,
}

class SyncEvent {
  const SyncEvent({
    required this.status,
    required this.message,
    this.draftId,
    this.confirmationCode,
    this.conflictReason,
  });

  final SyncEventStatus status;
  final String message;
  final String? draftId;
  final String? confirmationCode;
  final String? conflictReason;
}

class SyncEngine extends ChangeNotifier {
  SyncEngine({
    required OfflineDatabaseService databaseService,
    PollingUnitRemoteService? remoteService,
    this.baseUrl = 'http://127.0.0.1:8787',
    String Function()? tokenProvider,
    HttpClient? testHttpClient,
  })  : _db = databaseService,
        _remoteService = remoteService ?? PollingUnitRemoteService(baseUrl: baseUrl),
        _tokenProvider = tokenProvider,
        _testHttpClient = testHttpClient;

  final OfflineDatabaseService _db;
  final PollingUnitRemoteService _remoteService;
  PollingUnitRemoteService get remoteService => _remoteService;
  final String baseUrl;
  final String Function()? _tokenProvider;
  final HttpClient? _testHttpClient;

  bool _isOnline = true;
  bool _isSyncing = false;
  int _pendingCount = 0;
  String? _syncStatusMessage;
  SyncEvent? _lastEvent;
  Timer? _connectivityTimer;

  bool get isOnline => _isOnline;
  bool get isSyncing => _isSyncing;
  int get pendingCount => _pendingCount;
  String? get syncStatusMessage => _syncStatusMessage;
  SyncEvent? get lastEvent => _lastEvent;

  // ─── Lifecycle & Connectivity ──────────────────────────────────────────────

  Future<void> initialize() async {
    if (!_db.isReady) {
      await _db.init();
    }
    await refreshPendingCount();
    await checkConnectivity();

    // Check connectivity periodically (every 30 seconds)
    _connectivityTimer?.cancel();
    _connectivityTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      checkConnectivity();
    });
  }

  @override
  void dispose() {
    _connectivityTimer?.cancel();
    super.dispose();
  }

  void setOnlineStatus(bool online) {
    if (_isOnline != online) {
      _isOnline = online;
      notifyListeners();
      if (_isOnline && _pendingCount > 0 && !_isSyncing) {
        syncNow();
      }
    }
  }

  Future<bool> checkConnectivity() async {
    if (kIsWeb) {
      setOnlineStatus(true);
      return true;
    }
    try {
      final client = _testHttpClient ?? HttpClient();
      client.connectionTimeout = const Duration(seconds: 3);
      final uri = Uri.parse('$baseUrl/api/v2/health');
      final req = await client.getUrl(uri);
      final res = await req.close();
      final online = res.statusCode == 200;
      setOnlineStatus(online);
      return online;
    } catch (_) {
      setOnlineStatus(false);
      return false;
    }
  }

  Future<void> refreshPendingCount() async {
    if (!_db.isReady) return;
    try {
      final pending = await _db.getPendingSyncDrafts();
      _pendingCount = pending.length;
      notifyListeners();
    } catch (_) {}
  }

  // ─── Pre-population / Cache Pull ────────────────────────────────────────────

  Future<bool> pullAssignmentsAndElections() async {
    final token = _tokenProvider?.call();
    if (token == null || token.isEmpty) return false;

    try {
      final client = _testHttpClient ?? HttpClient();
      client.connectionTimeout = const Duration(seconds: 5);
      final uri = Uri.parse('$baseUrl/api/v2/sync/pull');
      final req = await client.getUrl(uri);
      req.headers.set(HttpHeaders.authorizationHeader, 'Bearer $token');
      final res = await req.close();

      if (res.statusCode == 200) {
        final bodyStr = await res.transform(utf8.decoder).join();
        final json = jsonDecode(bodyStr) as Map<String, dynamic>;
        final data = json['data'] as Map<String, dynamic>;

        // Cache elections
        if (data['elections'] is List) {
          final list = List<Map<String, dynamic>>.from(data['elections']);
          await _db.cacheElections(list);
        }

        // Cache contests
        if (data['contests'] is List) {
          final list = List<Map<String, dynamic>>.from(data['contests']);
          await _db.cacheContests(list);
        }

        // Cache assignments
        if (data['assignments'] is List && (data['assignments'] as List).isNotEmpty) {
          final list = List<Map<String, dynamic>>.from(data['assignments']);
          await _db.cacheAssignment(list.first);
        }

        // Cache user profile
        if (data['user'] is Map) {
          await _db.cacheUserProfile(Map<String, dynamic>.from(data['user'] as Map));
        }

        // Cache political parties
        if (data['parties'] is List) {
          final list = List<Map<String, dynamic>>.from(data['parties'] as List);
          await _db.cacheParties(list);
        }

        return true;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  // ─── Synchronization Engine Execution ──────────────────────────────────────

  Future<void> syncNow() async {
    if (_isSyncing) return;
    if (!_db.isReady) {
      await _db.init();
    }

    _isSyncing = true;
    _syncStatusMessage = 'Checking connection...';
    notifyListeners();

    try {
      final online = await checkConnectivity();
      if (!online) {
        _syncStatusMessage = 'Offline: Results remain saved securely on this device.';
        _isSyncing = false;
        notifyListeners();
        return;
      }

      final pendingDrafts = await _db.getPendingSyncDrafts();
      _pendingCount = pendingDrafts.length;
      if (pendingDrafts.isEmpty) {
        _syncStatusMessage = null;
        _isSyncing = false;
        notifyListeners();
        return;
      }

      for (int i = 0; i < pendingDrafts.length; i++) {
        final draft = pendingDrafts[i];
        _syncStatusMessage = 'Syncing record ${i + 1} of ${pendingDrafts.length}...';
        notifyListeners();

        await _syncSingleDraft(draft);
      }

      await refreshPendingCount();
    } finally {
      _isSyncing = false;
      _syncStatusMessage = null;
      notifyListeners();
    }
  }

  Future<void> _syncSingleDraft(OfflineResultDraft draft) async {
    final token = _tokenProvider?.call();
    await _db.updateDraftSyncStatus(draft.id, 'syncing');
    await _db.logSyncEvent(draft.id, 'SYNC_ATTEMPT', 'in_progress');

    try {
      // 1. Upload Photo Evidence if not uploaded yet
      String? photoEvId = draft.photoEvidenceId;
      if (photoEvId == null && draft.photoLocalPath != null) {
        photoEvId = await _uploadEvidenceFile(
          localPath: draft.photoLocalPath!,
          mimeType: 'image/jpeg',
          evidenceType: 'result_photo',
          contestId: draft.contestId,
          delimitationCode: draft.delimitationCode,
          token: token,
        );
        if (photoEvId != null) {
          draft.photoEvidenceId = photoEvId;
          await _db.updateDraftEvidenceIds(draft.id, photoEvidenceId: photoEvId);
        }
      }

      // 2. Upload Video Evidence if not uploaded yet
      String? videoEvId = draft.videoEvidenceId;
      if (videoEvId == null && draft.videoLocalPath != null) {
        videoEvId = await _uploadEvidenceFile(
          localPath: draft.videoLocalPath!,
          mimeType: 'video/mp4',
          evidenceType: 'declaration_video',
          contestId: draft.contestId,
          delimitationCode: draft.delimitationCode,
          durationSeconds: draft.videoDurationSeconds,
          token: token,
        );
        if (videoEvId != null) {
          draft.videoEvidenceId = videoEvId;
          await _db.updateDraftEvidenceIds(draft.id, videoEvidenceId: videoEvId);
        }
      }

      // 3. Resolve Delimitation Codes
      final delimParts = (draft.delimitationCode ?? 'FC-06-01-001').split('-');
      final stateCode = delimParts.isNotEmpty ? delimParts[0] : 'FC';
      final lgaCode = delimParts.length > 1 ? delimParts[1] : '06';
      final wardCode = delimParts.length > 2 ? delimParts[2] : '01';
      final puCode = delimParts.length > 3 ? delimParts[3] : '001';

      // 4. Submit Official Result to Backend
      final evidenceIds = [photoEvId, videoEvId].whereType<String>().toList();
      final payload = {
        'contestId': draft.contestId,
        'stateCode': stateCode,
        'lgaCode': lgaCode,
        'wardCode': wardCode,
        'pollingUnitCode': puCode,
        'registeredVoters': draft.registeredVoters,
        'accreditedVoters': draft.accreditedVoters,
        'ballotsIssued': draft.ballotsIssued,
        'ballotsUnused': draft.ballotsUnused,
        'spoiledBallots': draft.spoiledBallots,
        'rejectedBallots': draft.rejectedBallots,
        'partyVotes': draft.partyVotes.entries
            .map((e) => {'partyId': e.key, 'voteCount': e.value})
            .toList(),
        if (evidenceIds.isNotEmpty) 'evidenceFileIds': evidenceIds,
      };

      final client = _testHttpClient ?? HttpClient();
      client.connectionTimeout = const Duration(seconds: 10);
      final uri = Uri.parse('$baseUrl/api/v2/results');
      final req = await client.postUrl(uri);
      req.headers.set(HttpHeaders.contentTypeHeader, 'application/json');
      req.headers.set('Idempotency-Key', draft.idempotencyKey);
      if (token != null && token.isNotEmpty) {
        req.headers.set(HttpHeaders.authorizationHeader, 'Bearer $token');
      }

      req.write(jsonEncode(payload));
      final res = await req.close();
      final resBody = await res.transform(utf8.decoder).join();
      final Map<String, dynamic> resJson = jsonDecode(resBody) as Map<String, dynamic>;

      if (res.statusCode == 201 || res.statusCode == 200) {
        // Confirmed submission (or idempotent acknowledgment)
        final data = resJson['data'] as Map<String, dynamic>;
        final confirmationCode = data['confirmationCode'] as String;
        final submissionId = data['submissionId'] as String;
        final serverTimestamp = data['serverTimestamp'] as String? ?? DateTime.now().toIso8601String();

        await _db.updateDraftSyncStatus(
          draft.id,
          'synced',
          confirmationCode: confirmationCode,
          serverSubId: submissionId,
          serverTimestamp: serverTimestamp,
        );
        await _db.logSyncEvent(draft.id, 'RESULT_SYNCED', 'success');

        // Persist authoritative server submission receipt locally
        try {
          await _db.saveSubmissionReceipt(
            submissionId: submissionId,
            draftId: draft.id,
            confirmationCode: confirmationCode,
            contestId: draft.contestId,
            delimitationCode: draft.delimitationCode ?? '$stateCode-$lgaCode-$wardCode-$puCode',
            totalValidVotes: draft.totalValidVotes,
            totalVotesCast: draft.totalVotesCast,
            serverTimestamp: serverTimestamp,
            receiptJson: data,
          );
        } catch (_) {}

        _lastEvent = SyncEvent(
          status: SyncEventStatus.success,
          message: 'Official result confirmed by server: $confirmationCode',
          draftId: draft.id,
          confirmationCode: confirmationCode,
        );
        notifyListeners();
      } else if (res.statusCode == 409) {
        // Conflict: Server already has a result for this PU & contest. Preserve local data!
        final err = resJson['error'] as Map<String, dynamic>?;
        final conflictMsg = err?['message'] as String? ??
            'A result was already submitted for this contest. Local figures have been preserved.';

        await _db.updateDraftSyncStatus(
          draft.id,
          'conflict',
          conflictReason: conflictMsg,
        );
        await _db.logSyncEvent(
          draft.id,
          'SYNC_CONFLICT',
          'conflict',
          errorCode: 'CONFLICT_SUBMISSION_EXISTS',
          errorMessage: conflictMsg,
        );

        _lastEvent = SyncEvent(
          status: SyncEventStatus.conflict,
          message: conflictMsg,
          draftId: draft.id,
          conflictReason: conflictMsg,
        );
        notifyListeners();
      } else if (res.statusCode == 403) {
        // Forbidden: Revoked assignment or suspended account
        final err = resJson['error'] as Map<String, dynamic>?;
        final errMsg = err?['message'] as String? ?? 'Authorization revoked or account suspended.';

        await _db.updateDraftSyncStatus(
          draft.id,
          'failed',
          error: errMsg,
        );
        await _db.logSyncEvent(
          draft.id,
          'SYNC_FORBIDDEN',
          'failed',
          errorCode: err?['code'] as String? ?? 'FORBIDDEN',
          errorMessage: errMsg,
        );

        _lastEvent = SyncEvent(
          status: SyncEventStatus.error,
          message: errMsg,
          draftId: draft.id,
        );
        notifyListeners();
      } else if (res.statusCode == 401) {
        // Session expired while offline: preserve draft, require reauthentication
        const errMsg = 'Session expired. Please re-authenticate before syncing.';
        await _db.updateDraftSyncStatus(
          draft.id,
          'failed',
          error: errMsg,
        );
        await _db.logSyncEvent(
          draft.id,
          'SYNC_SESSION_EXPIRED',
          'failed',
          errorCode: 'UNAUTHORIZED',
          errorMessage: errMsg,
        );

        _lastEvent = SyncEvent(
          status: SyncEventStatus.error,
          message: errMsg,
          draftId: draft.id,
        );
        notifyListeners();
      } else {
        // Validation error or bad request (400)
        final err = resJson['error'] as Map<String, dynamic>?;
        final errMsg = err?['message'] as String? ?? 'Submission rejected by server validation.';

        await _db.updateDraftSyncStatus(
          draft.id,
          'failed',
          error: errMsg,
        );
        await _db.logSyncEvent(
          draft.id,
          'SYNC_REJECTED',
          'failed',
          errorCode: err?['code'] as String? ?? 'REJECTED',
          errorMessage: errMsg,
        );

        _lastEvent = SyncEvent(
          status: SyncEventStatus.error,
          message: errMsg,
          draftId: draft.id,
        );
        notifyListeners();
      }
    } catch (e) {
      // Network failure, timeout, or connection error: increment retry count, keep pending
      final errorStr = e.toString();
      await _db.incrementDraftRetryCount(draft.id, 'Connection error: retrying automatically');
      await _db.logSyncEvent(
        draft.id,
        'SYNC_RETRY_SCHEDULED',
        'pending',
        errorMessage: errorStr,
      );

      _lastEvent = SyncEvent(
        status: SyncEventStatus.error,
        message: 'Network connection interrupted. Result preserved on device and scheduled for retry.',
        draftId: draft.id,
      );
      notifyListeners();
    }
  }

  // ─── Evidence Upload Helper with SHA-256 Hashing ────────────────────────────

  Future<String?> _uploadEvidenceFile({
    required String localPath,
    required String mimeType,
    required String evidenceType,
    required String contestId,
    String? delimitationCode,
    int? durationSeconds,
    String? token,
  }) async {
    try {
      Uint8List bytes;
      if (!kIsWeb) {
        final file = File(localPath);
        if (!await file.exists()) return null;
        bytes = await file.readAsBytes();
      } else {
        bytes = Uint8List.fromList([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      }

      // Compute client-side SHA-256 hash for integrity verification
      final digest = sha256.convert(bytes);
      final calculatedHash = digest.toString();

      final client = _testHttpClient ?? HttpClient();
      client.connectionTimeout = const Duration(seconds: 15);
      final uri = Uri.parse('$baseUrl/api/v2/evidence/upload');
      final req = await client.postUrl(uri);
      req.headers.set(HttpHeaders.contentTypeHeader, 'application/json');
      if (token != null && token.isNotEmpty) {
        req.headers.set(HttpHeaders.authorizationHeader, 'Bearer $token');
      }

      final body = {
        'fileBase64': base64Encode(bytes),
        'mimeType': mimeType,
        'evidenceType': evidenceType,
        'contestId': contestId,
        'clientSha256': calculatedHash,
        if (durationSeconds != null) 'durationSeconds': durationSeconds,
      };

      req.write(jsonEncode(body));
      final res = await req.close();
      if (res.statusCode == 201 || res.statusCode == 200) {
        final resStr = await res.transform(utf8.decoder).join();
        final json = jsonDecode(resStr) as Map<String, dynamic>;
        final data = json['data'] as Map<String, dynamic>;
        final evId = (data['id'] ?? data['evidenceId']) as String;

        // Trigger server-side SHA-256 verification against Cloudflare R2
        try {
          final verifyUri = Uri.parse('$baseUrl/api/v2/evidence/$evId/verify');
          final verifyReq = await client.postUrl(verifyUri);
          if (token != null && token.isNotEmpty) {
            verifyReq.headers.set(HttpHeaders.authorizationHeader, 'Bearer $token');
          }
          final verifyRes = await verifyReq.close();
          await verifyRes.drain();
        } catch (_) {}

        return evId;
      }
      return null;
    } catch (_) {
      return null;
    }
  }
}
