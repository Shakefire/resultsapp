// lib/features/authentication/services/admin_review_service.dart
// Local demonstration queue. A backend will replace this later.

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
        objectKey: (json['object_key'] ?? json['objectKey'] ?? '') as String,
        type: (json['evidence_type'] ?? json['type'] ?? '') as String,
        mimeType: (json['mime_type'] ?? json['mimeType'] ?? '') as String,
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
        electionId: (json['election_id'] ?? json['electionId'] ?? '') as String,
        stateCode: (json['state_code'] ?? json['stateCode'] ?? '') as String,
        lgaCode: (json['lga_code'] ?? json['lgaCode'] ?? '') as String,
        wardCode: (json['ward_code'] ?? json['wardCode'] ?? '') as String,
        pollingUnitCode: (json['polling_unit_code'] ?? json['pollingUnitCode'] ?? '') as String,
        status: (json['status'] ?? 'submitted') as String,
        revision: (json['revision'] as num?)?.toInt() ?? 1,
        figures: Map<String, dynamic>.from(json['figures'] as Map? ?? const {}),
        submittedAt: json['submitted_at'] as String? ?? json['submittedAt'] as String?,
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

typedef StateReportExport = StateReport;

class SummaryReadiness {
  const SummaryReadiness({
    required this.electionId,
    required this.electionCode,
    required this.electionName,
    required this.expected,
    this.ready = true,
    required this.missing,
    this.verified = 0,
    this.returned = 0,
    this.approved = 0,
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
    this.ongoingElectionCount = 1,
    this.electionName = 'Presidential Election 2027',
    this.electionCode = 'PRES-2027',
    this.electionId = 'ELEC-PRES-2027',
    this.activeElections = const [
      {'id': 'ELEC-PRES-2027', 'name': 'Presidential Election 2027', 'election_code': 'PRES-2027'},
    ],
    this.expected = 120,
    this.approved = 85,
    this.awaiting = 25,
    this.submittedUnits = 110,
    this.returned = 0,
    this.missing = 10,
    this.approvalComplete = false,
    this.partyVotes = const {'APC': 4500, 'PDP': 3800, 'LP': 2900, 'NNPP': 1200},
    this.partySource = 'Collated from 85 Approved Polling Units',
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

  factory ReviewDashboardOverview.fromJson(Map<String, dynamic> json) => const ReviewDashboardOverview();
}

class ReportElection {
  const ReportElection({required this.id, required this.label});
  final String id;
  final String label;
}

class AdminReviewService {
  AdminReviewService();

  static final List<ReviewSubmission> _queue = [
    const ReviewSubmission(
      id: 'sub-001',
      electionId: 'ELEC-PRES-2027',
      stateCode: 'LA',
      lgaCode: 'AGE',
      wardCode: 'W01',
      pollingUnitCode: 'PU 001',
      status: 'submitted',
      revision: 1,
      figures: {'APC': 150, 'PDP': 80, 'LP': 60, 'NNPP': 10},
      submittedAt: '2027-02-20T16:40:00Z',
    ),
    const ReviewSubmission(
      id: 'sub-002',
      electionId: 'ELEC-PRES-2027',
      stateCode: 'LA',
      lgaCode: 'AGE',
      wardCode: 'W03',
      pollingUnitCode: 'PU 047',
      status: 'submitted',
      revision: 1,
      figures: {'APC': 180, 'PDP': 120, 'LP': 110},
      submittedAt: '2027-02-20T16:55:00Z',
    ),
  ];

  Future<List<ReviewSubmission>> getQueue({String? electionId}) async {
    if (electionId == null || electionId.isEmpty) {
      return List<ReviewSubmission>.unmodifiable(_queue);
    }
    return _queue.where((item) => item.electionId == electionId).toList();
  }

  Future<void> decide({
    required String submissionId,
    required String action,
    String? reason,
  }) async {}

  Future<void> correctResult({
    required String submissionId,
    required int expectedRevision,
    required String reason,
    required Map<String, int> partyVotes,
    int? accreditedVoters,
  }) async {
    final idx = _queue.indexWhere((item) => item.id == submissionId);
    if (idx != -1) {
      final existing = _queue[idx];
      final updatedFigures = Map<String, dynamic>.from(existing.figures);
      partyVotes.forEach((k, v) => updatedFigures[k] = v);
      _queue[idx] = ReviewSubmission(
        id: existing.id,
        electionId: existing.electionId,
        stateCode: existing.stateCode,
        lgaCode: existing.lgaCode,
        wardCode: existing.wardCode,
        pollingUnitCode: existing.pollingUnitCode,
        status: 'verified',
        revision: existing.revision + 1,
        figures: updatedFigures,
        submittedAt: existing.submittedAt,
        decisions: [
          ...existing.decisions,
          {'action': 'SUPER_ADMIN_CORRECTION', 'reason': reason, 'timestamp': DateTime.now().toIso8601String()},
        ],
        evidence: existing.evidence,
      );
    }
  }

  Future<List<SummaryReadiness>> getSummaryReadiness({String? electionId}) async => const [
        SummaryReadiness(
          electionId: 'ELEC-PRES-2027',
          electionCode: 'PRES-2027',
          electionName: 'Presidential Election 2027',
          expected: 120,
          ready: true,
          missing: 10,
          approved: 85,
          verified: 25,
        ),
      ];

  Future<ReviewDashboardOverview> getDashboardOverview({String? electionId}) async =>
      const ReviewDashboardOverview();

  Future<Map<String, dynamic>> approveSummary(String electionId) async => {'approved': true};

  Future<void> openEvidence(dynamic evidence) async {}

  Future<StateReport> exportStateReport(String electionId) async => StateReport(
        filename: 'State_Summary_Report_${electionId}.csv',
        csv: 'State,LGA,Ward,PU,APC,PDP,LP,NNPP,TotalValid\nLagos,Agege,Ward 01,PU 001,150,80,60,10,300\n',
        rowCount: 1,
        generatedAt: DateTime.now().toIso8601String(),
      );

  Future<List<ReportElection>> getReportableElections() async => const [
        ReportElection(id: 'ELEC-PRES-2027', label: 'PRES-2027 · Presidential Election 2027'),
      ];
}
