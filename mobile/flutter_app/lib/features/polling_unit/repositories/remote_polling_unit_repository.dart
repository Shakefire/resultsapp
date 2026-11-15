// lib/features/polling_unit/repositories/remote_polling_unit_repository.dart
// V2 offline stub — delegates to MockPollingUnitRepository.

import '../models/polling_unit_assignment.dart';
import '../models/result_submission.dart';
import 'mock_polling_unit_repository.dart';
import 'polling_unit_repository.dart';

class RemotePollingUnitRepository implements PollingUnitRepository {
  RemotePollingUnitRepository({dynamic service, dynamic draftStorage});

  final _mock = MockPollingUnitRepository.instance();

  @override
  Future<PollingUnitAssignment> getAssignment() => _mock.getAssignment();

  @override
  Future<ResultSubmission?> getCurrentResult() => _mock.getCurrentResult();

  @override
  Future<String> getEvidenceDownloadUrl(String objectKey) => _mock.getEvidenceDownloadUrl(objectKey);

  @override
  void reset() => _mock.reset();
}
