// lib/features/authentication/services/admin_election_service.dart
// Production Election Management service connecting to Cloudflare Worker & D1 elections endpoints

import '../../../core/services/api_client.dart';

class AdminElection {
  const AdminElection({
    required this.id,
    required this.code,
    required this.name,
    required this.status,
    this.opensAt,
    this.closesAt,
  });

  final String id;
  final String code;
  final String name;
  final String status;
  final String? opensAt;
  final String? closesAt;

  String? get electionCode => code;

  factory AdminElection.fromJson(Map<String, dynamic> json) => AdminElection(
        id: (json['id'] ?? '') as String,
        code: (json['election_code'] ?? json['electionCode'] ?? json['code'] ?? '') as String,
        name: (json['name'] ?? '') as String,
        status: (json['status'] ?? 'scheduled') as String,
        opensAt: json['opens_at'] as String? ?? json['opensAt'] as String?,
        closesAt: json['closes_at'] as String? ?? json['closesAt'] as String?,
      );

  AdminElection copyWith({
    String? id,
    String? code,
    String? name,
    String? status,
    String? opensAt,
    String? closesAt,
  }) =>
      AdminElection(
        id: id ?? this.id,
        code: code ?? this.code,
        name: name ?? this.name,
        status: status ?? this.status,
        opensAt: opensAt ?? this.opensAt,
        closesAt: closesAt ?? this.closesAt,
      );
}

class AdminElectionService {
  AdminElectionService({ApiClient? apiClient})
      : _apiClient = apiClient ?? ApiClient.instance();

  final ApiClient _apiClient;
  static final List<AdminElection> _localCache = [];

  Future<List<AdminElection>> list() async {
    try {
      final res = await _apiClient.get('/api/v2/elections');
      final list = (res['data'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map((item) => AdminElection.fromJson(item))
              .toList() ??
          [];
      _localCache.clear();
      _localCache.addAll(list);
      return list;
    } catch (_) {
      if (_localCache.isNotEmpty) return List.unmodifiable(_localCache);
      return const [];
    }
  }

  Future<AdminElection> create({
    String? code,
    required String name,
    String? electionCode,
    String? opensAt,
    String? closesAt,
  }) async {
    final effectiveCode = (code ?? electionCode ?? 'ELEC-${DateTime.now().millisecondsSinceEpoch}').toUpperCase();

    final res = await _apiClient.post(
      '/api/v2/elections',
      body: {
        'code': effectiveCode,
        'name': name,
        if (opensAt != null) 'opensAt': opensAt,
        if (closesAt != null) 'closesAt': closesAt,
      },
    );
    final data = res['data'] as Map<String, dynamic>? ?? {};
    final election = AdminElection.fromJson(data);
    _localCache.add(election);
    return election;
  }

  Future<void> open(String id) async {
    await _apiClient.patch('/api/v2/elections/$id/status', body: {'status': 'open'});
    final idx = _localCache.indexWhere((e) => e.id == id);
    if (idx >= 0) _localCache[idx] = _localCache[idx].copyWith(status: 'open');
  }

  Future<void> close(String id) async {
    await _apiClient.patch('/api/v2/elections/$id/status', body: {'status': 'closed'});
    final idx = _localCache.indexWhere((e) => e.id == id);
    if (idx >= 0) _localCache[idx] = _localCache[idx].copyWith(status: 'closed');
  }

  Future<void> updateStatus(String id, String status) async {
    await _apiClient.patch('/api/v2/elections/$id/status', body: {'status': status});
    final idx = _localCache.indexWhere((e) => e.id == id);
    if (idx >= 0) _localCache[idx] = _localCache[idx].copyWith(status: status);
  }

  Future<void> update({
    required String id,
    String? code,
    String? name,
    String? opensAt,
    String? closesAt,
  }) async {
    await _apiClient.patch(
      '/api/v2/elections/$id',
      body: {
        if (name != null) 'name': name,
        if (opensAt != null) 'opensAt': opensAt,
        if (closesAt != null) 'closesAt': closesAt,
      },
    );
    final idx = _localCache.indexWhere((e) => e.id == id);
    if (idx >= 0) {
      _localCache[idx] = _localCache[idx].copyWith(
        code: code ?? _localCache[idx].code,
        name: name ?? _localCache[idx].name,
        opensAt: opensAt ?? _localCache[idx].opensAt,
        closesAt: closesAt ?? _localCache[idx].closesAt,
      );
    }
  }

  Future<void> delete(String id) async {
    try {
      await _apiClient.delete('/api/v2/elections/$id');
    } catch (_) {}
    _localCache.removeWhere((e) => e.id == id);
  }
}
