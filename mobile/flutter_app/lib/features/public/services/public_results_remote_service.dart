// mobile/flutter_app/lib/features/public/services/public_results_remote_service.dart
// Production-grade, cross-platform public results remote service for Smart Electoral Results V2
// Strictly real data, zero mocks, supports Web, Mobile, and Desktop via package:http.

import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../../../core/config/backend_config.dart';
import '../models/public_result_models.dart';

class PublicResultsRemoteService {
  PublicResultsRemoteService({
    String? baseUrl,
    this.enableNetwork = true,
    http.Client? httpClient,
  })  : baseUrl = baseUrl ?? BackendConfig.apiBaseUrl,
        _client = httpClient ?? http.Client();

  final String baseUrl;
  final bool enableNetwork;
  final http.Client _client;

  Map<String, String> get _headers => const {
        'Accept': 'application/json',
      };

  /// Fetches list of elections that have published contests
  Future<List<PublicElection>> getPublishedElections() async {
    if (!enableNetwork) return const [];

    try {
      final uri = Uri.parse('$baseUrl/api/v2/public/results/elections');
      final res = await _client.get(uri, headers: _headers).timeout(const Duration(seconds: 8));

      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        final list = (decoded['data'] as List<dynamic>?)
                ?.map((e) => PublicElection.fromJson(e as Map<String, dynamic>))
                .toList() ??
            [];
        return list;
      }
    } catch (e) {
      debugPrint('[PublicResultsService] Error fetching published elections: $e');
    }

    return const [];
  }

  /// Fetches list of published contests
  Future<List<PublicContestSummary>> getPublishedContests({String? electionId}) async {
    if (!enableNetwork) return const [];

    try {
      var url = '$baseUrl/api/v2/public/results/contests';
      if (electionId != null && electionId.isNotEmpty) {
        url += '?electionId=$electionId';
      }
      final uri = Uri.parse(url);
      final res = await _client.get(uri, headers: _headers).timeout(const Duration(seconds: 8));

      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        final list = (decoded['data'] as List<dynamic>?)
                ?.map((c) => PublicContestSummary.fromJson(c as Map<String, dynamic>))
                .toList() ??
            [];
        return list;
      }
    } catch (e) {
      debugPrint('[PublicResultsService] Error fetching published contests: $e');
    }

    return const [];
  }

  /// Fetches authoritative aggregated contest result
  Future<PublicContestDetail?> getContestResults(
    String contestId, {
    String? level,
    String? stateCode,
    String? lgaCode,
    String? wardCode,
  }) async {
    if (!enableNetwork) return null;

    try {
      final queryParams = <String, String>{};
      if (level != null) queryParams['level'] = level;
      if (stateCode != null) queryParams['stateCode'] = stateCode;
      if (lgaCode != null) queryParams['lgaCode'] = lgaCode;
      if (wardCode != null) queryParams['wardCode'] = wardCode;

      final uri = Uri.parse('$baseUrl/api/v2/public/results/$contestId')
          .replace(queryParameters: queryParams.isNotEmpty ? queryParams : null);
      final res = await _client.get(uri, headers: _headers).timeout(const Duration(seconds: 8));

      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        if (decoded['success'] == true && decoded['data'] != null) {
          return PublicContestDetail.fromJson(decoded['data'] as Map<String, dynamic>);
        }
      }
    } catch (e) {
      debugPrint('[PublicResultsService] Error fetching contest result: $e');
    }

    return null;
  }

  /// Fetches breakdown across sub-territories (e.g. state-by-state)
  Future<List<PublicBreakdownItem>> getContestBreakdown(
    String contestId, {
    String? stateCode,
    String? lgaCode,
  }) async {
    if (!enableNetwork) return const [];

    try {
      final queryParams = <String, String>{};
      if (stateCode != null) queryParams['stateCode'] = stateCode;
      if (lgaCode != null) queryParams['lgaCode'] = lgaCode;

      final uri = Uri.parse('$baseUrl/api/v2/public/results/$contestId/breakdown')
          .replace(queryParameters: queryParams.isNotEmpty ? queryParams : null);
      final res = await _client.get(uri, headers: _headers).timeout(const Duration(seconds: 8));

      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        final list = (decoded['data'] as List<dynamic>?)
                ?.map((b) => PublicBreakdownItem.fromJson(b as Map<String, dynamic>))
                .toList() ??
            [];
        return list;
      }
    } catch (e) {
      debugPrint('[PublicResultsService] Error fetching breakdown: $e');
    }

    return const [];
  }

  /// Fetches transparency revision history for a contest
  Future<List<PublicRevisionHistoryItem>> getContestHistory(String contestId) async {
    if (!enableNetwork) return const [];

    try {
      final uri = Uri.parse('$baseUrl/api/v2/public/results/$contestId/history');
      final res = await _client.get(uri, headers: _headers).timeout(const Duration(seconds: 8));

      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        final list = (decoded['data'] as List<dynamic>?)
                ?.map((h) => PublicRevisionHistoryItem.fromJson(h as Map<String, dynamic>))
                .toList() ??
            [];
        return list;
      }
    } catch (e) {
      debugPrint('[PublicResultsService] Error fetching contest history: $e');
    }

    return const [];
  }

  /// Fetches published geography items (States, LGAs, or Wards with reporting stats)
  Future<List<PublicGeographyItem>> getGeography({
    String? contestId,
    String? stateCode,
    String? lgaCode,
  }) async {
    if (!enableNetwork) return const [];

    try {
      final queryParams = <String, String>{};
      if (contestId != null) queryParams['contestId'] = contestId;
      if (stateCode != null) queryParams['stateCode'] = stateCode;
      if (lgaCode != null) queryParams['lgaCode'] = lgaCode;

      final uri = Uri.parse('$baseUrl/api/v2/public/results/geography')
          .replace(queryParameters: queryParams.isNotEmpty ? queryParams : null);
      final res = await _client.get(uri, headers: _headers).timeout(const Duration(seconds: 8));

      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        final list = (decoded['data'] as List<dynamic>?)
                ?.map((g) => PublicGeographyItem.fromJson(g as Map<String, dynamic>))
                .toList() ??
            [];
        return list;
      }
    } catch (e) {
      debugPrint('[PublicResultsService] Error fetching geography: $e');
    }

    return const [];
  }

  /// Fetches all canonical polling units in a ward via the geography service
  Future<List<PublicPollingUnitItem>> getWardPollingUnits(
    String stateCode,
    String lgaCode,
    String wardCode,
  ) async {
    if (!enableNetwork) return const [];

    try {
      final uri = Uri.parse(
          '$baseUrl/api/v2/geography/states/${stateCode.toUpperCase()}/lgas/$lgaCode/wards/$wardCode/polling-units');
      final res = await _client.get(uri, headers: _headers).timeout(const Duration(seconds: 8));

      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        final list = (decoded['data'] as List<dynamic>?)
                ?.map((p) => PublicPollingUnitItem.fromJson(p as Map<String, dynamic>))
                .toList() ??
            [];
        return list;
      }
    } catch (e) {
      debugPrint('[PublicResultsService] Error fetching ward polling units: $e');
    }

    return const [];
  }

  /// Fetches station submissions / polling unit results for a contest
  Future<List<PublicPollingUnitItem>> getContestPollingUnits(
    String contestId, {
    String? stateCode,
    String? lgaCode,
    String? wardCode,
    String? search,
    bool includePending = true,
    int limit = 100,
  }) async {
    if (!enableNetwork) return const [];

    try {
      final queryParams = <String, String>{
        'limit': limit.toString(),
      };
      if (stateCode != null) queryParams['stateCode'] = stateCode;
      if (lgaCode != null) queryParams['lgaCode'] = lgaCode;
      if (wardCode != null) queryParams['wardCode'] = wardCode;
      if (search != null && search.isNotEmpty) queryParams['search'] = search;
      if (includePending) queryParams['includePending'] = 'true';

      final uri = Uri.parse('$baseUrl/api/v2/public/results/$contestId/polling-units')
          .replace(queryParameters: queryParams);
      final res = await _client.get(uri, headers: _headers).timeout(const Duration(seconds: 10));

      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        final list = (decoded['data'] as List<dynamic>?)
                ?.map((p) => PublicPollingUnitItem.fromJson(p as Map<String, dynamic>))
                .toList() ??
            [];
        return list;
      }
    } catch (e) {
      debugPrint('[PublicResultsService] Error fetching contest polling units: $e');
    }

    return const [];
  }

  /// Robust helper combining canonical polling units with contest returns
  /// Ensures all polling units in the ward are visible with exact status (Received vs Pending)
  Future<List<PublicPollingUnitItem>> getWardCombinedPollingUnits(
    String contestId,
    String stateCode,
    String lgaCode,
    String wardCode, {
    String? search,
  }) async {
    if (!enableNetwork) return const [];

    try {
      // 1. Fetch submitted returns for this contest and ward
      final submittedList = await getContestPollingUnits(
        contestId,
        stateCode: stateCode,
        lgaCode: lgaCode,
        wardCode: wardCode,
        search: search,
        includePending: true,
      );

      // If backend already returned pending units with status flags, return them directly
      final hasPending = submittedList.any((p) => !p.isSubmitted);
      if (hasPending && submittedList.length > 5) {
        return submittedList;
      }

      // 2. Fetch all canonical polling units in the ward to guarantee full list
      final allPus = await getWardPollingUnits(stateCode, lgaCode, wardCode);
      if (allPus.isEmpty) {
        return submittedList;
      }

      final submittedMap = {for (final p in submittedList) p.pollingUnitCode: p};

      final combined = allPus.map((pu) {
        final sub = submittedMap[pu.pollingUnitCode];
        if (sub != null) {
          return sub;
        }
        return pu;
      }).toList();

      if (search != null && search.trim().isNotEmpty) {
        final q = search.trim().toLowerCase();
        return combined.where((p) =>
            p.pollingUnitCode.toLowerCase().contains(q) ||
            p.pollingUnitName.toLowerCase().contains(q) ||
            p.delimitationCode.toLowerCase().contains(q)).toList();
      }

      return combined;
    } catch (e) {
      debugPrint('[PublicResultsService] Error merging ward polling units: $e');
      return const [];
    }
  }

  /// Exports contest results in CSV
  Future<String> exportContestCsv(String contestId) async {
    if (!enableNetwork) {
      return 'Level,Entity Code,Entity Name,Registered Voters,Accredited Voters,Turnout %,Total Valid Votes,Total Votes Cast,Rejected Ballots,Reporting PUs,Total PUs,Coverage %\n';
    }

    try {
      final uri = Uri.parse('$baseUrl/api/v2/public/results/$contestId/export?format=csv');
      final res = await _client.get(uri, headers: _headers).timeout(const Duration(seconds: 10));

      if (res.statusCode == 200) {
        return res.body;
      }
    } catch (e) {
      debugPrint('[PublicResultsService] Error exporting CSV: $e');
    }

    return 'Level,Entity Code,Entity Name,Registered Voters,Accredited Voters,Turnout %,Total Valid Votes,Total Votes Cast,Rejected Ballots,Reporting PUs,Total PUs,Coverage %\n';
  }

  /// Resolves the absolute URL for streaming public evidence
  String getEvidenceUrl(String contestId, String evidenceId) {
    return '$baseUrl/api/v2/public/results/$contestId/evidence/$evidenceId';
  }
}
