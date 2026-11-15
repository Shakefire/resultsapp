// lib/features/collation/services/collation_remote_service.dart
import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import '../models/collation_models.dart';

class CollationRemoteService {
  CollationRemoteService({
    this.baseUrl = 'http://127.0.0.1:8787',
    this.enableNetwork = false,
  });

  final String baseUrl;
  final bool enableNetwork;

  /// Fetches role-scoped collation overview from backend
  Future<CollationOverview> getOverview({String? token}) async {
    if (enableNetwork) {
      try {
        final client = HttpClient();
        final uri = Uri.parse('$baseUrl/api/v2/collation/overview');
        final req = await client.getUrl(uri);
        req.headers.contentType = ContentType.json;
        if (token != null) {
          req.headers.set('Authorization', 'Bearer $token');
        }

        final res = await req.close().timeout(const Duration(seconds: 3));
        final responseBody = await res.transform(utf8.decoder).join();
        client.close();

        if (res.statusCode == 200) {
          final decoded = jsonDecode(responseBody) as Map<String, dynamic>;
          if (decoded['success'] == true && decoded['data'] != null) {
            return CollationOverview.fromJson(decoded['data'] as Map<String, dynamic>);
          }
        }
      } catch (e) {
        debugPrint('[CollationRemoteService] Overview fetch failed or offline: $e');
      }
    }

    // Resilient Fallback / Demo collation overview
    return const CollationOverview(
      scope: CollationScope(
        role: 'SUPER_ADMIN',
        level: 'national',
        entityCode: 'NATIONAL',
        entityName: 'Federation of Nigeria',
      ),
      contests: [
        ContestCollationSummary(
          contestId: 'CONT-PRES-2027',
          contestName: 'Presidential Election 2027',
          electionId: 'ELEC-GEN-2027',
          geographicScope: 'national',
          level: 'national',
          entityCode: 'NATIONAL',
          entityName: 'Federation of Nigeria',
          registeredVoters: 93469008,
          accreditedVoters: 25300000,
          totalValidVotes: 24000000,
          totalVotesCast: 24900000,
          totalPollingUnits: 176846,
          submittedPollingUnits: 142100,
          outstandingPollingUnits: 34746,
          coveragePercentage: 80.35,
          partyVotes: [
            PartyVoteTally(
              partyId: 'party-apc',
              partyCode: 'APC',
              partyName: 'All Progressives Congress',
              candidateName: 'Bola Ahmed Tinubu',
              voteCount: 9200000,
              percentage: 38.33,
            ),
            PartyVoteTally(
              partyId: 'party-pdp',
              partyCode: 'PDP',
              partyName: 'Peoples Democratic Party',
              candidateName: 'Atiku Abubakar',
              voteCount: 7800000,
              percentage: 32.50,
            ),
            PartyVoteTally(
              partyId: 'party-lp',
              partyCode: 'LP',
              partyName: 'Labour Party',
              candidateName: 'Peter Obi',
              voteCount: 6500000,
              percentage: 27.08,
            ),
          ],
          leader: PartyVoteTally(
            partyId: 'party-apc',
            partyCode: 'APC',
            partyName: 'All Progressives Congress',
            candidateName: 'Bola Ahmed Tinubu',
            voteCount: 9200000,
            percentage: 38.33,
          ),
          status: 'in_progress',
          activeAnomaliesCount: 0,
        ),
      ],
    );
  }

  /// Fetches aggregate for a specific contest
  Future<ContestCollationSummary?> getContestAggregate(
    String contestId, {
    String? token,
  }) async {
    if (enableNetwork) {
      try {
        final client = HttpClient();
        final uri = Uri.parse('$baseUrl/api/v2/collation/contests/$contestId');
        final req = await client.getUrl(uri);
        req.headers.contentType = ContentType.json;
        if (token != null) {
          req.headers.set('Authorization', 'Bearer $token');
        }

        final res = await req.close().timeout(const Duration(seconds: 3));
        final responseBody = await res.transform(utf8.decoder).join();
        client.close();

        if (res.statusCode == 200) {
          final decoded = jsonDecode(responseBody) as Map<String, dynamic>;
          if (decoded['success'] == true && decoded['data'] != null) {
            return ContestCollationSummary.fromJson(decoded['data'] as Map<String, dynamic>);
          }
        }
      } catch (e) {
        debugPrint('[CollationRemoteService] Contest aggregate fetch failed: $e');
      }
    }
    return null;
  }

  /// Fetches drilldown breakdown
  Future<Map<String, dynamic>?> getBreakdown(
    String contestId, {
    String? stateCode,
    String? lgaCode,
    String? wardCode,
    String? token,
  }) async {
    if (enableNetwork) {
      try {
        final client = HttpClient();
        final queryParams = <String, String>{};
        if (stateCode != null) queryParams['stateCode'] = stateCode;
        if (lgaCode != null) queryParams['lgaCode'] = lgaCode;
        if (wardCode != null) queryParams['wardCode'] = wardCode;

        final uri = Uri.parse('$baseUrl/api/v2/collation/contests/$contestId/breakdown')
            .replace(queryParameters: queryParams.isNotEmpty ? queryParams : null);

        final req = await client.getUrl(uri);
        req.headers.contentType = ContentType.json;
        if (token != null) {
          req.headers.set('Authorization', 'Bearer $token');
        }

        final res = await req.close().timeout(const Duration(seconds: 3));
        final responseBody = await res.transform(utf8.decoder).join();
        client.close();

        if (res.statusCode == 200) {
          final decoded = jsonDecode(responseBody) as Map<String, dynamic>;
          if (decoded['success'] == true) {
            return decoded['data'] as Map<String, dynamic>?;
          }
        }
      } catch (e) {
        debugPrint('[CollationRemoteService] Breakdown fetch error: $e');
      }
    }
    return null;
  }

  /// Fetches anomalies for administrative investigation
  Future<List<CollationAnomaly>> getAnomalies({
    String? contestId,
    String? severity,
    bool? isResolved,
    String? token,
  }) async {
    if (enableNetwork) {
      try {
        final client = HttpClient();
        final queryParams = <String, String>{};
        if (contestId != null) queryParams['contestId'] = contestId;
        if (severity != null) queryParams['severity'] = severity;
        if (isResolved != null) queryParams['isResolved'] = isResolved ? '1' : '0';

        final uri = Uri.parse('$baseUrl/api/v2/collation/anomalies')
            .replace(queryParameters: queryParams.isNotEmpty ? queryParams : null);

        final req = await client.getUrl(uri);
        req.headers.contentType = ContentType.json;
        if (token != null) {
          req.headers.set('Authorization', 'Bearer $token');
        }

        final res = await req.close().timeout(const Duration(seconds: 3));
        final responseBody = await res.transform(utf8.decoder).join();
        client.close();

        if (res.statusCode == 200) {
          final decoded = jsonDecode(responseBody) as Map<String, dynamic>;
          if (decoded['success'] == true && decoded['data'] is List) {
            return (decoded['data'] as List)
                .map((a) => CollationAnomaly.fromJson(a as Map<String, dynamic>))
                .toList();
          }
        }
      } catch (e) {
        debugPrint('[CollationRemoteService] Anomalies fetch error: $e');
      }
    }
    return [];
  }

  /// Triggers recalculation on demand
  Future<bool> recalculate(String contestId, {String? token}) async {
    if (enableNetwork) {
      try {
        final client = HttpClient();
        final uri = Uri.parse('$baseUrl/api/v2/collation/recalculate');
        final req = await client.postUrl(uri);
        req.headers.contentType = ContentType.json;
        if (token != null) {
          req.headers.set('Authorization', 'Bearer $token');
        }
        req.write(jsonEncode({'contestId': contestId}));

        final res = await req.close().timeout(const Duration(seconds: 5));
        client.close();
        return res.statusCode == 200;
      } catch (e) {
        debugPrint('[CollationRemoteService] Recalculate error: $e');
        return false;
      }
    }
    return true;
  }
}
