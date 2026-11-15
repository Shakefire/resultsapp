// lib/features/parties/presentation/screens/admin_parties_screen.dart
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_border_radius.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../../../core/services/api_client.dart';
import '../../models/political_party.dart';
import '../../services/admin_party_service.dart';

/// Screen allowing Super Administrators to register, update, and activate/deactivate
/// official political parties. All changes reflect dynamically in Form EC8A.
class AdminPartiesScreen extends StatefulWidget {
  const AdminPartiesScreen({super.key, this.service});

  final AdminPartyService? service;

  @override
  State<AdminPartiesScreen> createState() => _AdminPartiesScreenState();
}

class _AdminPartiesScreenState extends State<AdminPartiesScreen> {
  late final AdminPartyService _service = widget.service ?? AdminPartyService();

  List<PoliticalParty> _parties = [];
  bool _isLoading = true;
  String? _errorMessage;
  String _filter = 'all'; // 'all', 'active', 'inactive'
  String _searchQuery = '';

  @override
  void initState() {
    super.initState();
    _loadParties();
  }

  Future<void> _loadParties() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final parties = await _service.listParties(includeInactive: true);
      if (!mounted) return;
      setState(() {
        _parties = parties;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _errorMessage = e is ApiException ? e.message : 'Unable to load political parties.';
      });
    }
  }

  List<PoliticalParty> get _filteredParties {
    return _parties.where((p) {
      if (_filter == 'active' && !p.isActive) return false;
      if (_filter == 'inactive' && p.isActive) return false;
      if (_searchQuery.isNotEmpty) {
        final q = _searchQuery.toLowerCase();
        final matchCode = p.code.toLowerCase().contains(q);
        final matchName = p.name.toLowerCase().contains(q);
        return matchCode || matchName;
      }
      return true;
    }).toList();
  }

  Future<void> _showAddPartyDialog() async {
    final formKey = GlobalKey<FormState>();
    final codeCtrl = TextEditingController();
    final nameCtrl = TextEditingController();
    final regCodeCtrl = TextEditingController();
    bool isActive = true;
    bool isSaving = false;

    await showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          return AlertDialog(
            shape: RoundedRectangleBorder(borderRadius: AppBorderRadius.card),
            title: Text('Register Political Party', style: AppTextStyles.sectionTitle()),
            content: SizedBox(
              width: 440,
              child: Form(
                key: formKey,
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Newly registered parties will automatically appear on EC8A result collection sheets.',
                        style: AppTextStyles.caption(color: AppColors.textSecondary),
                      ),
                      const SizedBox(height: AppSpacing.md),
                      TextFormField(
                        controller: codeCtrl,
                        textCapitalization: TextCapitalization.characters,
                        decoration: const InputDecoration(
                          labelText: 'Party Acronym / Code *',
                          hintText: 'e.g. SDP',
                        ),
                        validator: (v) => (v == null || v.trim().isEmpty) ? 'Acronym is required' : null,
                      ),
                      const SizedBox(height: AppSpacing.md),
                      TextFormField(
                        controller: nameCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Full Official Party Name *',
                          hintText: 'e.g. Social Democratic Party',
                        ),
                        validator: (v) => (v == null || v.trim().isEmpty) ? 'Full name is required' : null,
                      ),
                      const SizedBox(height: AppSpacing.md),
                      TextFormField(
                        controller: regCodeCtrl,
                        decoration: const InputDecoration(
                          labelText: 'Registration Code (Optional)',
                          hintText: 'e.g. INEC/PP/016',
                        ),
                      ),
                      const SizedBox(height: AppSpacing.md),
                      SwitchListTile(
                        contentPadding: EdgeInsets.zero,
                        title: const Text('Active for result collection', style: TextStyle(fontSize: 14)),
                        subtitle: const Text('Active parties appear on new EC8A forms', style: TextStyle(fontSize: 12)),
                        value: isActive,
                        onChanged: (val) => setDialogState(() => isActive = val),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            actions: [
              TextButton(
                onPressed: isSaving ? null : () => Navigator.of(ctx).pop(),
                child: const Text('CANCEL'),
              ),
              FilledButton(
                onPressed: isSaving
                    ? null
                    : () async {
                        if (!formKey.currentState!.validate()) return;
                        setDialogState(() => isSaving = true);
                        try {
                          await _service.createParty(
                            code: codeCtrl.text.trim().toUpperCase(),
                            name: nameCtrl.text.trim(),
                            registrationCode: regCodeCtrl.text.trim(),
                            isActive: isActive,
                            displayOrder: _parties.length + 1,
                          );
                          if (mounted) {
                            Navigator.of(ctx).pop();
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text('Party ${codeCtrl.text.trim().toUpperCase()} registered successfully.')),
                            );
                            _loadParties();
                          }
                        } catch (e) {
                          setDialogState(() => isSaving = false);
                          if (mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text(e is ApiException ? e.message : 'Error registering party.')),
                            );
                          }
                        }
                      },
                child: isSaving
                    ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                    : const Text('SAVE PARTY'),
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _showEditPartyDialog(PoliticalParty party) async {
    final formKey = GlobalKey<FormState>();
    final codeCtrl = TextEditingController(text: party.code);
    final nameCtrl = TextEditingController(text: party.name);
    final regCodeCtrl = TextEditingController(text: party.registrationCode ?? '');
    bool isActive = party.isActive;
    bool isSaving = false;

    await showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) {
          return AlertDialog(
            shape: RoundedRectangleBorder(borderRadius: AppBorderRadius.card),
            title: Text('Edit Party: ${party.code}', style: AppTextStyles.sectionTitle()),
            content: SizedBox(
              width: 440,
              child: Form(
                key: formKey,
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      TextFormField(
                        controller: codeCtrl,
                        textCapitalization: TextCapitalization.characters,
                        decoration: const InputDecoration(labelText: 'Party Acronym *'),
                        validator: (v) => (v == null || v.trim().isEmpty) ? 'Acronym is required' : null,
                      ),
                      const SizedBox(height: AppSpacing.md),
                      TextFormField(
                        controller: nameCtrl,
                        decoration: const InputDecoration(labelText: 'Full Official Party Name *'),
                        validator: (v) => (v == null || v.trim().isEmpty) ? 'Full name is required' : null,
                      ),
                      const SizedBox(height: AppSpacing.md),
                      TextFormField(
                        controller: regCodeCtrl,
                        decoration: const InputDecoration(labelText: 'Registration Code'),
                      ),
                      const SizedBox(height: AppSpacing.md),
                      SwitchListTile(
                        contentPadding: EdgeInsets.zero,
                        title: const Text('Active for result collection', style: TextStyle(fontSize: 14)),
                        subtitle: const Text('Deactivating preserves historical submissions', style: TextStyle(fontSize: 12)),
                        value: isActive,
                        onChanged: (val) => setDialogState(() => isActive = val),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            actions: [
              TextButton(
                onPressed: isSaving ? null : () => Navigator.of(ctx).pop(),
                child: const Text('CANCEL'),
              ),
              FilledButton(
                onPressed: isSaving
                    ? null
                    : () async {
                        if (!formKey.currentState!.validate()) return;
                        setDialogState(() => isSaving = true);
                        try {
                          await _service.updateParty(
                            party.id,
                            code: codeCtrl.text.trim().toUpperCase(),
                            name: nameCtrl.text.trim(),
                            registrationCode: regCodeCtrl.text.trim(),
                            isActive: isActive,
                          );
                          if (mounted) {
                            Navigator.of(ctx).pop();
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text('Party ${codeCtrl.text.trim().toUpperCase()} updated successfully.')),
                            );
                            _loadParties();
                          }
                        } catch (e) {
                          setDialogState(() => isSaving = false);
                          if (mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text(e is ApiException ? e.message : 'Error updating party.')),
                            );
                          }
                        }
                      },
                child: isSaving
                    ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                    : const Text('UPDATE'),
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _togglePartyStatus(PoliticalParty party, bool newStatus) async {
    try {
      await _service.togglePartyActive(party.id, newStatus);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(newStatus
                ? '${party.code} is now active for new elections.'
                : '${party.code} deactivated. Historical submissions preserved.'),
          ),
        );
        _loadParties();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e is ApiException ? e.message : 'Unable to change status.')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _filteredParties;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text('Political Party Registry', style: AppTextStyles.sectionTitle()),
        actions: [
          IconButton(
            icon: const Icon(Icons.add_rounded),
            tooltip: 'Add Political Party',
            onPressed: _showAddPartyDialog,
          ),
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            tooltip: 'Refresh',
            onPressed: _loadParties,
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            // Search & Filter header
            Container(
              padding: const EdgeInsets.fromLTRB(AppSpacing.md, AppSpacing.sm, AppSpacing.md, AppSpacing.sm),
              color: AppColors.surface,
              child: Column(
                children: [
                  TextField(
                    decoration: InputDecoration(
                      hintText: 'Search by acronym or full name...',
                      prefixIcon: const Icon(Icons.search, size: 20),
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: const BorderSide(color: AppColors.border),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: const BorderSide(color: AppColors.border),
                      ),
                    ),
                    onChanged: (val) => setState(() => _searchQuery = val.trim()),
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  Row(
                    children: [
                      _buildFilterChip('All Parties (${_parties.length})', 'all'),
                      const SizedBox(width: 8),
                      _buildFilterChip('Active (${_parties.where((p) => p.isActive).length})', 'active'),
                      const SizedBox(width: 8),
                      _buildFilterChip('Inactive (${_parties.where((p) => !p.isActive).length})', 'inactive'),
                    ],
                  ),
                ],
              ),
            ),
            const Divider(height: 1),

            // Content
            Expanded(
              child: _isLoading
                  ? const Center(child: CircularProgressIndicator(color: AppColors.primary))
                  : _errorMessage != null
                      ? Center(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(_errorMessage!),
                              const SizedBox(height: 12),
                              ElevatedButton(onPressed: _loadParties, child: const Text('RETRY')),
                            ],
                          ),
                        )
                      : filtered.isEmpty
                          ? Center(
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(Icons.flag_outlined, size: 48, color: AppColors.textDisabled),
                                  const SizedBox(height: 12),
                                  Text('No political parties match filter.', style: AppTextStyles.subtitle()),
                                ],
                              ),
                            )
                          : ListView.separated(
                              padding: const EdgeInsets.all(AppSpacing.md),
                              itemCount: filtered.length,
                              separatorBuilder: (_, __) => const SizedBox(height: 8),
                              itemBuilder: (context, index) {
                                final party = filtered[index];
                                return _buildPartyCard(party);
                              },
                            ),
            ),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _showAddPartyDialog,
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add_rounded),
        label: const Text('ADD PARTY'),
      ),
    );
  }

  Widget _buildFilterChip(String label, String value) {
    final selected = _filter == value;
    return FilterChip(
      label: Text(label, style: TextStyle(fontSize: 12, color: selected ? AppColors.primary : AppColors.textSecondary)),
      selected: selected,
      onSelected: (_) => setState(() => _filter = value),
      backgroundColor: AppColors.background,
      selectedColor: AppColors.primary.withValues(alpha: 0.12),
      checkmarkColor: AppColors.primary,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
      side: BorderSide(color: selected ? AppColors.primary : AppColors.border),
    );
  }

  Widget _buildPartyCard(PoliticalParty party) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: party.isActive ? AppColors.border : AppColors.border.withValues(alpha: 0.5)),
      ),
      child: Row(
        children: [
          // Acronym Badge
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              color: party.isActive ? AppColors.primary.withValues(alpha: 0.1) : Colors.grey.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(6),
              border: Border.all(color: party.isActive ? AppColors.primary.withValues(alpha: 0.3) : Colors.grey.shade400),
            ),
            child: Text(
              party.code,
              style: TextStyle(
                fontWeight: FontWeight.bold,
                fontSize: 14,
                color: party.isActive ? AppColors.primary : Colors.grey.shade700,
              ),
            ),
          ),
          const SizedBox(width: AppSpacing.md),
          // Name & Details
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  party.name,
                  style: TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                    color: party.isActive ? AppColors.textPrimary : AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  party.registrationCode != null && party.registrationCode!.isNotEmpty
                      ? '${party.registrationCode} · ID: ${party.id}'
                      : 'ID: ${party.id}',
                  style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
                ),
              ],
            ),
          ),
          // Active toggle switch
          Switch(
            value: party.isActive,
            activeColor: AppColors.primary,
            onChanged: (val) => _togglePartyStatus(party, val),
          ),
          // Edit button
          IconButton(
            icon: const Icon(Icons.edit_outlined, size: 18),
            tooltip: 'Edit party',
            onPressed: () => _showEditPartyDialog(party),
          ),
        ],
      ),
    );
  }
}
