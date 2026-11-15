// lib/features/result_submission/models/result_figures.dart

/// Official polling unit election figures model with mathematical validation.
class ResultFigures {
  const ResultFigures({
    this.registeredVoters = 0,
    this.accreditedVoters = 0,
    this.partyVotes = const {},
    this.rejectedVotes = 0,
    this.ballotPapersIssued = 0,
    this.ballotPapersUnused = 0,
    this.spoiledBallots = 0,
  });

  final int registeredVoters;
  final int accreditedVoters;
  final Map<String, int> partyVotes;
  final int rejectedVotes;
  final int ballotPapersIssued;
  final int ballotPapersUnused;
  final int spoiledBallots;

  /// Sum of all votes recorded across all contesting political parties.
  int get totalValidVotes {
    return partyVotes.values.fold(0, (sum, count) => sum + count);
  }

  /// Total ballots cast = valid votes + rejected ballots.
  int get totalVotesCast => totalValidVotes + rejectedVotes;

  /// Discrepancy if over-voting occurs (total votes cast > accredited voters).
  int get overVotingDiscrepancy =>
      (accreditedVoters > 0 && totalVotesCast > accreditedVoters)
          ? (totalVotesCast - accreditedVoters)
          : 0;

  /// Validation: Accredited voters cannot exceed registered voters.
  bool get isAccreditedValid =>
      accreditedVoters >= 0 && (registeredVoters == 0 || accreditedVoters <= registeredVoters);

  /// Validation: Total votes cast cannot exceed accredited voters.
  bool get isVotesCastValid =>
      accreditedVoters == 0 || (totalVotesCast >= 0 && totalVotesCast <= accreditedVoters);

  /// Full validation check.
  bool get isValid {
    return isAccreditedValid &&
        isVotesCastValid &&
        partyVotes.isNotEmpty &&
        accreditedVoters > 0;
  }

  ResultFigures copyWith({
    int? registeredVoters,
    int? accreditedVoters,
    Map<String, int>? partyVotes,
    int? rejectedVotes,
    int? ballotPapersIssued,
    int? ballotPapersUnused,
    int? spoiledBallots,
  }) {
    return ResultFigures(
      registeredVoters: registeredVoters ?? this.registeredVoters,
      accreditedVoters: accreditedVoters ?? this.accreditedVoters,
      partyVotes: partyVotes ?? Map.from(this.partyVotes),
      rejectedVotes: rejectedVotes ?? this.rejectedVotes,
      ballotPapersIssued: ballotPapersIssued ?? this.ballotPapersIssued,
      ballotPapersUnused: ballotPapersUnused ?? this.ballotPapersUnused,
      spoiledBallots: spoiledBallots ?? this.spoiledBallots,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'registeredVoters': registeredVoters,
      'accreditedVoters': accreditedVoters,
      'partyVotes': partyVotes,
      'rejectedVotes': rejectedVotes,
      'totalValidVotes': totalValidVotes,
      'totalVotesCast': totalVotesCast,
      'ballotPapersIssued': ballotPapersIssued,
      'ballotPapersUnused': ballotPapersUnused,
      'spoiledBallots': spoiledBallots,
    };
  }

  factory ResultFigures.fromJson(Map<String, dynamic> json) {
    return ResultFigures(
      registeredVoters: json['registeredVoters'] as int? ?? 0,
      accreditedVoters: json['accreditedVoters'] as int? ?? 0,
      partyVotes: Map<String, int>.from(json['partyVotes'] as Map? ?? {}),
      rejectedVotes: json['rejectedVotes'] as int? ?? 0,
      ballotPapersIssued: json['ballotPapersIssued'] as int? ?? 0,
      ballotPapersUnused: json['ballotPapersUnused'] as int? ?? 0,
      spoiledBallots: json['spoiledBallots'] as int? ?? 0,
    );
  }
}
