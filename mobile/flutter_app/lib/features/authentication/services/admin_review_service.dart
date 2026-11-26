// lib/features/authentication/services/admin_review_service.dart
// Production Admin Review & Collation Dashboard Service connecting to Cloudflare Worker endpoints

import '../../../core/services/api_client.dart';

class ReviewEvidence {
  const ReviewEvidence({
    required this.id,
    required this.objectKey,
    required this.type,
    required this.mimeType,
  });

  final String id;
  final String objectKey;
  final String type;
  final String mimeType;

  factory ReviewEvidence.fromJson(Map<String, dynamic> json) => ReviewEvidence(
        id: (json['id'] ?? '') as String,
        objectKey: (json['objectKey'] ?? json['object_key'] ?? '') as String,
        type: (json['evidenceType'] ?? json['type'] ?? '') as String,
        mimeType: (json['mimeType'] ?? json['mime_type'] ?? '') as String,
      );
}

class ReviewSubmission {
  const ReviewSubmission({
    required this.id,
    required this.electionId,
    required this.stateCode,
    required this.lgaCode,
    required this.wardCode,
    required this.pollingUnitCode,
    required this.status,
    required this.revision,
    this.figures = const {},
    this.submittedAt,
    this.decisions = const [],
    this.evidence = const [],
  });

  final String id;
  final String electionId;
  final String stateCode;
  final String lgaCode;
  final String wardCode;
  final String pollingUnitCode;
  final String status;
  final int revision;
  final Map<String, dynamic> figures;
  final String? submittedAt;
  final List<Map<String, dynamic>> decisions;
  final List<ReviewEvidence> evidence;

  factory ReviewSubmission.fromJson(Map<String, dynamic> json) => ReviewSubmission(
        id: (json['id'] ?? '') as String,
        electionId: (json['electionId'] ?? json['election_id'] ?? '') as String,
        stateCode: (json['stateCode'] ?? json['state_code'] ?? '') as String,
        lgaCode: (json['lgaCode'] ?? json['lga_code'] ?? '') as String,
        wardCode: (json['wardCode'] ?? json['ward_code'] ?? '') as String,
        pollingUnitCode: (json['pollingUnitCode'] ?? json['polling_unit_code'] ?? '') as String,
        status: (json['status'] ?? 'submitted') as String,
        revision: (json['revision'] as num?)?.toInt() ?? 1,
        figures: Map<String, dynamic>.from(json['figures'] as Map? ?? const {}),
        submittedAt: json['submittedAt'] as String? ?? json['submitted_at'] as String?,
        decisions: (json['decisions'] as List<dynamic>? ?? const [])
            .whereType<Map>()
            .map((item) => Map<String, dynamic>.from(item))
            .toList(),
        evidence: (json['evidence'] as List<dynamic>? ?? const [])
            .whereType<Map>()
            .map((item) => ReviewEvidence.fromJson(Map<String, dynamic>.from(item)))
            .toList(),
      );
}

class StateReport {
  const StateReport({
    required this.filename,
    required this.csv,
    required this.rowCount,
    required this.generatedAt,
    this.summaryId,
    this.sourceIdsHash,
  });

  final String filename;
  final String csv;
  final int rowCount;
  final String generatedAt;
  final String? summaryId;
  final String? sourceIdsHash;
}

class SummaryReadiness {
  const SummaryReadiness({
    required this.electionId,
    required this.electionCode,
    required this.electionName,
    required this.expected,
    required this.ready,
    this.verified = 0,
    this.returned = 0,
    this.approved = 0,
    this.missing = 0,
    this.isApproved = false,
  });

  final String electionId;
  final String electionCode;
  final String electionName;
  final int expected;
  final int verified;
  final int returned;
  final int approved;
  final int missing;
  final bool ready;
  final bool isApproved;

  factory SummaryReadiness.fromJson(Map<String, dynamic> json) => SummaryReadiness(
        electionId: (json['electionId'] ?? json['election_id'] ?? '') as String,
        electionCode: (json['electionCode'] ?? json['election_code'] ?? '') as String,
        electionName: (json['electionName'] ?? json['election_name'] ?? '') as String,
        expected: (json['expected'] as num?)?.toInt() ?? 0,
        verified: (json['verified'] as num?)?.toInt() ?? 0,
        returned: (json['returned'] as num?)?.toInt() ?? 0,
        approved: (json['approved'] as num?)?.toInt() ?? 0,
        missing: (json['missing'] as num?)?.toInt() ?? 0,
        ready: json['ready'] as bool? ?? true,
        isApproved: json['isApproved'] == true || json['approved'] == true,
      );
}

class ReviewDashboardOverview {
  const ReviewDashboardOverview({
    this.ongoingElectionCount = 0,
    this.electionName,
    this.electionCode,
    this.electionId,
    this.activeElections = const [],
    this.expected = 0,
    this.approved = 0,
    this.awaiting = 0,
    this.submittedUnits = 0,
    this.returned = 0,
    this.missing = 0,
    this.approvalComplete = false,
    this.partyVotes = const {},
    this.partySource = 'Collated from real D1 Submissions',
    this.approvedAt,
  });

  final int ongoingElectionCount;
  final String? electionName;
  final String? electionCode;
  final String? electionId;
  final List<Map<String, dynamic>> activeElections;
  final int expected;
  final int approved;
  final int awaiting;
  final int submittedUnits;
  final int returned;
  final int missing;
  final bool approvalComplete;
  final Map<String, dynamic> partyVotes;
  final String partySource;
  final String? approvedAt;

  factory ReviewDashboardOverview.fromJson(Map<String, dynamic> json) {
    final active = (json['activeElections'] as List<dynamic>?)
            ?.whereType<Map<String, dynamic>>()
            .toList() ??
        [];
    return ReviewDashboardOverview(
      ongoingElectionCount: json['ongoingElectionCount'] as int? ?? active.length,
      electionName: json['electionName'] as String?,
      electionCode: json['electionCode'] as String?,
      electionId: json['electionId'] as String?,
      activeElections: active,
      expected: json['expected'] as int? ?? 0,
      approved: json['approved'] as int? ?? 0,
      awaiting: json['awaiting'] as int? ?? 0,
      submittedUnits: json['submittedUnits'] as int? ?? 0,
      returned: json['returned'] as int? ?? 0,
      missing: json['missing'] as int? ?? 0,
      approvalComplete: json['approvalComplete'] as bool? ?? false,
      partyVotes: Map<String, dynamic>.from(json['partyVotes'] as Map? ?? const {}),
      partySource: json['partySource'] as String? ?? 'Collated from D1 Submissions',
      approvedAt: json['approvedAt'] as String?,
    );
  }
}

class ReportElection {
  const ReportElection({required this.id, required this.label});
  final String id;
  final String label;
}

class AdminReviewService {
  AdminReviewService({ApiClient? apiClient})
      : _apiClient = apiClient ?? ApiClient.instance();

  final ApiClient _apiClient;

  Future<List<ReviewSubmission>> getQueue({String? electionId}) async {
    try {
      final res = await _apiClient.get('/api/v2/results');
      final list = (res['data'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map((item) => ReviewSubmission.fromJson(item))
              .toList() ??
          [];
      return list;
    } catch (_) {
      return const [];
    }
  }

  Future<void> correctResult({
    required String submissionId,
    required int expectedRevision,
    required String reason,
    required Map<String, int> partyVotes,
    int? accreditedVoters,
  }) async {
    final payload = {
      'expectedRevision': expectedRevision,
      'reason': reason,
      'partyVotes': partyVotes.entries
          .map((e) => {'partyId': e.key, 'voteCount': e.value})
          .toList(),
      if (accreditedVoters != null) 'accreditedVoters': accreditedVoters,
    };

    try {
      // Primary canonical route: PATCH /api/v2/admin/results/:id/edit
      await _apiClient.patch(
        '/api/v2/admin/results/$submissionId/edit',
        body: payload,
      );
    } catch (_) {
      // Backward-compatible fallback to route alias
      await _apiClient.post(
        '/api/v2/results/$submissionId/correct',
        body: payload,
      );
    }
  }

  Future<List<SummaryReadiness>> getSummaryReadiness({String? electionId}) async {
    try {
      final res = await _apiClient.get('/api/v2/collation/overview');
      final data = res['data'] as Map<String, dynamic>? ?? {};
      final contests = (data['contests'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .toList() ??
          [];
      if (contests.isNotEmpty) {
        return contests.map((c) {
          final total = (c['totalPollingUnits'] as num?)?.toInt() ?? 0;
          final submitted = (c['submittedPollingUnits'] as num?)?.toInt() ?? 0;
          final outstanding = (c['outstandingPollingUnits'] as num?)?.toInt() ?? (total - submitted);
          return SummaryReadiness(
            electionId: c['electionId'] as String? ?? electionId ?? '',
            electionCode: c['contestId'] as String? ?? '',
            electionName: c['contestName'] as String? ?? 'Election',
            expected: total,
            ready: total > 0 && submitted >= total,
            missing: outstanding > 0 ? outstanding : 0,
            approved: submitted,
            verified: submitted,
          );
        }).toList();
      }
      return const [];
    } catch (_) {
      return const [];
    }
  }

  Future<ReviewDashboardOverview> getDashboardOverview({String? electionId}) async {
    try {
      final res = await _apiClient.get('/api/v2/collation/overview');
      final data = res['data'] as Map<String, dynamic>? ?? {};
      return ReviewDashboardOverview.fromJson(data);
    } catch (_) {
      return const ReviewDashboardOverview();
    }
  }

  Future<Map<String, dynamic>> approveSummary(String electionId, {String? contestId}) async {
    final targetContestId = contestId ?? electionId;
    final res = await _apiClient.post('/api/v2/admin/publications/$targetContestId/publish');
    return res;
  }

  Future<void> openEvidence(dynamic evidence) async {}

  Future<StateReport> exportStateReport(String electionId, {String? contestId}) async {
    final targetContestId = contestId ?? electionId;
    final res = await _apiClient.get('/api/v2/public/results/$targetContestId/export?format=csv');
    final rawData = res['data'];
    final String csvString = rawData is String ? rawData : 'State,LGA,Ward,PU,TotalValid\n';
    return StateReport(
      filename: 'State_Summary_Report_$electionId.csv',
      csv: csvString,
      rowCount: csvString.split('\n').where((line) => line.trim().isNotEmpty).length - 1,
      generatedAt: DateTime.now().toIso8601String(),
    );
  }

  Future<List<ReportElection>> getReportableElections() async {
    try {
      final res = await _apiClient.get('/api/v2/elections');
      final list = (res['data'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map((item) => ReportElection(
                    id: (item['id'] ?? '') as String,
                    label: '${item['code'] ?? item['election_code'] ?? ''} · ${item['name'] ?? ''}',
                  ))
              .toList() ??
          [];
      return list;
    } catch (_) {
      return const [];
    }
  }
}
