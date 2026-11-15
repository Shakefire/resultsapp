// lib/features/polling_unit/repositories/polling_unit_repository.dart
import '../models/polling_unit_assignment.dart';
import '../models/result_submission.dart';

/// Abstract repository defining data operations for the Polling Unit operational screen.
abstract class PollingUnitRepository {
  /// Fetches the authenticated staff member's assigned polling unit info.
  Future<PollingUnitAssignment> getAssignment();

  /// Fetches the latest result submission record for this polling unit.
  Future<ResultSubmission?> getCurrentResult();

  /// Returns a download URL for submitted evidence.
  Future<String> getEvidenceDownloadUrl(String objectKey);

  /// Clears in-memory cached records so a new user or assignment loads fresh.
  void reset() {}
}
