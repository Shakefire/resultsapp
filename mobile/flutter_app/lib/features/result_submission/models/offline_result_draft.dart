// lib/features/result_submission/models/offline_result_draft.dart
// Phase 5 Persistent Offline Result Draft Model with Synchronization State

import 'dart:convert';
import 'result_figures.dart';
import 'evidence_metadata.dart';
import 'location_snapshot.dart';
import 'submission_state.dart';

class OfflineResultDraft {
  OfflineResultDraft({
    required this.id,
    required this.pollingUnitId,
    required this.electionId,
    required this.contestId,
    this.delimitationCode,
    this.userId,
    this.isProvisional = false,
    this.registeredVoters = 0,
    this.accreditedVoters = 0,
    this.ballotsIssued,
    this.ballotsUnused,
    this.spoiledBallots,
    this.rejectedBallots = 0,
    Map<String, int>? partyVotes,
    this.photoLocalPath,
    this.photoSha256,
    this.photoFileSize,
    this.photoEvidenceId,
    this.videoLocalPath,
    this.videoSha256,
    this.videoFileSize,
    this.videoDurationSeconds,
    this.videoEvidenceId,
    this.latitude,
    this.longitude,
    this.accuracyMeters,
    DateTime? deviceTimestamp,
    String? idempotencyKey,
    this.syncStatus = 'draft',
    this.retryCount = 0,
    this.lastSyncError,
    this.conflictReason,
    this.serverSubmissionId,
    this.serverConfirmationCode,
    this.serverTimestamp,
    DateTime? createdAt,
    DateTime? updatedAt,
  })  : partyVotes = partyVotes ?? {},
        deviceTimestamp = deviceTimestamp ?? DateTime.now(),
        idempotencyKey = idempotencyKey ?? 'IDEM-$pollingUnitId-$contestId-${DateTime.now().millisecondsSinceEpoch}',
        createdAt = createdAt ?? DateTime.now(),
        updatedAt = updatedAt ?? DateTime.now();

  final String id;
  final String pollingUnitId;
  String electionId;
  String contestId;
  String? delimitationCode;
  String? userId;
  bool isProvisional;

  int registeredVoters;
  int accreditedVoters;
  int? ballotsIssued;
  int? ballotsUnused;
  int? spoiledBallots;
  int rejectedBallots;
  Map<String, int> partyVotes;

  String? photoLocalPath;
  String? photoSha256;
  int? photoFileSize;
  String? photoEvidenceId;

  String? videoLocalPath;
  String? videoSha256;
  int? videoFileSize;
  int? videoDurationSeconds;
  String? videoEvidenceId;

  double? latitude;
  double? longitude;
  double? accuracyMeters;
  DateTime deviceTimestamp;

  String idempotencyKey;
  String syncStatus; // 'draft', 'pending', 'syncing', 'synced', 'conflict', 'failed'
  int retryCount;
  String? lastSyncError;
  String? conflictReason;
  String? serverSubmissionId;
  String? serverConfirmationCode;
  String? serverTimestamp;

  DateTime createdAt;
  DateTime updatedAt;

  // ─── Status Getters ──────────────────────────────────────────────────────────
  bool get isDraft => syncStatus == 'draft' || syncStatus == 'LOCAL_DRAFT';
  bool get isPending => syncStatus == 'pending' || syncStatus == 'QUEUED';
  bool get isSyncing => syncStatus == 'syncing' || syncStatus == 'SYNCING';
  bool get isSynced => syncStatus == 'synced' || syncStatus == 'SERVER_CONFIRMED';
  bool get isServerConfirmed => isSynced;
  bool get isConflict => syncStatus == 'conflict' || syncStatus == 'CONFLICT';
  bool get isFailed => syncStatus == 'failed' || syncStatus == 'SYNC_FAILED';

  bool get hasFigures => partyVotes.isNotEmpty && (accreditedVoters > 0 || totalValidVotes > 0);
  bool get hasPhoto => photoLocalPath != null && photoLocalPath!.isNotEmpty;
  bool get hasVideo => videoLocalPath != null && videoLocalPath!.isNotEmpty;
  bool get hasLocation => latitude != null && longitude != null;

  int get totalValidVotes => partyVotes.values.fold(0, (sum, count) => sum + count);
  int get totalVotesCast => totalValidVotes + rejectedBallots;

  bool get isComplete => hasFigures && hasPhoto && hasVideo && hasLocation;

  String get syncStatusDisplay {
    switch (syncStatus.toUpperCase()) {
      case 'DRAFT':
      case 'LOCAL_DRAFT':
        return 'Draft (Working Offline)';
      case 'PENDING':
      case 'QUEUED':
        return 'Saved Locally — Pending Sync';
      case 'SYNCING':
        return 'Synchronizing...';
      case 'SYNCED':
      case 'SERVER_CONFIRMED':
        return 'Confirmed by Server';
      case 'CONFLICT':
        return 'Sync Conflict (Preserved Locally)';
      case 'FAILED':
      case 'SYNC_FAILED':
        return 'Sync Failed';
      default:
        return syncStatus;
    }
  }

  // ─── Database Serialization ─────────────────────────────────────────────────
  Map<String, dynamic> toDbMap() {
    return {
      'id': id,
      'polling_unit_id': pollingUnitId,
      'election_id': electionId,
      'contest_id': contestId,
      'delimitation_code': delimitationCode,
      'user_id': userId,
      'is_provisional': isProvisional ? 1 : 0,
      'registered_voters': registeredVoters,
      'accredited_voters': accreditedVoters,
      'ballots_issued': ballotsIssued,
      'ballots_unused': ballotsUnused,
      'spoiled_ballots': spoiledBallots,
      'rejected_ballots': rejectedBallots,
      'total_valid_votes': totalValidVotes,
      'total_votes_cast': totalVotesCast,
      'party_votes_json': jsonEncode(partyVotes),
      'photo_local_path': photoLocalPath,
      'photo_sha256': photoSha256,
      'photo_file_size': photoFileSize,
      'photo_evidence_id': photoEvidenceId,
      'video_local_path': videoLocalPath,
      'video_sha256': videoSha256,
      'video_file_size': videoFileSize,
      'video_duration_seconds': videoDurationSeconds,
      'video_evidence_id': videoEvidenceId,
      'latitude': latitude,
      'longitude': longitude,
      'accuracy_meters': accuracyMeters,
      'device_timestamp': deviceTimestamp.toIso8601String(),
      'idempotency_key': idempotencyKey,
      'sync_status': syncStatus,
      'retry_count': retryCount,
      'last_sync_error': lastSyncError,
      'conflict_reason': conflictReason,
      'server_submission_id': serverSubmissionId,
      'server_confirmation_code': serverConfirmationCode,
      'server_timestamp': serverTimestamp,
      'created_at': createdAt.toIso8601String(),
      'updated_at': updatedAt.toIso8601String(),
    };
  }

  factory OfflineResultDraft.fromDbMap(Map<String, dynamic> map) {
    Map<String, int> partyVotesParsed = {};
    if (map['party_votes_json'] != null) {
      try {
        final decoded = jsonDecode(map['party_votes_json'] as String);
        if (decoded is Map) {
          partyVotesParsed = decoded.map((k, v) => MapEntry(k.toString(), (v as num).toInt()));
        }
      } catch (_) {}
    }

    return OfflineResultDraft(
      id: map['id'] as String,
      pollingUnitId: map['polling_unit_id'] as String,
      electionId: map['election_id'] as String,
      contestId: map['contest_id'] as String? ?? 'CONT-PRES-2027',
      delimitationCode: map['delimitation_code'] as String?,
      userId: map['user_id'] as String?,
      isProvisional: (map['is_provisional'] as num?)?.toInt() == 1,
      registeredVoters: (map['registered_voters'] as num?)?.toInt() ?? 0,
      accreditedVoters: (map['accredited_voters'] as num?)?.toInt() ?? 0,
      ballotsIssued: (map['ballots_issued'] as num?)?.toInt(),
      ballotsUnused: (map['ballots_unused'] as num?)?.toInt(),
      spoiledBallots: (map['spoiled_ballots'] as num?)?.toInt(),
      rejectedBallots: (map['rejected_ballots'] as num?)?.toInt() ?? 0,
      partyVotes: partyVotesParsed,
      photoLocalPath: map['photo_local_path'] as String?,
      photoSha256: map['photo_sha256'] as String?,
      photoFileSize: (map['photo_file_size'] as num?)?.toInt(),
      photoEvidenceId: map['photo_evidence_id'] as String?,
      videoLocalPath: map['video_local_path'] as String?,
      videoSha256: map['video_sha256'] as String?,
      videoFileSize: (map['video_file_size'] as num?)?.toInt(),
      videoDurationSeconds: (map['video_duration_seconds'] as num?)?.toInt(),
      videoEvidenceId: map['video_evidence_id'] as String?,
      latitude: (map['latitude'] as num?)?.toDouble(),
      longitude: (map['longitude'] as num?)?.toDouble(),
      accuracyMeters: (map['accuracy_meters'] as num?)?.toDouble(),
      deviceTimestamp: map['device_timestamp'] != null
          ? DateTime.tryParse(map['device_timestamp'] as String) ?? DateTime.now()
          : DateTime.now(),
      idempotencyKey: map['idempotency_key'] as String?,
      syncStatus: map['sync_status'] as String? ?? 'draft',
      retryCount: (map['retry_count'] as num?)?.toInt() ?? 0,
      lastSyncError: map['last_sync_error'] as String?,
      conflictReason: map['conflict_reason'] as String?,
      serverSubmissionId: map['server_submission_id'] as String?,
      serverConfirmationCode: map['server_confirmation_code'] as String?,
      serverTimestamp: map['server_timestamp'] as String?,
      createdAt: map['created_at'] != null
          ? DateTime.tryParse(map['created_at'] as String) ?? DateTime.now()
          : DateTime.now(),
      updatedAt: map['updated_at'] != null
          ? DateTime.tryParse(map['updated_at'] as String) ?? DateTime.now()
          : DateTime.now(),
    );
  }

  ResultFigures toResultFigures() {
    return ResultFigures(
      registeredVoters: registeredVoters,
      accreditedVoters: accreditedVoters,
      ballotPapersIssued: ballotsIssued ?? 0,
      ballotPapersUnused: ballotsUnused ?? 0,
      spoiledBallots: spoiledBallots ?? 0,
      rejectedVotes: rejectedBallots,
      partyVotes: Map<String, int>.from(partyVotes),
    );
  }

  ResultSubmissionDraft toResultSubmissionDraft() {
    SubmissionLifecycleState state;
    switch (syncStatus) {
      case 'synced':
        state = SubmissionLifecycleState.submitted;
        break;
      case 'syncing':
        state = SubmissionLifecycleState.uploading;
        break;
      case 'pending':
        state = SubmissionLifecycleState.readyForSubmission;
        break;
      case 'failed':
      case 'conflict':
        state = SubmissionLifecycleState.uploadFailed;
        break;
      case 'draft':
      default:
        state = SubmissionLifecycleState.draft;
        break;
    }

    return ResultSubmissionDraft(
      pollingUnitId: pollingUnitId,
      electionId: electionId,
      figures: toResultFigures(),
      resultPhoto: photoLocalPath != null
          ? EvidenceMetadata(
              localPath: photoLocalPath!,
              mimeType: 'image/jpeg',
              fileSize: photoFileSize ?? 0,
              hash: photoSha256,
              capturedAt: deviceTimestamp,
            )
          : null,
      declarationVideo: videoLocalPath != null
          ? EvidenceMetadata(
              localPath: videoLocalPath!,
              mimeType: 'video/mp4',
              fileSize: videoFileSize ?? 0,
              hash: videoSha256,
              durationSeconds: videoDurationSeconds,
              capturedAt: deviceTimestamp,
            )
          : null,
      location: latitude != null && longitude != null
          ? LocationSnapshot(
              latitude: latitude!,
              longitude: longitude!,
              accuracyMeters: accuracyMeters ?? 10.0,
              capturedAt: deviceTimestamp,
              isMock: false,
            )
          : null,
      deviceTimestamp: deviceTimestamp,
      state: state,
      serverConfirmationCode: serverConfirmationCode,
      uploadError: conflictReason ?? lastSyncError,
    );
  }
}
