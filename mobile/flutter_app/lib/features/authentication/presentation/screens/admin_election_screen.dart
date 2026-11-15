import 'package:flutter/material.dart';

import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../../../core/services/api_client.dart';
import '../../services/admin_election_service.dart';

class AdminElectionScreen extends StatefulWidget {
  const AdminElectionScreen({super.key, this.service});
  final AdminElectionService? service;

  @override
  State<AdminElectionScreen> createState() => _AdminElectionScreenState();
}

class _AdminElectionScreenState extends State<AdminElectionScreen> {
  late final AdminElectionService _service = widget.service ?? AdminElectionService();
  final _formKey = GlobalKey<FormState>();
  final _code = TextEditingController();
  final _name = TextEditingController();
  List<AdminElection> _elections = [];
  bool _loading = true;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _code.dispose();
    _name.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final rows = await _service.list();
      if (mounted) setState(() { _elections = rows; _loading = false; });
    } catch (error) {
      if (mounted) {
        setState(() {
          _error = error is ApiException ? error.message : 'Could not load election settings.';
          _loading = false;
        });
      }
    }
  }

  Future<void> _create() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() { _saving = true; _error = null; });
    try {
      await _service.create(
        code: _code.text.trim().toUpperCase(),
        name: _name.text.trim(),
      );
      _code.clear();
      _name.clear();
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Election created and opened successfully.')),
        );
      }
    } catch (error) {
      if (mounted) {
        setState(() => _error = error is ApiException ? error.message : 'Could not open election.');
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _open(AdminElection election) async {
    try {
      await _service.open(election.id);
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Election "${election.name}" is now open.')),
        );
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(error is ApiException ? error.message : 'Could not open election.')),
        );
      }
    }
  }

  Future<void> _close(AdminElection election) async {
    try {
      await _service.close(election.id);
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Election "${election.name}" has been closed.')),
        );
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(error is ApiException ? error.message : 'Could not close election.')),
        );
      }
    }
  }

  Future<void> _showEditDialog(AdminElection election) async {
    final nameCtrl = TextEditingController(text: election.name);
    final codeCtrl = TextEditingController(text: election.code);
    final formKey = GlobalKey<FormState>();
    String? dialogError;
    bool savingEdit = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Edit Election'),
          content: Form(
            key: formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                TextFormField(
                  controller: codeCtrl,
                  textCapitalization: TextCapitalization.characters,
                  decoration: const InputDecoration(
                    labelText: 'Election Code',
                    hintText: 'e.g. NG-GOV-2027',
                  ),
                  validator: (v) => v == null || v.trim().length < 2
                      ? 'Enter a valid code (min 2 chars).'
                      : null,
                ),
                const SizedBox(height: AppSpacing.md),
                TextFormField(
                  controller: nameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Election Name',
                    hintText: 'e.g. Governorship Election',
                  ),
                  validator: (v) => v == null || v.trim().isEmpty
                      ? 'Enter an election name.'
                      : null,
                ),
                if (dialogError != null) ...[
                  const SizedBox(height: AppSpacing.md),
                  Text(dialogError!, style: AppTextStyles.bodySmall(color: AppColors.error)),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: savingEdit ? null : () => Navigator.of(ctx).pop(),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: savingEdit
                  ? null
                  : () async {
                      if (!formKey.currentState!.validate()) return;
                      setDialogState(() {
                        savingEdit = true;
                        dialogError = null;
                      });
                      try {
                        await _service.update(
                          id: election.id,
                          code: codeCtrl.text.trim().toUpperCase(),
                          name: nameCtrl.text.trim(),
                        );
                        if (ctx.mounted) Navigator.of(ctx).pop();
                        await _load();
                      } catch (e) {
                        setDialogState(() {
                          dialogError = e is ApiException ? e.message : 'Failed to update election.';
                          savingEdit = false;
                        });
                      }
                    },
              child: Text(savingEdit ? 'Saving…' : 'Save'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _confirmDelete(AdminElection election) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Election'),
        content: Text(
          'Are you sure you want to delete "${election.name}" (${election.code})?\n\n'
          'Elections with recorded submissions or summaries cannot be deleted and must be closed instead.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.error),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );

    if (confirmed != true) return;

    try {
      await _service.delete(election.id);
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Election "${election.name}" deleted.')),
        );
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: AppColors.error,
            content: Text(
              error is ApiException
                  ? error.message
                  : 'Could not delete election. Check if submissions exist.',
            ),
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: AppColors.background,
    appBar: AppBar(title: Text('Election Management', style: AppTextStyles.sectionTitle())),
    body: _loading
        ? const Center(child: CircularProgressIndicator())
        : RefreshIndicator(
            onRefresh: _load,
            child: ListView(
              padding: const EdgeInsets.all(AppSpacing.lg),
              children: [
                Text('Manage Elections', style: AppTextStyles.screenTitle()),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Create, edit, close, and manage concurrent elections. Multiple elections can be open and accepting submissions at the same time.',
                  style: AppTextStyles.body(color: AppColors.textSecondary),
                ),
                const SizedBox(height: AppSpacing.lg),
                Card(
                  color: AppColors.surface,
                  elevation: 0,
                  child: Padding(
                    padding: const EdgeInsets.all(AppSpacing.lg),
                    child: Form(
                      key: _formKey,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Create & Open Election', style: AppTextStyles.sectionTitle()),
                          const SizedBox(height: AppSpacing.md),
                          TextFormField(
                            controller: _code,
                            textCapitalization: TextCapitalization.characters,
                            decoration: const InputDecoration(
                              labelText: 'Election Code',
                              hintText: 'e.g. NG-GOV-2027',
                            ),
                            validator: (value) => value == null || value.trim().length < 2
                                ? 'Enter a code of at least 2 characters.'
                                : null,
                          ),
                          const SizedBox(height: AppSpacing.md),
                          TextFormField(
                            controller: _name,
                            decoration: const InputDecoration(
                              labelText: 'Election Name',
                              hintText: 'e.g. State Governorship Election',
                            ),
                            validator: (value) => value == null || value.trim().isEmpty
                                ? 'Enter an election name.'
                                : null,
                          ),
                          if (_error != null) ...[
                            const SizedBox(height: AppSpacing.md),
                            Text(_error!, style: AppTextStyles.bodySmall(color: AppColors.error)),
                          ],
                          const SizedBox(height: AppSpacing.md),
                          SizedBox(
                            width: double.infinity,
                            child: FilledButton.icon(
                              onPressed: _saving ? null : _create,
                              icon: const Icon(Icons.how_to_vote_outlined),
                              label: Text(_saving ? 'Creating…' : 'Create & Open Election'),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.lg),
                Text('All Elections', style: AppTextStyles.sectionTitle()),
                if (_elections.isEmpty)
                  const Padding(
                    padding: EdgeInsets.only(top: AppSpacing.md),
                    child: Text('No elections have been created yet.'),
                  ),
                ..._elections.map((election) {
                  final isOpen = election.status == 'open';
                  return Card(
                    color: AppColors.surface,
                    elevation: 0,
                    margin: const EdgeInsets.symmetric(vertical: AppSpacing.xs),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppSpacing.md,
                        vertical: AppSpacing.sm,
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  election.name,
                                  style: AppTextStyles.body().copyWith(fontWeight: FontWeight.w600),
                                ),
                                const SizedBox(height: 2),
                                Row(
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                      decoration: BoxDecoration(
                                        color: isOpen
                                            ? AppColors.success.withValues(alpha: 0.15)
                                            : AppColors.textSecondary.withValues(alpha: 0.15),
                                        borderRadius: BorderRadius.circular(4),
                                      ),
                                      child: Text(
                                        election.status.toUpperCase(),
                                        style: TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.bold,
                                          color: isOpen ? AppColors.success : AppColors.textSecondary,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    Text(
                                      election.code,
                                      style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                          IconButton(
                            icon: const Icon(Icons.edit_outlined, size: 20),
                            tooltip: 'Edit',
                            onPressed: () => _showEditDialog(election),
                          ),
                          IconButton(
                            icon: const Icon(Icons.delete_outline, size: 20, color: AppColors.error),
                            tooltip: 'Delete',
                            onPressed: () => _confirmDelete(election),
                          ),
                          const SizedBox(width: 4),
                          isOpen
                              ? OutlinedButton(
                                  onPressed: () => _close(election),
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: AppColors.error,
                                    padding: const EdgeInsets.symmetric(horizontal: 12),
                                    visualDensity: VisualDensity.compact,
                                  ),
                                  child: const Text('Close'),
                                )
                              : FilledButton.tonal(
                                  onPressed: () => _open(election),
                                  style: FilledButton.styleFrom(
                                    padding: const EdgeInsets.symmetric(horizontal: 12),
                                    visualDensity: VisualDensity.compact,
                                  ),
                                  child: const Text('Reopen'),
                                ),
                        ],
                      ),
                    ),
                  );
                }),
              ],
            ),
          ),
  );
}
