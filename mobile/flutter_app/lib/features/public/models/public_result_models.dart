// mobile/flutter_app/lib/features/public/models/public_result_models.dart

class PublicElection {
  const PublicElection({
    required this.id,
    required this.title,
    required this.electionType,
    required this.date,
    this.publishedContestsCount = 0,
  });

  final String id;
  final String title;
  final String electionType;
  final String date;
  final int publishedContestsCount;

  factory PublicElection.fromJson(Map<String, dynamic> json) {
    return PublicElection(
      id: json['id'] as String? ?? '',
      title: json['title'] as String? ?? '',
      electionType: json['electionType'] as String? ?? '',
      date: json['date'] as String? ?? '',
      publishedContestsCount: json['publishedContestsCount'] as int? ?? 0,
    );
  }
}

class PublicContestSummary {
  const PublicContestSummary({
    required this.id,
    required this.electionId,
    required this.name,
    required this.code,
    required this.level,
    this.stateCode,
    required this.publishedAt,
    this.hasCorrections = false,
    this.correctionCount = 0,
    this.totalPollingUnits = 0,
    this.submittedPollingUnits = 0,
    this.coveragePercentage = 0.0,
    this.totalValidVotes = 0,
    this.totalVotesCast = 0,
  });

  final String id;
  final String electionId;
  final String name;
  final String code;
  final String level;
  final String? stateCode;
  final String publishedAt;
  final bool hasCorrections;
  final int correctionCount;
  final int totalPollingUnits;
  final int submittedPollingUnits;
  final double coveragePercentage;
  final int totalValidVotes;
  final int totalVotesCast;

  factory PublicContestSummary.fromJson(Map<String, dynamic> json) {
    return PublicContestSummary(
      id: json['id'] as String? ?? '',
      electionId: json['electionId'] as String? ?? '',
      name: json['name'] as String? ?? '',
      code: json['code'] as String? ?? '',
      level: json['level'] as String? ?? '',
      stateCode: json['stateCode'] as String?,
      publishedAt: json['publishedAt'] as String? ?? '',
      hasCorrections: json['hasCorrections'] as bool? ?? false,
      correctionCount: json['correctionCount'] as int? ?? 0,
      totalPollingUnits: json['totalPollingUnits'] as int? ?? 0,
      submittedPollingUnits: json['submittedPollingUnits'] as int? ?? 0,
      coveragePercentage: (json['coveragePercentage'] as num?)?.toDouble() ?? 0.0,
      totalValidVotes: json['totalValidVotes'] as int? ?? 0,
      totalVotesCast: json['totalVotesCast'] as int? ?? 0,
    );
  }
}

class PublicPartyVote {
  const PublicPartyVote({
    required this.partyCode,
    required this.partyName,
    this.candidateName,
    required this.voteCount,
    this.percentage = 0.0,
  });

  final String partyCode;
  final String partyName;
  final String? candidateName;
  final int voteCount;
  final double percentage;

  factory PublicPartyVote.fromJson(Map<String, dynamic> json) {
    return PublicPartyVote(
      partyCode: json['partyCode'] as String? ?? '',
      partyName: json['partyName'] as String? ?? '',
      candidateName: json['candidateName'] as String?,
      voteCount: json['voteCount'] as int? ?? 0,
      percentage: (json['percentage'] as num?)?.toDouble() ?? 0.0,
    );
  }
}

class PublicContestDetail {
  const PublicContestDetail({
    required this.contestId,
    required this.contestName,
    required this.contestCode,
    required this.level,
    this.hasCorrections = false,
    this.correctionCount = 0,
    required this.publishedAt,
    required this.entityName,
    required this.entityCode,
    this.registeredVoters = 0,
    this.accreditedVoters = 0,
    this.totalValidVotes = 0,
    this.totalVotesCast = 0,
    this.rejectedBallots = 0,
    this.turnoutPercentage = 0.0,
    this.totalPollingUnits = 0,
    this.submittedPollingUnits = 0,
    this.coveragePercentage = 0.0,
    this.partyVotes = const [],
  });

  final String contestId;
  final String contestName;
  final String contestCode;
  final String level;
  final bool hasCorrections;
  final int correctionCount;
  final String publishedAt;
  final String entityName;
  final String entityCode;
  final int registeredVoters;
  final int accreditedVoters;
  final int totalValidVotes;
  final int totalVotesCast;
  final int rejectedBallots;
  final double turnoutPercentage;
  final int totalPollingUnits;
  final int submittedPollingUnits;
  final double coveragePercentage;
  final List<PublicPartyVote> partyVotes;

  factory PublicContestDetail.fromJson(Map<String, dynamic> json) {
    final contest = json['contest'] as Map<String, dynamic>? ?? {};
    final agg = json['aggregate'] as Map<String, dynamic>? ?? {};
    final cov = agg['reportingCoverage'] as Map<String, dynamic>? ?? {};
    final pvs = (agg['partyVotes'] as List<dynamic>?)
            ?.map((p) => PublicPartyVote.fromJson(p as Map<String, dynamic>))
            .toList() ??
        [];

    return PublicContestDetail(
      contestId: contest['id'] as String? ?? '',
      contestName: contest['name'] as String? ?? '',
      contestCode: contest['code'] as String? ?? '',
      level: contest['level'] as String? ?? '',
      hasCorrections: contest['hasCorrections'] as bool? ?? false,
      correctionCount: contest['correctionCount'] as int? ?? 0,
      publishedAt: contest['publishedAt'] as String? ?? '',
      entityName: agg['entityName'] as String? ?? '',
      entityCode: agg['entityCode'] as String? ?? '',
      registeredVoters: agg['registeredVoters'] as int? ?? 0,
      accreditedVoters: agg['accreditedVoters'] as int? ?? 0,
      totalValidVotes: agg['totalValidVotes'] as int? ?? 0,
      totalVotesCast: agg['totalVotesCast'] as int? ?? 0,
      rejectedBallots: agg['rejectedBallots'] as int? ?? 0,
      turnoutPercentage: (agg['turnoutPercentage'] as num?)?.toDouble() ?? 0.0,
      totalPollingUnits: cov['totalPollingUnits'] as int? ?? 0,
      submittedPollingUnits: cov['submittedPollingUnits'] as int? ?? 0,
      coveragePercentage: (cov['coveragePercentage'] as num?)?.toDouble() ?? 0.0,
      partyVotes: pvs,
    );
  }
}

class PublicBreakdownItem {
  const PublicBreakdownItem({
    required this.entityCode,
    required this.entityName,
    required this.level,
    this.registeredVoters = 0,
    this.accreditedVoters = 0,
    this.totalValidVotes = 0,
    this.totalVotesCast = 0,
    this.turnoutPercentage = 0.0,
    this.totalPollingUnits = 0,
    this.submittedPollingUnits = 0,
    this.coveragePercentage = 0.0,
    this.partyVotes = const [],
  });

  final String entityCode;
  final String entityName;
  final String level;
  final int registeredVoters;
  final int accreditedVoters;
  final int totalValidVotes;
  final int totalVotesCast;
  final double turnoutPercentage;
  final int totalPollingUnits;
  final int submittedPollingUnits;
  final double coveragePercentage;
  final List<PublicPartyVote> partyVotes;

  factory PublicBreakdownItem.fromJson(Map<String, dynamic> json) {
    final pvs = (json['partyVotes'] as List<dynamic>?)
            ?.map((p) => PublicPartyVote.fromJson(p as Map<String, dynamic>))
            .toList() ??
        [];

    return PublicBreakdownItem(
      entityCode: json['entityCode'] as String? ?? '',
      entityName: json['entityName'] as String? ?? '',
      level: json['level'] as String? ?? '',
      registeredVoters: json['registeredVoters'] as int? ?? 0,
      accreditedVoters: json['accreditedVoters'] as int? ?? 0,
      totalValidVotes: json['totalValidVotes'] as int? ?? 0,
      totalVotesCast: json['totalVotesCast'] as int? ?? 0,
      turnoutPercentage: (json['turnoutPercentage'] as num?)?.toDouble() ?? 0.0,
      totalPollingUnits: json['totalPollingUnits'] as int? ?? 0,
      submittedPollingUnits: json['submittedPollingUnits'] as int? ?? 0,
      coveragePercentage: (json['coveragePercentage'] as num?)?.toDouble() ?? 0.0,
      partyVotes: pvs,
    );
  }
}

class PublicRevisionHistoryItem {
  const PublicRevisionHistoryItem({
    required this.id,
    required this.previousRevision,
    required this.newRevision,
    required this.summaryDiff,
    required this.reason,
    required this.correctedBy,
    required this.correctedAt,
  });

  final String id;
  final int previousRevision;
  final int newRevision;
  final String summaryDiff;
  final String reason;
  final String correctedBy;
  final String correctedAt;

  factory PublicRevisionHistoryItem.fromJson(Map<String, dynamic> json) {
    return PublicRevisionHistoryItem(
      id: json['id'] as String? ?? '',
      previousRevision: json['previousRevision'] as int? ?? 0,
      newRevision: json['newRevision'] as int? ?? 0,
      summaryDiff: json['summaryDiff'] as String? ?? '',
      reason: json['reason'] as String? ?? '',
      correctedBy: json['correctedBy'] as String? ?? '',
      correctedAt: json['correctedAt'] as String? ?? '',
    );
  }
}
