// lib/features/authentication/services/admin_election_service.dart
// V2 offline stub — real backend pending Phase 2.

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
  AdminElectionService();

  static final List<AdminElection> _mockElections = [
    const AdminElection(
      id: 'ELEC-PRES-2027',
      code: 'PRES-2027',
      name: 'Presidential Election 2027',
      status: 'open',
      opensAt: '2027-02-20T08:00:00Z',
      closesAt: '2027-02-20T18:00:00Z',
    ),
    const AdminElection(
      id: 'ELEC-SEN-2027',
      code: 'SEN-2027',
      name: 'Senatorial Election 2027',
      status: 'scheduled',
      opensAt: '2027-02-20T08:00:00Z',
      closesAt: '2027-02-20T18:00:00Z',
    ),
  ];

  Future<List<AdminElection>> list() async => List.unmodifiable(_mockElections);

  Future<AdminElection> create({
    String? code,
    required String name,
    String? electionCode,
    String? opensAt,
    String? closesAt,
  }) async {
    final effectiveCode = (code ?? electionCode ?? 'ELEC-${DateTime.now().millisecondsSinceEpoch}').toUpperCase();
    final newElection = AdminElection(
      id: 'elec-${DateTime.now().millisecondsSinceEpoch}',
      code: effectiveCode,
      name: name,
      status: 'scheduled',
      opensAt: opensAt,
      closesAt: closesAt,
    );
    _mockElections.add(newElection);
    return newElection;
  }

  Future<void> open(String id) async {
    final index = _mockElections.indexWhere((e) => e.id == id);
    if (index >= 0) {
      _mockElections[index] = _mockElections[index].copyWith(status: 'open');
    }
  }

  Future<void> close(String id) async {
    final index = _mockElections.indexWhere((e) => e.id == id);
    if (index >= 0) {
      _mockElections[index] = _mockElections[index].copyWith(status: 'closed');
    }
  }

  Future<void> updateStatus(String id, String status) async {
    final index = _mockElections.indexWhere((e) => e.id == id);
    if (index >= 0) {
      _mockElections[index] = _mockElections[index].copyWith(status: status);
    }
  }

  Future<void> update({
    required String id,
    String? code,
    String? name,
    String? status,
    String? opensAt,
    String? closesAt,
  }) async {
    final index = _mockElections.indexWhere((e) => e.id == id);
    if (index >= 0) {
      _mockElections[index] = _mockElections[index].copyWith(
        code: code,
        name: name,
        status: status,
        opensAt: opensAt,
        closesAt: closesAt,
      );
    }
  }

  Future<void> delete(String id) async {
    _mockElections.removeWhere((e) => e.id == id);
  }
}
