// lib/features/collation/models/collation_models.dart
import 'package:flutter/foundation.dart';

@immutable
class PartyVoteTally {
  const PartyVoteTally({
    required this.partyId,
    required this.partyCode,
    required this.partyName,
    this.candidateName,
    required this.voteCount,
    required this.percentage,
  });

  final String partyId;
  final String partyCode;
  final String partyName;
  final String? candidateName;
  final int voteCount;
  final double percentage;

  factory PartyVoteTally.fromJson(Map<String, dynamic> json) {
    return PartyVoteTally(
      partyId: json['partyId'] as String? ?? '',
      partyCode: json['partyCode'] as String? ?? 'UNK',
      partyName: json['partyName'] as String? ?? 'Unknown',
      candidateName: json['candidateName'] as String?,
      voteCount: (json['voteCount'] as num?)?.toInt() ?? 0,
      percentage: (json['percentage'] as num?)?.toDouble() ?? 0.0,
    );
  }

  Map<String, dynamic> toJson() => {
        'partyId': partyId,
        'partyCode': partyCode,
        'partyName': partyName,
        'candidateName': candidateName,
        'voteCount': voteCount,
        'percentage': percentage,
      };
}

@immutable
class CollationScope {
  const CollationScope({
    required this.role,
    required this.level,
    required this.entityCode,
    required this.entityName,
  });

  final String role;
  final String level;
  final String entityCode;
  final String entityName;

  factory CollationScope.fromJson(Map<String, dynamic> json) {
    return CollationScope(
      role: json['role'] as String? ?? 'ELECTION_OFFICER',
      level: json['level'] as String? ?? 'station',
      entityCode: json['entityCode'] as String? ?? 'UNKNOWN',
      entityName: json['entityName'] as String? ?? 'Assigned Station',
    );
  }
}

@immutable
class ContestCollationSummary {
  const ContestCollationSummary({
    required this.contestId,
    required this.contestName,
    required this.electionId,
    required this.geographicScope,
    required this.level,
    required this.entityCode,
    required this.entityName,
    required this.registeredVoters,
    required this.accreditedVoters,
    required this.totalValidVotes,
    required this.totalVotesCast,
    required this.totalPollingUnits,
    required this.submittedPollingUnits,
    required this.outstandingPollingUnits,
    required this.coveragePercentage,
    required this.partyVotes,
    this.leader,
    required this.status,
    this.recalculatedAt,
    this.activeAnomaliesCount = 0,
  });

  final String contestId;
  final String contestName;
  final String electionId;
  final String geographicScope;
  final String level;
  final String entityCode;
  final String entityName;
  final int registeredVoters;
  final int accreditedVoters;
  final int totalValidVotes;
  final int totalVotesCast;
  final int totalPollingUnits;
  final int submittedPollingUnits;
  final int outstandingPollingUnits;
  final double coveragePercentage;
  final List<PartyVoteTally> partyVotes;
  final PartyVoteTally? leader;
  final String status;
  final String? recalculatedAt;
  final int activeAnomaliesCount;

  double get turnoutRate =>
      registeredVoters > 0 ? (accreditedVoters / registeredVoters * 100) : 0.0;

  factory ContestCollationSummary.fromJson(Map<String, dynamic> json) {
    final rawPartyVotes = json['partyVotes'] as List<dynamic>? ?? [];
    final pvs = rawPartyVotes
        .map((p) => PartyVoteTally.fromJson(p as Map<String, dynamic>))
        .toList();

    return ContestCollationSummary(
      contestId: json['contestId'] as String? ?? '',
      contestName: json['contestName'] as String? ?? '',
      electionId: json['electionId'] as String? ?? '',
      geographicScope: json['geographicScope'] as String? ?? 'national',
      level: json['level'] as String? ?? 'national',
      entityCode: json['entityCode'] as String? ?? '',
      entityName: json['entityName'] as String? ?? '',
      registeredVoters: (json['registeredVoters'] as num?)?.toInt() ?? 0,
      accreditedVoters: (json['accreditedVoters'] as num?)?.toInt() ?? 0,
      totalValidVotes: (json['totalValidVotes'] as num?)?.toInt() ?? 0,
      totalVotesCast: (json['totalVotesCast'] as num?)?.toInt() ?? 0,
      totalPollingUnits: (json['totalPollingUnits'] as num?)?.toInt() ?? 0,
      submittedPollingUnits: (json['submittedPollingUnits'] as num?)?.toInt() ?? 0,
      outstandingPollingUnits: (json['outstandingPollingUnits'] as num?)?.toInt() ?? 0,
      coveragePercentage: (json['coveragePercentage'] as num?)?.toDouble() ?? 0.0,
      partyVotes: pvs,
      leader: json['leader'] != null
          ? PartyVoteTally.fromJson(json['leader'] as Map<String, dynamic>)
          : (pvs.isNotEmpty ? pvs.first : null),
      status: json['status'] as String? ?? 'in_progress',
      recalculatedAt: json['recalculatedAt'] as String?,
      activeAnomaliesCount: (json['activeAnomaliesCount'] as num?)?.toInt() ?? 0,
    );
  }
}

@immutable
class CollationOverview {
  const CollationOverview({
    required this.scope,
    required this.contests,
  });

  final CollationScope scope;
  final List<ContestCollationSummary> contests;

  factory CollationOverview.fromJson(Map<String, dynamic> json) {
    final rawContests = json['contests'] as List<dynamic>? ?? [];
    return CollationOverview(
      scope: CollationScope.fromJson(json['scope'] as Map<String, dynamic>? ?? {}),
      contests: rawContests
          .map((c) => ContestCollationSummary.fromJson(c as Map<String, dynamic>))
          .toList(),
    );
  }
}

@immutable
class CollationAnomaly {
  const CollationAnomaly({
    required this.id,
    required this.contestId,
    required this.level,
    this.stateCode,
    this.lgaCode,
    this.wardCode,
    this.pollingUnitCode,
    required this.anomalyType,
    required this.severity,
    required this.description,
    required this.isResolved,
    this.createdAt,
  });

  final String id;
  final String contestId;
  final String level;
  final String? stateCode;
  final String? lgaCode;
  final String? wardCode;
  final String? pollingUnitCode;
  final String anomalyType;
  final String severity;
  final String description;
  final bool isResolved;
  final String? createdAt;

  factory CollationAnomaly.fromJson(Map<String, dynamic> json) {
    return CollationAnomaly(
      id: json['id'] as String? ?? '',
      contestId: json['contestId'] as String? ?? '',
      level: json['level'] as String? ?? 'station',
      stateCode: json['stateCode'] as String?,
      lgaCode: json['lgaCode'] as String?,
      wardCode: json['wardCode'] as String?,
      pollingUnitCode: json['pollingUnitCode'] as String?,
      anomalyType: json['anomalyType'] as String? ?? 'DISCREPANCY',
      severity: json['severity'] as String? ?? 'WARNING',
      description: json['description'] as String? ?? '',
      isResolved: json['isResolved'] == 1 || json['isResolved'] == true,
      createdAt: json['createdAt'] as String?,
    );
  }
}
