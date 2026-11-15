// lib/features/result_submission/services/ec8a_math_validation_engine.dart

enum EC8AValidationSeverity {
  passed,      // Green: Arithmetic balanced and complete
  incomplete,  // Amber: Incomplete input or requires attention
  error,       // Red: Mathematical discrepancy or over-voting detected
}

class EC8AValidationMessage {
  const EC8AValidationMessage({
    required this.severity,
    required this.title,
    required this.description,
  });

  final EC8AValidationSeverity severity;
  final String title;
  final String description;
}

class EC8AValidationReport {
  const EC8AValidationReport({
    required this.isValid,
    required this.totalValidVotes,
    required this.totalVotesCast,
    required this.accreditedVoters,
    required this.rejectedBallots,
    required this.overVotingDiscrepancy,
    required this.isOverVoting,
    required this.messages,
  });

  final bool isValid;
  final int totalValidVotes;
  final int totalVotesCast;
  final int accreditedVoters;
  final int rejectedBallots;
  final int overVotingDiscrepancy;
  final bool isOverVoting;
  final List<EC8AValidationMessage> messages;

  EC8AValidationSeverity get primarySeverity {
    if (messages.any((m) => m.severity == EC8AValidationSeverity.error)) {
      return EC8AValidationSeverity.error;
    }
    if (messages.any((m) => m.severity == EC8AValidationSeverity.incomplete)) {
      return EC8AValidationSeverity.incomplete;
    }
    return EC8AValidationSeverity.passed;
  }
}

/// Dedicated, pure-logic mathematical validation engine for INEC Form EC8A.
/// Operates dynamically across variable counts of political parties in real time.
class EC8AMathValidationEngine {
  const EC8AMathValidationEngine();

  /// Evaluates the complete Form EC8A mathematical balance in real-time.
  static EC8AValidationReport validate({
    int registeredVoters = 0,
    required int accreditedVoters,
    required Map<String, int?> partyVotes, // Party ID -> entered vote or null if empty
    required int? rejectedBallots,
    int? ballotsIssued,
    int? ballotsUnused,
    int? spoiledBallots,
  }) {
    final List<EC8AValidationMessage> messages = [];

    // Check 0: Accreditation cannot exceed registered voters if registered voters is provided
    if (registeredVoters > 0 && accreditedVoters > registeredVoters) {
      messages.add(EC8AValidationMessage(
        severity: EC8AValidationSeverity.error,
        title: 'Accreditation Discrepancy',
        description: 'Accredited voters ($accreditedVoters) cannot exceed registered voters ($registeredVoters).',
      ));
    }

    // 1. Party vote summation
    int validVotesSum = 0;
    bool hasEmptyParty = false;
    bool hasNegativeParty = false;

    for (final entry in partyVotes.entries) {
      final val = entry.value;
      if (val == null) {
        hasEmptyParty = true;
      } else if (val < 0) {
        hasNegativeParty = true;
      } else {
        validVotesSum += val;
      }
    }

    final int rejected = (rejectedBallots != null && rejectedBallots >= 0) ? rejectedBallots : 0;
    final int totalVotesCast = validVotesSum + rejected;

    // Check 1: Incomplete party entries
    if (hasEmptyParty) {
      messages.add(const EC8AValidationMessage(
        severity: EC8AValidationSeverity.incomplete,
        title: 'Incomplete entry',
        description: 'Enter the votes recorded for all required political parties.',
      ));
    }

    // Check 2: Invalid negative figures
    if (hasNegativeParty || (rejectedBallots != null && rejectedBallots < 0)) {
      messages.add(const EC8AValidationMessage(
        severity: EC8AValidationSeverity.error,
        title: 'Negative vote values',
        description: 'Vote counts and rejected ballots cannot be negative numbers.',
      ));
    }

    // Check 3: Station accreditation check
    if (accreditedVoters <= 0) {
      messages.add(const EC8AValidationMessage(
        severity: EC8AValidationSeverity.incomplete,
        title: 'Accreditation Required',
        description: 'Enter the official number of BVAS-accredited voters.',
      ));
    }

    // Check 4: Over-voting detection (Section 5.C)
    final int discrepancy = totalVotesCast - accreditedVoters;
    final bool isOverVoting = accreditedVoters > 0 && discrepancy > 0;

    if (isOverVoting) {
      messages.add(EC8AValidationMessage(
        severity: EC8AValidationSeverity.error,
        title: 'Over-voting detected',
        description: 'Total votes cast exceed accredited voters by $discrepancy.',
      ));
    }

    // Check 5: Ballot Paper Reconciliation (Section 5.D)
    if (ballotsIssued != null && ballotsIssued > 0) {
      final int unused = ballotsUnused ?? 0;
      final int spoiled = spoiledBallots ?? 0;
      final int usedBallots = totalVotesCast + spoiled;

      if (ballotsIssued != (usedBallots + unused)) {
        final ballotDiff = ballotsIssued - (usedBallots + unused);
        messages.add(EC8AValidationMessage(
          severity: EC8AValidationSeverity.error,
          title: 'Ballot Paper Discrepancy',
          description: 'Ballot papers issued ($ballotsIssued) must equal used ($usedBallots) + unused ($unused). Discrepancy: ${ballotDiff.abs()}.',
        ));
      }
    }

    // Check 6: All balanced check (Green status)
    if (messages.isEmpty && accreditedVoters > 0 && !hasEmptyParty) {
      messages.add(EC8AValidationMessage(
        severity: EC8AValidationSeverity.passed,
        title: 'Figures balanced',
        description: 'All party votes have been included in the total valid votes ($validVotesSum). Total votes cast ($totalVotesCast) within accredited voters ($accreditedVoters).',
      ));
    }

    final bool overallValid = !isOverVoting &&
        !hasEmptyParty &&
        !hasNegativeParty &&
        accreditedVoters > 0 &&
        messages.every((m) => m.severity != EC8AValidationSeverity.error);

    return EC8AValidationReport(
      isValid: overallValid,
      totalValidVotes: validVotesSum,
      totalVotesCast: totalVotesCast,
      accreditedVoters: accreditedVoters,
      rejectedBallots: rejected,
      overVotingDiscrepancy: isOverVoting ? discrepancy : 0,
      isOverVoting: isOverVoting,
      messages: messages,
    );
  }
}
