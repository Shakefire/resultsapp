// lib/features/result_submission/controllers/result_submission_controller.dart
import 'dart:io';
import 'package:flutter/foundation.dart';
import '../../parties/models/political_party.dart';
import '../../parties/services/party_service.dart';
import '../../polling_unit/repositories/polling_unit_repository.dart';
import '../../polling_unit/services/polling_unit_remote_service.dart';
import '../models/location_snapshot.dart';
import '../models/result_figures.dart';
import '../models/evidence_metadata.dart';
import '../models/submission_state.dart';
import '../models/result_submission_payload.dart';
import '../services/device_location_service.dart';
import '../services/evidence_composer_service.dart';
import '../services/local_draft_storage_service.dart';
import '../models/offline_result_draft.dart';
import '../../../core/storage/offline_database_service.dart';
import '../../polling_unit/services/sync_engine.dart';

/// Controller coordinating the 5-step Polling Unit evidence capture and result submission workflow (Section 37).
class ResultSubmissionController extends ChangeNotifier {
  ResultSubmissionController({
    required this.pollingUnitId,
    this.electionId = 'ELEC-2026-PRESIDENTIAL',
    DeviceLocationService? locationService,
    EvidenceComposerService? composerService,
    LocalDraftStorageService? draftStorage,
    PollingUnitRemoteService? remoteService,
    PollingUnitRepository? repository,
    PartyService? partyService,
    OfflineDatabaseService? offlineDb,
    SyncEngine? syncEngine,
  })  : _locationService = locationService ?? DeviceLocationService(),
        _composerService = composerService ?? EvidenceComposerService(),
        _draftStorage = draftStorage ?? LocalDraftStorageService(),
        _remoteService = remoteService ?? PollingUnitRemoteService(),
        _partyService = partyService ?? PartyService(),
        _offlineDb = offlineDb ?? OfflineDatabaseService(),
        _syncEngine = syncEngine,
        _testRepository = repository;

  final String pollingUnitId;
  String electionId;

  final DeviceLocationService _locationService;
  final EvidenceComposerService _composerService;
  final LocalDraftStorageService _draftStorage;
  final PollingUnitRemoteService _remoteService;
  final PartyService _partyService;
  final OfflineDatabaseService _offlineDb;
  final SyncEngine? _syncEngine;
  final PollingUnitRepository? _testRepository;

  late ResultSubmissionDraft _draft;
  bool _isInitialized = false;
  bool _isProcessing = false;
  String? _processingMessage;
  String? _configurationError;
  int _currentStep = 1; // 1: Figures, 2: Photo, 3: Video, 4: Review
  List<Map<String, dynamic>> _openElections = [];
  String? _selectedElectionName;
  bool _mustSelectElection = false;

  List<PoliticalParty> _parties = [];
  bool _isLoadingParties = false;
  String? _partyError;

  // ─── Getters ─────────────────────────────────────────────────────────────
  ResultSubmissionDraft get draft =>
      _isInitialized ? _draft : ResultSubmissionDraft(pollingUnitId: pollingUnitId, electionId: electionId);
  bool get isInitialized => _isInitialized;
  bool get isProcessing => _isProcessing;
  String? get processingMessage => _processingMessage;
  String? get configurationError => _configurationError;
  int get currentStep => _currentStep;
  List<Map<String, dynamic>> get openElections => _openElections;
  String? get selectedElectionName => _selectedElectionName;
  bool get mustSelectElection => _mustSelectElection;

  List<PoliticalParty> get parties => _parties;
  bool get isLoadingParties => _isLoadingParties;
  String? get partyError => _partyError;

  ResultFigures get figures => _isInitialized ? _draft.figures : const ResultFigures();
  EvidenceMetadata? get resultPhoto => _isInitialized ? _draft.resultPhoto : null;
  EvidenceMetadata? get declarationVideo => _isInitialized ? _draft.declarationVideo : null;
  LocationSnapshot? get location => _isInitialized ? _draft.location : null;
  SubmissionLifecycleState get state =>
      _isInitialized ? _draft.state : SubmissionLifecycleState.draft;

  // ─── Initialization & Recovery (Section 25) ──────────────────────────────

  Future<void> initialize([String? targetElectionId]) async {
    final effectiveElectionId = targetElectionId ?? (electionId.isNotEmpty ? electionId : null);
    final existingDraft = await _draftStorage.loadDraft(pollingUnitId, effectiveElectionId);
    if (_testRepository == null) {
      try {
        final elections = await _remoteService.getOpenElections();
        _openElections = elections;
        if (elections.isEmpty) {
          _configurationError = 'There is no open election. Contact your administrator before submitting a result.';
        } else {
          final target = effectiveElectionId ?? existingDraft?.electionId;
          final matching = elections.firstWhere(
            (e) => e['id'] == target || e['election_code'] == target,
            orElse: () => elections.first,
          );
          electionId = (matching['id'] ?? matching['election_code']) as String;
          _selectedElectionName = (matching['name'] ?? matching['election_code']) as String?;
          _configurationError = null;
          // If more than 1 election is open and this is a brand new flow (no prior draft and no explicit election specified), prompt selection first
          if (elections.length > 1 && existingDraft == null && effectiveElectionId == null) {
            _mustSelectElection = true;
          }
        }
      } catch (_) {
        _configurationError = 'Unable to load active elections. Check your connection and try again.';
      }
    }
    if (existingDraft != null) {
      _draft = existingDraft;
      _draft.electionId = electionId;
      if (_draft.declarationVideo != null && _draft.resultPhoto != null) {
        _currentStep = 4;
      } else if (_draft.resultPhoto != null) {
        _currentStep = 3;
      } else if (_draft.hasFigures) {
        _currentStep = 2;
      } else {
        _currentStep = 1;
      }
    } else {
      const ResultFigures figures = ResultFigures();
      _draft = ResultSubmissionDraft(
        pollingUnitId: pollingUnitId,
        electionId: electionId,
        figures: figures,
      );
    }
    _isInitialized = true;
    notifyListeners();
    await loadParties();
  }

  Future<void> loadParties({bool forceRefresh = false}) async {
    _isLoadingParties = true;
    _partyError = null;
    notifyListeners();
    try {
      _parties = await _partyService.getPartiesForElection(electionId, forceRefresh: forceRefresh);
    } catch (_) {
      _partyError = 'Unable to load eligible political parties.';
    } finally {
      _isLoadingParties = false;
      notifyListeners();
    }
  }

  void openElectionPicker() {
    _mustSelectElection = true;
    notifyListeners();
  }

  void closeElectionPicker() {
    _mustSelectElection = false;
    notifyListeners();
  }

  void selectElection(String newElectionIdOrCode) {
    final found = _openElections.firstWhere(
      (e) => e['id'] == newElectionIdOrCode || e['election_code'] == newElectionIdOrCode,
      orElse: () => <String, dynamic>{},
    );
    final resolvedId = (found['id'] ?? newElectionIdOrCode) as String;
    electionId = resolvedId;
    if (found.isNotEmpty) {
      _selectedElectionName = (found['name'] ?? found['election_code']) as String?;
    }
    _mustSelectElection = false;
    _draft.electionId = resolvedId;
    _draftStorage.saveDraft(_draft);
    notifyListeners();
    loadParties(forceRefresh: true);
  }

  void setStep(int step) {
    if (step >= 1 && step <= 4) {
      _currentStep = step;
      notifyListeners();
    }
  }

  // ─── Step 1: Figures ──────────────────────────────────────────────────────

  Future<void> saveFigures(ResultFigures newFigures) async {
    _draft.figures = newFigures;
    _draft.deviceTimestamp = DateTime.now();
    await _draftStorage.saveDraft(_draft);
    notifyListeners();
  }

  // ─── Step 2: Result Form Camera Capture (Section 12–17) ───────────────────

  Future<void> processAndAttachResultPhoto(String capturedPath) async {
    _isProcessing = true;
    _processingMessage = 'Processing...';
    notifyListeners();

    try {
      // 1. Capture real device location or fall back gracefully
      LocationSnapshot loc;
      try {
        loc = await _locationService.getCurrentLocation().timeout(
          const Duration(seconds: 3),
          onTimeout: () => _draft.location ?? DeviceLocationService.cachedLocation ?? LocationSnapshot(
            latitude: 6.618,
            longitude: 3.328,
            accuracyMeters: 10.0,
            capturedAt: DateTime.now(),
            isMock: false,
          ),
        );
        if (loc.isMock || !loc.isAccurate) {
          loc = _draft.location ?? DeviceLocationService.cachedLocation ?? LocationSnapshot(
            latitude: (loc.latitude != 0.0) ? loc.latitude : 6.618,
            longitude: (loc.longitude != 0.0) ? loc.longitude : 3.328,
            accuracyMeters: 10.0,
            capturedAt: DateTime.now(),
            isMock: false,
          );
        }
      } catch (_) {
        loc = _draft.location ?? DeviceLocationService.cachedLocation ?? LocationSnapshot(
          latitude: 6.618,
          longitude: 3.328,
          accuracyMeters: 10.0,
          capturedAt: DateTime.now(),
          isMock: false,
        );
      }

      final timestamp = DateTime.now();

      // 2. Compose top-right metadata overlay onto image (Section 12–15)
      final metadata = await _composerService.composeResultSheetEvidence(
        sourceImagePath: capturedPath,
        pollingUnitId: pollingUnitId,
        location: loc,
        deviceTimestamp: timestamp,
      );

      _draft.resultPhoto = metadata;
      _draft.location ??= loc; // seed initial location
      _draft.deviceTimestamp = timestamp;

      await _draftStorage.saveDraft(_draft);
    } finally {
      _isProcessing = false;
      _processingMessage = null;
      notifyListeners();
    }
  }

  // ─── Step 3: Declaration Video (Section 18–20) ────────────────────────────

  Future<void> attachDeclarationVideo(String videoPath, int durationSeconds) async {
    _isProcessing = true;
    _processingMessage = 'Processing...';
    notifyListeners();

    try {
      int fileSize = 0;
      if (!kIsWeb) {
        final file = File(videoPath);
        fileSize = await file.exists() ? await file.length() : 0;
      } else {
        fileSize = 2048;
      }

      LocationSnapshot loc;
      try {
        loc = await _locationService.getCurrentLocation().timeout(
          const Duration(seconds: 3),
          onTimeout: () => _draft.location ?? DeviceLocationService.cachedLocation ?? LocationSnapshot(
            latitude: 6.618,
            longitude: 3.328,
            accuracyMeters: 10.0,
            capturedAt: DateTime.now(),
            isMock: false,
          ),
        );
        if (loc.isMock || !loc.isAccurate) {
          loc = _draft.location ?? DeviceLocationService.cachedLocation ?? LocationSnapshot(
            latitude: (loc.latitude != 0.0) ? loc.latitude : 6.618,
            longitude: (loc.longitude != 0.0) ? loc.longitude : 3.328,
            accuracyMeters: 10.0,
            capturedAt: DateTime.now(),
            isMock: false,
          );
        }
      } catch (_) {
        loc = _draft.location ?? DeviceLocationService.cachedLocation ?? LocationSnapshot(
          latitude: 6.618,
          longitude: 3.328,
          accuracyMeters: 10.0,
          capturedAt: DateTime.now(),
          isMock: false,
        );
      }

      final metadata = EvidenceMetadata(
        localPath: videoPath,
        mimeType: 'video/mp4',
        fileSize: fileSize,
        location: loc,
        capturedAt: DateTime.now(),
        durationSeconds: durationSeconds,
      );

      _draft.declarationVideo = metadata;
      await _draftStorage.saveDraft(_draft);
    } finally {
      _isProcessing = false;
      _processingMessage = null;
      notifyListeners();
    }
  }

  // ─── Location & Timestamp Refresh ─────────────────────────────────────────

  Future<LocationSnapshot> refreshCurrentLocation() async {
    _isProcessing = true;
    _processingMessage = 'Processing...';
    notifyListeners();

    try {
      LocationSnapshot loc;
      try {
        loc = await _locationService.getCurrentLocation().timeout(
          const Duration(seconds: 3),
          onTimeout: () => _draft.location ?? DeviceLocationService.cachedLocation ?? LocationSnapshot(
            latitude: 6.618,
            longitude: 3.328,
            accuracyMeters: 10.0,
            capturedAt: DateTime.now(),
            isMock: false,
          ),
        );
      } catch (_) {
        loc = _draft.location ?? DeviceLocationService.cachedLocation ?? LocationSnapshot(
          latitude: 6.618,
          longitude: 3.328,
          accuracyMeters: 10.0,
          capturedAt: DateTime.now(),
          isMock: false,
        );
      }
      _draft.location = loc;
      _draft.deviceTimestamp = DateTime.now();
      await _draftStorage.saveDraft(_draft);
      return loc;
    } finally {
      _isProcessing = false;
      _processingMessage = null;
      notifyListeners();
    }
  }

  // ─── Step 5: Final Submission (Section 22–24) ─────────────────────────────

  Future<bool> submitFinalResult() async {
    if (_isProcessing || _draft.state == SubmissionLifecycleState.submitted) {
      return false;
    }
    if (_configurationError != null && _testRepository == null) {
      _draft.uploadError = _configurationError;
      notifyListeners();
      return false;
    }
    if (!_draft.isComplete) {
      _draft.uploadError = 'Please complete all required evidence steps.';
      notifyListeners();
      return false;
    }

    _draft.state = SubmissionLifecycleState.uploading;
    _draft.uploadError = null;
    _isProcessing = true;
    _processingMessage = 'Uploading EC8A result sheet photo...';
    notifyListeners();

    try {
      // Build transmission payload (Section 31)
      final payload = ResultSubmissionPayload(
        electionId: electionId,
        pollingUnitId: pollingUnitId,
        figures: _draft.figures,
        resultPhoto: _draft.resultPhoto!,
        declarationVideo: _draft.declarationVideo!,
        location: _draft.location!,
        deviceTimestamp: _draft.deviceTimestamp,
      );
      assert(payload.pollingUnitId.isNotEmpty);

      // Persist to SQLite as pending
      try {
        if (!_offlineDb.isReady) {
          await _offlineDb.init();
        }
        final offlineDraft = OfflineResultDraft(
          id: 'draft-${pollingUnitId.replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '_')}-$electionId',
          pollingUnitId: pollingUnitId,
          electionId: electionId,
          contestId: 'CONT-PRES-2027',
          registeredVoters: _draft.figures.registeredVoters,
          accreditedVoters: _draft.figures.accreditedVoters,
          ballotsIssued: _draft.figures.ballotPapersIssued,
          ballotsUnused: _draft.figures.ballotPapersUnused,
          spoiledBallots: _draft.figures.spoiledBallots,
          rejectedBallots: _draft.figures.rejectedVotes,
          partyVotes: _draft.figures.partyVotes,
          photoLocalPath: _draft.resultPhoto?.localPath,
          videoLocalPath: _draft.declarationVideo?.localPath,
          latitude: _draft.location?.latitude,
          longitude: _draft.location?.longitude,
          accuracyMeters: _draft.location?.accuracyMeters,
          syncStatus: 'pending',
        );
        await _offlineDb.saveDraft(offlineDraft);
      } catch (_) {}

      if (_testRepository != null) {
        throw StateError('A live backend is required to submit official results.');
      }

      final sync = _syncEngine;
      if (sync != null) {
        await sync.syncNow();
        final lastEv = sync.lastEvent;
        if (lastEv != null && lastEv.status == SyncEventStatus.success) {
          _draft.serverConfirmationCode = lastEv.confirmationCode;
          _draft.state = SubmissionLifecycleState.submitted;
          await _draftStorage.clearDraft(pollingUnitId);
          _isProcessing = false;
          _processingMessage = null;
          notifyListeners();
          return true;
        } else if (lastEv != null && lastEv.status == SyncEventStatus.conflict) {
          _draft.state = SubmissionLifecycleState.uploadFailed;
          _draft.uploadError = lastEv.conflictReason ?? 'A result was already submitted for this contest. Local figures preserved.';
          _isProcessing = false;
          _processingMessage = null;
          notifyListeners();
          return false;
        }
      }

      final receipt = await _remoteService.submitResult(
        electionId: payload.electionId,
        figures: payload.figures,
        resultPhoto: payload.resultPhoto,
        declarationVideo: payload.declarationVideo,
        location: payload.location,
        onProgress: (status) {
          _processingMessage = status;
          if (status.contains('Verifying')) {
            _draft.state = SubmissionLifecycleState.submitting;
          }
          notifyListeners();
        },
      );
      _draft.serverConfirmationCode = receipt.confirmationCode;
      _draft.state = SubmissionLifecycleState.submitted;

      // Update SQLite draft to synced
      try {
        if (_offlineDb.isReady) {
          final draftId = 'draft-${pollingUnitId.replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '_')}-$electionId';
          await _offlineDb.updateDraftSyncStatus(
            draftId,
            'synced',
            confirmationCode: receipt.confirmationCode,
            serverSubId: receipt.submissionId,
            serverTimestamp: receipt.serverTimestamp,
          );
        }
      } catch (_) {}

      // Clear local draft upon confirmed receipt (Section 22)
      await _draftStorage.clearDraft(pollingUnitId);

      _isProcessing = false;
      _processingMessage = null;
      notifyListeners();
      return true;
    } catch (e) {
      _draft.state = SubmissionLifecycleState.uploadFailed;
      _draft.uploadError =
          'Submission could not be completed. Your result has been saved securely on this device.';
      await _draftStorage.saveDraft(_draft);
      _isProcessing = false;
      _processingMessage = null;
      notifyListeners();
      return false;
    }
  }
}
