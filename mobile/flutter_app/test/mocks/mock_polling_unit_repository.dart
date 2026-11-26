// test/mocks/mock_polling_unit_repository.dart
// Test double strictly used for deterministic unit tests, isolated from runtime builds
import 'package:smart_electoral_results_app/features/polling_unit/models/polling_unit_assignment.dart';
import 'package:smart_electoral_results_app/features/polling_unit/models/result_submission.dart';
import 'package:smart_electoral_results_app/features/polling_unit/repositories/polling_unit_repository.dart';

class MockPollingUnitRepository implements PollingUnitRepository {
  MockPollingUnitRepository({
    PollingUnitAssignment? initialAssignment,
    ResultSubmission? initialResult,
    this.shouldFail = false,
  })  : _assignment = initialAssignment ??
            const PollingUnitAssignment(
              pollingUnitId: 'PU 0047',
              pollingUnitName: 'Gwarinpa Primary School',
              ward: 'Ward 03',
              lga: 'AMAC',
              state: 'FCT',
              location: 'Gwarinpa Primary School, Abuja',
              delimitationCode: '03-01-03-047',
            ),
        _result = initialResult ?? ResultSubmission.initial();

  static final MockPollingUnitRepository _instance = MockPollingUnitRepository();
  factory MockPollingUnitRepository.instance() => _instance;

  PollingUnitAssignment _assignment;
  ResultSubmission _result;

  bool shouldFail;

  Future<void> _simulateNetworkDelay([int ms = 50]) async {
    await Future.delayed(Duration(milliseconds: ms));
  }

  @override
  Future<PollingUnitAssignment> getAssignment() async {
    await _simulateNetworkDelay();
    if (shouldFail) {
      throw Exception('Unable to connect to the electoral network.');
    }
    return _assignment;
  }

  @override
  Future<ResultSubmission?> getCurrentResult() async {
    await _simulateNetworkDelay();
    if (shouldFail) {
      throw Exception('Unable to retrieve current result status.');
    }
    return _result;
  }

  @override
  Future<String> getEvidenceDownloadUrl(String objectKey) async => '';

  void setAssignment(PollingUnitAssignment assignment) {
    _assignment = assignment;
  }

  void setResult(ResultSubmission result) {
    _result = result;
  }

  void simulateResultStatus(ResultStatus status) {
    _result = _result.copyWith(
      status: status,
      submittedAt: status == ResultStatus.notSubmitted ? null : DateTime.now(),
      registeredVoters: _result.registeredVoters ?? 850,
      accreditedVoters: _result.accreditedVoters ?? 420,
      ballotsCast: _result.ballotsCast ?? 420,
      rejectedVotes: _result.rejectedVotes ?? 10,
      validVotes: _result.validVotes ?? 410,
      partyVotes: _result.partyVotes.isNotEmpty ? _result.partyVotes : const {'APC': 180, 'PDP': 120, 'LP': 110},
    );
  }

  @override
  void reset() {}
}
