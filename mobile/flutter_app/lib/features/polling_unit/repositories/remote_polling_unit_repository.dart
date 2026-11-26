// lib/features/polling_unit/repositories/remote_polling_unit_repository.dart
// Production PollingUnitRepository connecting to Cloudflare Worker backend and SQLite local cache

import '../../../core/storage/offline_database_service.dart';
import '../models/polling_unit_assignment.dart';
import '../models/result_submission.dart';
import '../services/polling_unit_remote_service.dart';
import 'polling_unit_repository.dart';

class RemotePollingUnitRepository implements PollingUnitRepository {
  RemotePollingUnitRepository({
    PollingUnitRemoteService? service,
    OfflineDatabaseService? databaseService,
  })  : _service = service ?? PollingUnitRemoteService(),
        _dbService = databaseService ?? OfflineDatabaseService();

  final PollingUnitRemoteService _service;
  final OfflineDatabaseService _dbService;

  PollingUnitAssignment? _cachedAssignment;
  ResultSubmission? _cachedResult;

  @override
  Future<PollingUnitAssignment> getAssignment() async {
    if (_cachedAssignment != null) return _cachedAssignment!;

    // 1. Try local offline SQLite database first for instant responsiveness
    try {
      if (_dbService.isReady) {
        final local = await _dbService.getCachedAssignment();
        if (local != null) {
          _cachedAssignment = PollingUnitAssignment(
            pollingUnitId: (local['polling_unit_code'] ?? local['id'] ?? '') as String,
            pollingUnitName: (local['polling_unit_name'] ?? 'Assigned Polling Unit') as String,
            ward: (local['ward_name'] ?? local['ward_code'] ?? '') as String,
            lga: (local['lga_name'] ?? local['lga_code'] ?? '') as String,
            state: (local['state_name'] ?? local['state_code'] ?? '') as String,
            delimitationCode: (local['delimitation_code'] ?? '') as String,
          );
        }
      }
    } catch (_) {}

    // 2. Fetch fresh assignment from real Cloudflare backend
    try {
      final records = await _service.getMyRecords();
      final assignmentMap = records['assignment'] as Map<String, dynamic>?;
      if (assignmentMap != null) {
        final fresh = PollingUnitAssignment(
          pollingUnitId: (assignmentMap['pollingUnitId'] ?? assignmentMap['polling_unit_code'] ?? '') as String,
          pollingUnitName: (assignmentMap['pollingUnitName'] ?? assignmentMap['polling_unit_name'] ?? 'Assigned Polling Unit') as String,
          ward: (assignmentMap['ward'] ?? assignmentMap['ward_name'] ?? '') as String,
          lga: (assignmentMap['lga'] ?? assignmentMap['lga_name'] ?? '') as String,
          state: (assignmentMap['state'] ?? assignmentMap['state_name'] ?? '') as String,
          delimitationCode: (assignmentMap['delimitationCode'] ?? assignmentMap['delimitation_code'] ?? '') as String,
          location: assignmentMap['location'] as String?,
        );
        _cachedAssignment = fresh;
        try {
          if (_dbService.isReady) {
            await _dbService.cacheAssignment({
              'polling_unit_code': fresh.pollingUnitId,
              'polling_unit_name': fresh.pollingUnitName,
              'ward_name': fresh.ward,
              'lga_name': fresh.lga,
              'state_name': fresh.state,
              'delimitation_code': fresh.delimitationCode,
            });
          }
        } catch (_) {}
        return fresh;
      }
    } catch (_) {}

    // 3. Fallback to cached or throw
    if (_cachedAssignment != null) return _cachedAssignment!;
    throw Exception('No assigned polling unit found for this officer account.');
  }

  @override
  Future<ResultSubmission?> getCurrentResult() async {
    if (_cachedResult != null) return _cachedResult!;

    try {
      final records = await _service.getMyRecords();
      final submissions = (records['submissions'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .toList() ??
          [];

      if (submissions.isNotEmpty) {
        final latest = submissions.first;
        final statusStr = latest['status'] as String? ?? 'submitted';
        final status = statusStr == 'verified'
            ? ResultStatus.verified
            : ResultStatus.submitted;

        final res = ResultSubmission(
          id: (latest['id'] ?? latest['submissionId'] ?? '') as String,
          status: status,
          submittedAt: latest['submittedAt'] != null
              ? DateTime.tryParse(latest['submittedAt'] as String)
              : DateTime.now(),
          registeredVoters: latest['registeredVoters'] as int?,
          accreditedVoters: latest['accreditedVoters'] as int?,
          ballotsCast: latest['ballotsCast'] as int? ?? latest['totalVotesCast'] as int?,
          rejectedVotes: latest['rejectedVotes'] as int? ?? latest['rejectedBallots'] as int?,
          validVotes: latest['validVotes'] as int? ?? latest['totalValidVotes'] as int?,
        );
        _cachedResult = res;
        return res;
      }
    } catch (_) {}

    // No submission yet
    return ResultSubmission.initial();
  }

  @override
  Future<String> getEvidenceDownloadUrl(String objectKey) async {
    return '/api/v2/evidence/$objectKey/download';
  }

  @override
  void reset() {
    _cachedAssignment = null;
    _cachedResult = null;
  }
}
