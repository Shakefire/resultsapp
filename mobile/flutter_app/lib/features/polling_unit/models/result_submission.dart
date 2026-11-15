// lib/features/polling_unit/models/result_submission.dart
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';

/// Enum representing the direct collation lifecycle states of a polling unit result.
enum ResultStatus {
  notSubmitted,
  draft,
  submitted,
  verified,
}

extension ResultStatusExtension on ResultStatus {
  /// Clean human-readable title for the status card.
  String get displayTitle {
    switch (this) {
      case ResultStatus.notSubmitted:
        return 'Not submitted';
      case ResultStatus.draft:
        return 'Draft in progress';
      case ResultStatus.submitted:
        return 'Submitted';
      case ResultStatus.verified:
        return 'Verified';
    }
  }

  /// Default descriptive text explaining current result status.
  String get defaultDescription {
    switch (this) {
      case ResultStatus.notSubmitted:
        return 'No result has been submitted for this polling unit yet.';
      case ResultStatus.draft:
        return 'A result collection draft is saved securely on this device.';
      case ResultStatus.submitted:
        return 'Result uploaded successfully and directly collated into official totals.';
      case ResultStatus.verified:
        return 'Official collation record locked and verified.';
    }
  }

  /// Action button label for the card.
  String get actionLabel {
    switch (this) {
      case ResultStatus.notSubmitted:
        return 'START RESULT COLLECTION';
      case ResultStatus.draft:
        return 'RESUME SUBMISSION';
      case ResultStatus.submitted:
      case ResultStatus.verified:
        return 'VIEW SUBMISSION';
    }
  }

  /// Primary icon representing this status (text + iconography, no color alone).
  IconData get statusIcon {
    switch (this) {
      case ResultStatus.notSubmitted:
        return Icons.radio_button_unchecked_rounded;
      case ResultStatus.draft:
        return Icons.edit_note_rounded;
      case ResultStatus.submitted:
      case ResultStatus.verified:
        return Icons.check_circle_rounded;
    }
  }

  /// Status tint color.
  Color get statusColor {
    switch (this) {
      case ResultStatus.notSubmitted:
        return AppColors.textSecondary;
      case ResultStatus.draft:
        return AppColors.warning;
      case ResultStatus.submitted:
      case ResultStatus.verified:
        return AppColors.success;
    }
  }

  /// Light background tint for status indicator badge.
  Color get statusLightColor {
    switch (this) {
      case ResultStatus.notSubmitted:
        return AppColors.background;
      case ResultStatus.draft:
        return AppColors.warningLight;
      case ResultStatus.submitted:
      case ResultStatus.verified:
        return AppColors.successLight;
    }
  }
}

/// Model representing a Polling Unit's result submission record under direct collation.
class ResultSubmission {
  const ResultSubmission({
    required this.id,
    required this.status,
    this.submittedAt,
    this.registeredVoters,
    this.accreditedVoters,
    this.ballotsCast,
    this.rejectedVotes,
    this.validVotes,
    this.partyVotes = const {},
    this.delimitationCode,
    this.integrityHash,
    this.evidence = const [],
  });

  final String id;
  final ResultStatus status;
  final DateTime? submittedAt;
  final int? registeredVoters;
  final int? accreditedVoters;
  final int? ballotsCast;
  final int? rejectedVotes;
  final int? validVotes;
  final Map<String, int> partyVotes;
  final String? delimitationCode;
  final String? integrityHash;
  final List<ResultEvidence> evidence;

  bool get isSubmitted => status == ResultStatus.submitted || status == ResultStatus.verified;
  bool get isDraft => status == ResultStatus.draft;
  bool get canSubmit => status == ResultStatus.notSubmitted || status == ResultStatus.draft;

  /// Helper factory for an unsubmitted initial state.
  factory ResultSubmission.initial() {
    return const ResultSubmission(
      id: '',
      status: ResultStatus.notSubmitted,
    );
  }

  ResultSubmission copyWith({
    String? id,
    ResultStatus? status,
    DateTime? submittedAt,
    int? registeredVoters,
    int? accreditedVoters,
    int? ballotsCast,
    int? rejectedVotes,
    int? validVotes,
    Map<String, int>? partyVotes,
    String? delimitationCode,
    String? integrityHash,
    List<ResultEvidence>? evidence,
  }) {
    return ResultSubmission(
      id: id ?? this.id,
      status: status ?? this.status,
      submittedAt: submittedAt ?? this.submittedAt,
      registeredVoters: registeredVoters ?? this.registeredVoters,
      accreditedVoters: accreditedVoters ?? this.accreditedVoters,
      ballotsCast: ballotsCast ?? this.ballotsCast,
      rejectedVotes: rejectedVotes ?? this.rejectedVotes,
      validVotes: validVotes ?? this.validVotes,
      partyVotes: partyVotes ?? this.partyVotes,
      delimitationCode: delimitationCode ?? this.delimitationCode,
      integrityHash: integrityHash ?? this.integrityHash,
      evidence: evidence ?? this.evidence,
    );
  }
}

class ResultEvidence {
  const ResultEvidence({required this.objectKey, required this.type, required this.mimeType});
  final String objectKey;
  final String type;
  final String mimeType;
}
