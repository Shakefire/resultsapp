// lib/features/polling_unit/services/polling_unit_remote_service.dart
// Production Polling Unit Remote Service: Result Submission, Receipts, and History

import 'dart:io';
import 'package:flutter/foundation.dart';
import '../../../core/services/api_client.dart';
import '../../result_submission/models/evidence_metadata.dart';
import '../../result_submission/models/location_snapshot.dart';
import '../../result_submission/models/result_figures.dart';

class RemoteSubmissionReceipt {
  const RemoteSubmissionReceipt({
    required this.submissionId,
    required this.confirmationCode,
    required this.revision,
    this.serverTimestamp,
    this.delimitationCode,
    this.totalVotesCast,
    this.totalValidVotes,
  });

  final String submissionId;
  final String confirmationCode;
  final int revision;
  final String? serverTimestamp;
  final String? delimitationCode;
  final int? totalVotesCast;
  final int? totalValidVotes;
}

class PollingUnitRemoteService {
  PollingUnitRemoteService({
    ApiClient? apiClient,
    String? baseUrl,
  }) : _apiClient = apiClient ?? ApiClient(baseUrl: baseUrl);

  final ApiClient _apiClient;

  Future<Map<String, dynamic>> getMyRecords() async {
    try {
      final submissionsRes = await _apiClient.get('/api/v2/results/my-submissions');
      final syncPullRes = await _apiClient.get('/api/v2/sync/pull');

      final pullData = syncPullRes['data'] as Map<String, dynamic>? ?? {};
      final assignments = (pullData['assignments'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .toList() ??
          [];

      final primary = assignments.firstWhere(
        (a) => a['isActive'] == true && a['role'] == 'ELECTION_OFFICER',
        orElse: () => assignments.isNotEmpty ? assignments.first : <String, dynamic>{},
      );

      final state = primary['stateCode'] as String?;
      final lga = primary['lgaCode'] as String?;
      final ward = primary['wardCode'] as String?;
      final pu = primary['pollingUnitCode'] as String?;

      final submissionsList = (submissionsRes['data'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .toList() ??
          [];

      final hasAssignment = state != null && state.isNotEmpty && pu != null && pu.isNotEmpty;

      return {
        'assignment': hasAssignment
            ? {
                'pollingUnitId': '$state-$lga-$ward-$pu',
                'pollingUnitName': 'Polling Unit $pu',
                'ward': 'Ward $ward',
                'lga': 'LGA $lga',
                'state': state,
                'delimitationCode': '$state-$lga-$ward-$pu',
              }
            : null,
        'submissions': submissionsList,
      };
    } catch (e) {
      debugPrint('[PollingUnitRemoteService] getMyRecords network fallback: $e');
      return {
        'assignment': null,
        'submissions': <Map<String, dynamic>>[],
      };
    }
  }

  Future<Map<String, dynamic>> getAssignment(String pollingUnitId) async {
    final records = await getMyRecords();
    final assignment = records['assignment'] as Map<String, dynamic>?;
    if (assignment == null) {
      throw Exception('No assignment found for polling unit $pollingUnitId');
    }
    return assignment;
  }

  Future<List<Map<String, dynamic>>> getElections() async {
    try {
      final res = await _apiClient.get('/api/v2/elections');
      final list = (res['data'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .toList() ??
          [];
      return list;
    } catch (e) {
      debugPrint('[PollingUnitRemoteService] getElections fallback: $e');
      return const [];
    }
  }

  Future<List<Map<String, dynamic>>> getOpenElections() async {
    final all = await getElections();
    return all.where((e) => e['status'] == 'open').toList();
  }

  Future<String?> getOpenElectionCode() async {
    final openList = await getOpenElections();
    if (openList.isNotEmpty) {
      return (openList.first['code'] ?? openList.first['election_code']) as String?;
    }
    return null;
  }

  Future<RemoteSubmissionReceipt> submitResult({
    required String electionId,
    required ResultFigures figures,
    required EvidenceMetadata resultPhoto,
    required EvidenceMetadata declarationVideo,
    required LocationSnapshot location,
    String? token,
    String contestId = 'CONT-PRES-2027',
    String stateCode = 'FC',
    String lgaCode = '06',
    String wardCode = '01',
    String pollingUnitCode = '001',
    void Function(String message)? onProgress,
  }) async {
    final evidenceFileIds = <String>[];

    // 1. Progress: Step 1 - EC8A Photo Ingestion to Cloudflare R2
    onProgress?.call('Uploading EC8A result sheet photo to R2...');
    if (resultPhoto.localPath.isNotEmpty) {
      try {
        final photoFile = File(resultPhoto.localPath);
        if (await photoFile.exists()) {
          final photoBytes = await photoFile.readAsBytes();
          final uploadRes = await _apiClient.uploadEvidence(
            bytes: photoBytes,
            filename: 'ec8a_${DateTime.now().millisecondsSinceEpoch}.jpg',
            mimeType: 'image/jpeg',
            evidenceType: 'EC8A_PHOTO',
          );
          final fileId = uploadRes['data']?['id'] as String?;
          if (fileId != null) evidenceFileIds.add(fileId);
        }
      } catch (e) {
        debugPrint('[PollingUnitRemoteService] Photo R2 upload error: $e');
      }
    }

    // 2. Progress: Step 2 - Declaration Video Ingestion to Cloudflare R2
    onProgress?.call('Uploading official declaration video to R2...');
    if (declarationVideo.localPath.isNotEmpty) {
      try {
        final videoFile = File(declarationVideo.localPath);
        if (await videoFile.exists()) {
          final videoBytes = await videoFile.readAsBytes();
          final uploadRes = await _apiClient.uploadEvidence(
            bytes: videoBytes,
            filename: 'declaration_${DateTime.now().millisecondsSinceEpoch}.mp4',
            mimeType: 'video/mp4',
            evidenceType: 'EC8A_VIDEO',
          );
          final fileId = uploadRes['data']?['id'] as String?;
          if (fileId != null) evidenceFileIds.add(fileId);
        }
      } catch (e) {
        debugPrint('[PollingUnitRemoteService] Video R2 upload error: $e');
      }
    }

    // 3. Progress: Step 3 - Transmitting Result to D1 & Triggering Collation
    onProgress?.call('Verifying ballot arithmetic and transmitting result...');

    final payload = {
      'contestId': contestId,
      'stateCode': stateCode,
      'lgaCode': lgaCode,
      'wardCode': wardCode,
      'pollingUnitCode': pollingUnitCode,
      'registeredVoters': figures.registeredVoters,
      'accreditedVoters': figures.accreditedVoters,
      'ballotsIssued': figures.ballotPapersIssued,
      'ballotsUnused': figures.ballotPapersUnused,
      'spoiledBallots': figures.spoiledBallots,
      'rejectedBallots': figures.rejectedVotes,
      'partyVotes': figures.partyVotes.entries
          .map((e) => {
                'partyId': e.key.toLowerCase().startsWith('party-')
                    ? e.key.toLowerCase()
                    : 'party-${e.key.toLowerCase()}',
                'voteCount': e.value,
              })
          .toList(),
      if (evidenceFileIds.isNotEmpty) 'evidenceFileIds': evidenceFileIds,
    };

    final headers = <String, String>{};
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }

    final res = await _apiClient.post(
      '/api/v2/results',
      body: payload,
      headers: headers,
    );

    final data = res['data'] as Map<String, dynamic>;
    return RemoteSubmissionReceipt(
      submissionId: (data['submissionId'] ?? data['id']) as String,
      confirmationCode: (data['confirmationCode'] ?? data['id'] ?? data['submissionId'] ?? '') as String,
      revision: (data['revision'] as num?)?.toInt() ?? 1,
      serverTimestamp: data['serverTimestamp'] as String? ?? DateTime.now().toIso8601String(),
      delimitationCode: data['delimitationCode'] as String? ?? '$stateCode-$lgaCode-$wardCode-$pollingUnitCode',
      totalVotesCast: data['totalVotesCast'] as int? ?? figures.totalVotesCast,
      totalValidVotes: data['totalValidVotes'] as int? ?? figures.totalValidVotes,
    );
  }
}
