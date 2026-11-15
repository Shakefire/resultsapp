// lib/features/polling_unit/controllers/polling_unit_dashboard_controller.dart
import 'package:flutter/foundation.dart';
import '../models/polling_unit_assignment.dart';
import '../models/result_submission.dart';
import '../repositories/polling_unit_repository.dart';
import '../repositories/remote_polling_unit_repository.dart';
import '../../result_submission/models/submission_state.dart';
import '../../result_submission/models/offline_result_draft.dart';
import '../../result_submission/services/local_draft_storage_service.dart';
import '../../../core/storage/offline_database_service.dart';
import '../services/sync_engine.dart';

/// State status for the Polling Unit Dashboard.
enum DashboardStateStatus {
  initial,
  loading,
  loaded,
  error,
}

/// Controller managing data and interaction states for the Polling Unit Staff Dashboard.
class PollingUnitDashboardController extends ChangeNotifier {
  PollingUnitDashboardController({
    PollingUnitRepository? repository,
    LocalDraftStorageService? draftStorage,
    OfflineDatabaseService? offlineDb,
    SyncEngine? syncEngine,
  })  : _repository = repository ?? RemotePollingUnitRepository(),
        _draftStorage = draftStorage ?? LocalDraftStorageService(),
        _offlineDb = offlineDb ?? OfflineDatabaseService(),
        _syncEngine = syncEngine;

  final PollingUnitRepository _repository;
  final LocalDraftStorageService _draftStorage;
  final OfflineDatabaseService _offlineDb;
  final SyncEngine? _syncEngine;

  DashboardStateStatus _status = DashboardStateStatus.initial;
  String? _errorMessage;

  PollingUnitAssignment? _assignment;
  ResultSubmission? _result;
  List<ResultSubmissionDraft> _pendingDrafts = [];
  List<OfflineResultDraft> _offlineDrafts = [];

  int _selectedTabIndex = 0;

  // ─── Getters ─────────────────────────────────────────────────────────────
  DashboardStateStatus get status => _status;
  bool get isLoading => _status == DashboardStateStatus.loading || _status == DashboardStateStatus.initial;
  bool get hasError => _status == DashboardStateStatus.error;
  String? get errorMessage => _errorMessage;

  PollingUnitAssignment? get assignment => _assignment;
  ResultSubmission? get result => _result;
  List<ResultSubmissionDraft> get pendingDrafts => _pendingDrafts;
  List<OfflineResultDraft> get offlineDrafts => _offlineDrafts;

  int get selectedTabIndex => _selectedTabIndex;
  bool get isOnline => _syncEngine?.isOnline ?? true;
  bool get isSyncing => _syncEngine?.isSyncing ?? false;
  int get pendingSyncCount =>
      _offlineDrafts.where((d) => d.isPending || d.isSyncing || d.isFailed).length;
  String? get syncStatusMessage => _syncEngine?.syncStatusMessage;

  // ─── Public Actions ──────────────────────────────────────────────────────

  void setTabIndex(int index) {
    if (_selectedTabIndex != index) {
      _selectedTabIndex = index;
      notifyListeners();
    }
  }

  /// Initializes offline storage and loads all dashboard data.
  Future<void> loadDashboard() async {
    _status = DashboardStateStatus.loading;
    _errorMessage = null;
    notifyListeners();

    try {
      if (!_offlineDb.isReady) {
        await _offlineDb.init().timeout(const Duration(milliseconds: 200), onTimeout: () {});
      }
    } catch (_) {}

    try {
      final assignmentFuture = _repository.getAssignment();
      final resultFuture = _repository.getCurrentResult();

      final results = await Future.wait([
        assignmentFuture,
        resultFuture,
      ]);

      _assignment = results[0] as PollingUnitAssignment;
      _result = results[1] as ResultSubmission?;

      // Pre-cache assignment in SQLite for offline access
      if (_assignment != null && _offlineDb.isReady) {
        await _offlineDb.cacheAssignment({
          'polling_unit_code': _assignment!.pollingUnitId,
          'polling_unit_name': _assignment!.pollingUnitName,
          'ward_name': _assignment!.ward,
          'lga_name': _assignment!.lga,
          'state_code': (_assignment!.delimitationCode ?? 'FC-06-01-001').split('-').first,
          'delimitation_code': _assignment!.delimitationCode ?? 'FC-06-01-001',
        });
      }

      await _loadDrafts();

      _status = DashboardStateStatus.loaded;
      _errorMessage = null;
      notifyListeners();
    } catch (e) {
      // Check offline SQLite cache for cached assignment
      if (_offlineDb.isReady) {
        final cached = await _offlineDb.getCachedAssignment();
        if (cached != null) {
          _assignment = PollingUnitAssignment(
            pollingUnitId: cached['polling_unit_code'] as String? ?? 'PU-AMAC-W01-U001',
            pollingUnitName: cached['polling_unit_name'] as String? ?? 'City Centre Primary School',
            ward: cached['ward_name'] as String? ?? 'City Centre',
            lga: cached['lga_name'] as String? ?? 'AMAC',
            state: cached['state_name'] as String? ?? 'FCT',
            delimitationCode: cached['delimitation_code'] as String? ?? 'FC-06-01-001',
          );
          await _loadDrafts();
          _status = DashboardStateStatus.loaded;
          _errorMessage = null;
          notifyListeners();
          return;
        }
      }

      _status = DashboardStateStatus.error;
      _errorMessage = 'Unable to load dashboard.\nPlease check your connection and try again.';
      notifyListeners();
    }
  }

  Future<void> _loadDrafts() async {
    final puId = _assignment?.pollingUnitId;
    if (_offlineDb.isReady) {
      try {
        _offlineDrafts = await _offlineDb.getDrafts(pollingUnitId: puId);
      } catch (_) {
        _offlineDrafts = [];
      }
    }

    try {
      final allDrafts = await _draftStorage.loadAllDrafts(puId);
      _pendingDrafts = allDrafts
          .where((d) => d.state != SubmissionLifecycleState.submitted)
          .toList();
    } catch (_) {
      _pendingDrafts = [];
    }
  }

  /// Retries fetching dashboard data.
  Future<void> retry() => loadDashboard();

  /// Refreshes dashboard data quietly (e.g. pull-to-refresh).
  Future<void> refresh() async {
    try {
      final assignmentFuture = _repository.getAssignment();
      final resultFuture = _repository.getCurrentResult();

      final results = await Future.wait([
        assignmentFuture,
        resultFuture,
      ]);

      _assignment = results[0] as PollingUnitAssignment;
      _result = results[1] as ResultSubmission?;
    } catch (_) {
      // Quiet refresh error, retain previous state
    }

    await _loadDrafts();
    notifyListeners();
  }

  /// Triggers immediate manual sync of all pending records.
  Future<void> syncAllPending() async {
    if (_syncEngine != null) {
      await _syncEngine.syncNow();
    }
    await refresh();
  }

  Future<String> getEvidenceDownloadUrl(String objectKey) => _repository.getEvidenceDownloadUrl(objectKey);

  /// Resets controller state and clears cached repository data.
  void reset() {
    _status = DashboardStateStatus.initial;
    _assignment = null;
    _result = null;
    _pendingDrafts = [];
    _offlineDrafts = [];
    _errorMessage = null;
    _selectedTabIndex = 0;
    _repository.reset();
    notifyListeners();
  }
}
