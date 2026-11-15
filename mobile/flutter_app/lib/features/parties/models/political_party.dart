// lib/features/parties/models/political_party.dart

/// Official Political Party model representing registered political parties in Nigeria.
/// Uses stable immutable identifiers across election cycles and historical results.
class PoliticalParty {
  const PoliticalParty({
    required this.id,
    required this.code,
    required this.name,
    this.registrationCode,
    this.isActive = true,
    this.displayOrder = 0,
  });

  /// Stable, immutable party identifier (e.g. 'party-apc', 'party-pdp' or UUID).
  final String id;

  /// Official party acronym / code (e.g. 'APC', 'PDP', 'LP', 'NNPP').
  final String code;

  /// Full official party name (e.g. 'All Progressives Congress').
  final String name;

  /// Official registration code (e.g. 'INEC/PP/008').
  final String? registrationCode;

  /// Active status. Deactivated parties are excluded from new result collection.
  final bool isActive;

  /// Canonical sort / ballot display order.
  final int displayOrder;

  factory PoliticalParty.fromJson(Map<String, dynamic> json) {
    return PoliticalParty(
      id: (json['id'] as String?) ?? (json['code'] as String? ?? '').toLowerCase(),
      code: (json['code'] as String? ?? '').trim().toUpperCase(),
      name: (json['name'] as String? ?? '').trim(),
      registrationCode: json['registration_code'] as String? ?? json['registrationCode'] as String?,
      isActive: json['is_active'] == 1 || json['is_active'] == true || json['isActive'] == true || json['is_active'] == null,
      displayOrder: json['display_order'] as int? ?? json['displayOrder'] as int? ?? 0,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'code': code,
      'name': name,
      'registration_code': registrationCode,
      'is_active': isActive ? 1 : 0,
      'display_order': displayOrder,
    };
  }

  PoliticalParty copyWith({
    String? id,
    String? code,
    String? name,
    String? registrationCode,
    bool? isActive,
    int? displayOrder,
  }) {
    return PoliticalParty(
      id: id ?? this.id,
      code: code ?? this.code,
      name: name ?? this.name,
      registrationCode: registrationCode ?? this.registrationCode,
      isActive: isActive ?? this.isActive,
      displayOrder: displayOrder ?? this.displayOrder,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PoliticalParty &&
          runtimeType == other.runtimeType &&
          id == other.id;

  @override
  int get hashCode => id.hashCode;

  @override
  String toString() => '$code ($name)';
}
