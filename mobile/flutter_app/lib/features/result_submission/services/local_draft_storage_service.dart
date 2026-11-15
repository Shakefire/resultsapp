// lib/features/result_submission/services/local_draft_storage_service.dart
import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';
import '../models/submission_state.dart';

/// Service for persisting and recovering result submission drafts locally (Section 25).
/// Guarantees that completed figures, media paths, and GPS coordinates survive interruptions.
/// Supports multiple pending drafts across different elections / contests.
class LocalDraftStorageService {
  LocalDraftStorageService();

  static final Map<String, ResultSubmissionDraft> _webMemoryDrafts = {};

  String _buildDraftKey(String pollingUnitId, String electionId) {
    final sanitizedPu = pollingUnitId.replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '_');
    final sanitizedElec = electionId.replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '_');
    return '${sanitizedPu}__$sanitizedElec';
  }

  Future<File?> _getDraftFile(String pollingUnitId, [String? electionId]) async {
    if (kIsWeb) return null;
    try {
      final appDir = await getApplicationDocumentsDirectory()
          .timeout(const Duration(milliseconds: 300));
      final draftsDir = Directory('${appDir.path}/drafts');
      if (!await draftsDir.exists()) {
        await draftsDir.create(recursive: true);
      }
      final key = electionId != null && electionId.isNotEmpty
          ? _buildDraftKey(pollingUnitId, electionId)
          : pollingUnitId.replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '_');
      return File('${draftsDir.path}/draft_$key.json');
    } catch (_) {
      return null;
    }
  }

  /// Saves or updates the current draft to disk.
  Future<void> saveDraft(ResultSubmissionDraft draft) async {
    final compositeKey = _buildDraftKey(draft.pollingUnitId, draft.electionId);
    if (kIsWeb) {
      _webMemoryDrafts[draft.pollingUnitId] = draft;
      _webMemoryDrafts[compositeKey] = draft;
      return;
    }
    try {
      // Save both under composite key and polling unit fallback key
      final compositeFile = await _getDraftFile(draft.pollingUnitId, draft.electionId);
      final jsonString = jsonEncode(draft.toJson());
      if (compositeFile != null) {
        await compositeFile.writeAsString(jsonString);
      }
      final fallbackFile = await _getDraftFile(draft.pollingUnitId);
      if (fallbackFile != null) {
        await fallbackFile.writeAsString(jsonString);
      }
    } catch (_) {
      // Non-fatal persistence failure
    }
  }

  /// Attempts to restore a saved draft for the specified Polling Unit and optional election.
  Future<ResultSubmissionDraft?> loadDraft(String pollingUnitId, [String? electionId]) async {
    if (kIsWeb) {
      if (electionId != null && electionId.isNotEmpty) {
        final compositeKey = _buildDraftKey(pollingUnitId, electionId);
        if (_webMemoryDrafts.containsKey(compositeKey)) {
          return _webMemoryDrafts[compositeKey];
        }
      }
      return _webMemoryDrafts[pollingUnitId];
    }
    try {
      if (electionId != null && electionId.isNotEmpty) {
        final compositeFile = await _getDraftFile(pollingUnitId, electionId);
        if (compositeFile != null && await compositeFile.exists()) {
          final content = await compositeFile.readAsString();
          if (content.isNotEmpty) {
            return ResultSubmissionDraft.fromJson(jsonDecode(content) as Map<String, dynamic>);
          }
        }
      }

      final file = await _getDraftFile(pollingUnitId);
      if (file == null || !await file.exists()) return null;

      final content = await file.readAsString();
      if (content.isEmpty) return null;

      final Map<String, dynamic> jsonMap =
          jsonDecode(content) as Map<String, dynamic>;
      return ResultSubmissionDraft.fromJson(jsonMap);
    } catch (_) {
      return null;
    }
  }

  /// Loads all active saved drafts for the specified Polling Unit across all elections.
  Future<List<ResultSubmissionDraft>> loadAllDrafts([String? pollingUnitId]) async {
    final List<ResultSubmissionDraft> drafts = [];
    if (kIsWeb) {
      final seen = <String>{};
      for (final entry in _webMemoryDrafts.entries) {
        final draft = entry.value;
        if (pollingUnitId != null && pollingUnitId.isNotEmpty && draft.pollingUnitId != pollingUnitId) {
          continue;
        }
        final uniqueKey = '${draft.pollingUnitId}_${draft.electionId}';
        if (!seen.contains(uniqueKey)) {
          seen.add(uniqueKey);
          drafts.add(draft);
        }
      }
      return drafts;
    }

    try {
      final appDir = await getApplicationDocumentsDirectory()
          .timeout(const Duration(milliseconds: 300));
      final draftsDir = Directory('${appDir.path}/drafts');
      if (!await draftsDir.exists()) return drafts;

      final seen = <String>{};
      final files = draftsDir.listSync().whereType<File>();
      for (final file in files) {
        if (!file.path.endsWith('.json')) continue;
        try {
          final content = await file.readAsString();
          if (content.isEmpty) continue;
          final draft = ResultSubmissionDraft.fromJson(jsonDecode(content) as Map<String, dynamic>);
          if (pollingUnitId != null && pollingUnitId.isNotEmpty && draft.pollingUnitId != pollingUnitId) {
            continue;
          }
          final uniqueKey = '${draft.pollingUnitId}_${draft.electionId}';
          if (!seen.contains(uniqueKey)) {
            seen.add(uniqueKey);
            drafts.add(draft);
          }
        } catch (_) {}
      }
    } catch (_) {}

    return drafts;
  }

  /// Clears the draft upon confirmed backend submission receipt.
  Future<void> clearDraft(String pollingUnitId, [String? electionId]) async {
    if (kIsWeb) {
      _webMemoryDrafts.remove(pollingUnitId);
      if (electionId != null && electionId.isNotEmpty) {
        _webMemoryDrafts.remove(_buildDraftKey(pollingUnitId, electionId));
      }
      return;
    }
    try {
      final file = await _getDraftFile(pollingUnitId);
      if (file != null && await file.exists()) {
        await file.delete();
      }
      if (electionId != null && electionId.isNotEmpty) {
        final compositeFile = await _getDraftFile(pollingUnitId, electionId);
        if (compositeFile != null && await compositeFile.exists()) {
          await compositeFile.delete();
        }
      }
    } catch (_) {}
  }
}
