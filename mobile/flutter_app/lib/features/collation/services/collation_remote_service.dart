// lib/features/collation/services/collation_remote_service.dart
import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import '../../../core/config/backend_config.dart';
import '../models/collation_models.dart';

class CollationRemoteService {
  CollationRemoteService({
    String? baseUrl,
    bool? enableNetwork,
  })  : baseUrl = baseUrl ?? BackendConfig.apiBaseUrl,
        enableNetwork = enableNetwork ?? true;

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

    // Empty overview on connection failure
    return const CollationOverview(
      scope: CollationScope(
        role: 'STAFF',
        level: 'unknown',
        entityCode: '',
        entityName: '',
      ),
      contests: [],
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
    return false;
  }
}
