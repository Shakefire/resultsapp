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

class PublicGeographyItem {
  const PublicGeographyItem({
    required this.code,
    required this.name,
    this.stateCode,
    this.lgaCode,
    this.totalPollingUnits = 0,
    this.submittedPollingUnits = 0,
    this.coveragePercentage = 0.0,
  });

  final String code;
  final String name;
  final String? stateCode;
  final String? lgaCode;
  final int totalPollingUnits;
  final int submittedPollingUnits;
  final double coveragePercentage;

  factory PublicGeographyItem.fromJson(Map<String, dynamic> json) {
    final code = json['code'] as String? ??
        json['wardCode'] as String? ??
        json['lgaCode'] as String? ??
        json['stateCode'] as String? ??
        '';
    return PublicGeographyItem(
      code: code,
      name: json['name'] as String? ??
          json['wardName'] as String? ??
          json['lgaName'] as String? ??
          json['stateName'] as String? ??
          code,
      stateCode: json['stateCode'] as String?,
      lgaCode: json['lgaCode'] as String?,
      totalPollingUnits: json['totalPollingUnits'] as int? ?? 0,
      submittedPollingUnits: json['submittedPollingUnits'] as int? ?? 0,
      coveragePercentage: (json['coveragePercentage'] as num?)?.toDouble() ?? 0.0,
    );
  }
}

class PublicEvidenceItem {
  const PublicEvidenceItem({
    required this.id,
    required this.evidenceType,
    required this.mimeType,
    required this.fileSizeBytes,
    this.sha256,
    this.createdAt,
    required this.downloadUrl,
  });

  final String id;
  final String evidenceType;
  final String mimeType;
  final int fileSizeBytes;
  final String? sha256;
  final String? createdAt;
  final String downloadUrl;

  factory PublicEvidenceItem.fromJson(Map<String, dynamic> json) {
    return PublicEvidenceItem(
      id: json['id'] as String? ?? '',
      evidenceType: json['evidenceType'] as String? ?? 'result_photo',
      mimeType: json['mimeType'] as String? ?? 'image/jpeg',
      fileSizeBytes: json['fileSizeBytes'] as int? ?? 0,
      sha256: json['sha256'] as String?,
      createdAt: json['createdAt'] as String?,
      downloadUrl: json['downloadUrl'] as String? ?? '',
    );
  }
}

class PublicPollingUnitItem {
  const PublicPollingUnitItem({
    required this.pollingUnitCode,
    required this.pollingUnitName,
    required this.delimitationCode,
    required this.stateCode,
    required this.lgaCode,
    required this.wardCode,
    this.status = 'pending',
    this.isSubmitted = false,
    this.revision = 1,
    this.registeredVoters = 0,
    this.accreditedVoters = 0,
    this.ballotsIssued = 0,
    this.ballotsUnused = 0,
    this.spoiledBallots = 0,
    this.rejectedBallots = 0,
    this.totalValidVotes = 0,
    this.totalVotesCast = 0,
    this.confirmationCode,
    this.serverTimestamp,
    this.partyVotes = const [],
    this.evidence = const [],
  });

  final String pollingUnitCode;
  final String pollingUnitName;
  final String delimitationCode;
  final String stateCode;
  final String lgaCode;
  final String wardCode;
  final String status;
  final bool isSubmitted;
  final int revision;
  final int registeredVoters;
  final int accreditedVoters;
  final int ballotsIssued;
  final int ballotsUnused;
  final int spoiledBallots;
  final int rejectedBallots;
  final int totalValidVotes;
  final int totalVotesCast;
  final String? confirmationCode;
  final String? serverTimestamp;
  final List<PublicPartyVote> partyVotes;
  final List<PublicEvidenceItem> evidence;

  factory PublicPollingUnitItem.fromJson(Map<String, dynamic> json) {
    final pvs = (json['partyVotes'] as List<dynamic>?)
            ?.map((p) => PublicPartyVote.fromJson(p as Map<String, dynamic>))
            .toList() ??
        [];
    final evs = (json['evidence'] as List<dynamic>?)
            ?.map((e) => PublicEvidenceItem.fromJson(e as Map<String, dynamic>))
            .toList() ??
        [];

    final isSub = json['isSubmitted'] as bool? ??
        (json['status'] == 'received' || json['status'] == 'submitted' || json['confirmationCode'] != null);

    return PublicPollingUnitItem(
      pollingUnitCode: json['pollingUnitCode'] as String? ?? json['code'] as String? ?? '',
      pollingUnitName: json['pollingUnitName'] as String? ?? json['name'] as String? ?? '',
      delimitationCode: json['delimitationCode'] as String? ?? '',
      stateCode: json['stateCode'] as String? ?? '',
      lgaCode: json['lgaCode'] as String? ?? '',
      wardCode: json['wardCode'] as String? ?? '',
      status: json['status'] as String? ?? (isSub ? 'received' : 'pending'),
      isSubmitted: isSub,
      revision: json['revision'] as int? ?? 1,
      registeredVoters: json['registeredVoters'] as int? ?? 0,
      accreditedVoters: json['accreditedVoters'] as int? ?? 0,
      ballotsIssued: json['ballotsIssued'] as int? ?? 0,
      ballotsUnused: json['ballotsUnused'] as int? ?? 0,
      spoiledBallots: json['spoiledBallots'] as int? ?? 0,
      rejectedBallots: json['rejectedBallots'] as int? ?? 0,
      totalValidVotes: json['totalValidVotes'] as int? ?? 0,
      totalVotesCast: json['totalVotesCast'] as int? ?? 0,
      confirmationCode: json['confirmationCode'] as String?,
      serverTimestamp: json['serverTimestamp'] as String?,
      partyVotes: pvs,
      evidence: evs,
    );
  }
}

class GeopoliticalZone {
  const GeopoliticalZone({
    required this.name,
    required this.code,
    required this.stateCodes,
  });

  final String name;
  final String code;
  final List<String> stateCodes;

  static const List<GeopoliticalZone> zones = [
    GeopoliticalZone(
      name: 'North Central',
      code: 'NC',
      stateCodes: ['FC', 'BN', 'KO', 'KW', 'NA', 'NI', 'PL'],
    ),
    GeopoliticalZone(
      name: 'North East',
      code: 'NE',
      stateCodes: ['AD', 'BA', 'BO', 'GO', 'TA', 'YO'],
    ),
    GeopoliticalZone(
      name: 'North West',
      code: 'NW',
      stateCodes: ['JI', 'KD', 'KN', 'KT', 'KE', 'SO', 'ZA'],
    ),
    GeopoliticalZone(
      name: 'South East',
      code: 'SE',
      stateCodes: ['AB', 'AN', 'EB', 'EN', 'IM'],
    ),
    GeopoliticalZone(
      name: 'South South',
      code: 'SS',
      stateCodes: ['AK', 'BY', 'CR', 'DE', 'ED', 'RV'],
    ),
    GeopoliticalZone(
      name: 'South West',
      code: 'SW',
      stateCodes: ['EK', 'LA', 'OG', 'ON', 'OS', 'OY'],
    ),
  ];

  static GeopoliticalZone? findForState(String stateCode) {
    final upper = stateCode.toUpperCase();
    for (final zone in zones) {
      if (zone.stateCodes.contains(upper)) {
        return zone;
      }
    }
    return null;
  }
}
