import 'dart:async';
import 'dart:convert';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../../../core/constants/route_names.dart';
import '../../../../core/config/backend_config.dart';
import '../../../../core/services/api_client.dart';
import '../../controllers/auth_controller.dart';
import '../../models/user_model.dart';
import '../../models/user_role.dart';
import '../../services/admin_review_service.dart';

class AdminReviewDashboardScreen extends StatefulWidget {
  const AdminReviewDashboardScreen({
    super.key,
    required this.user,
    this.service,
    this.authController,
  });
  final UserModel user;
  final AdminReviewService? service;
  final AuthController? authController;

  @override
  State<AdminReviewDashboardScreen> createState() => _AdminReviewDashboardScreenState();
}

class _AdminReviewDashboardScreenState extends State<AdminReviewDashboardScreen> {
  late final AdminReviewService _service = widget.service ?? AdminReviewService();
  List<ReviewSubmission> _items = [];
  List<ReportElection> _reportElections = [];
  List<SummaryReadiness> _summaries = [];
  ReviewDashboardOverview? _overview;
  String? _selectedElectionId;
  String? _summaryError;
  String? _overviewError;
  bool _loading = true;
  bool _overviewLoading = true;
  bool _overviewRequestInFlight = false;
  String? _error;
  String? _reportElectionId;
  bool _exporting = false;
  Timer? _overviewTimer;

  String get _title => switch (widget.user.role) {
        UserRole.superAdmin => 'National collation monitor',
        UserRole.wardAdmin => 'Ward collation monitor',
        UserRole.lgaAdmin => 'LGA collation monitor',
        UserRole.stateAdmin => 'State collation monitor',
        _ => 'Collation monitor',
      };

  String get _queueDescription => switch (widget.user.role) {
        UserRole.superAdmin => 'Live stream of directly submitted polling unit results nationwide.',
        UserRole.wardAdmin => 'Real-time record of directly submitted polling unit results for this ward.',
        UserRole.lgaAdmin => 'Real-time record of directly submitted polling unit results across this LGA.',
        UserRole.stateAdmin => 'Real-time record of directly submitted polling unit results across the state.',
        _ => 'Live stream of directly submitted polling unit results.',
      };

  @override
  void initState() {
    super.initState();
    _load();
    _loadDashboardOverview();
    _overviewTimer = Timer.periodic(const Duration(seconds: 60), (_) {
      _loadDashboardOverview();
    });
    if (widget.user.role == UserRole.stateAdmin) _loadReportElections();
    if (widget.user.role == UserRole.stateAdmin || widget.user.role == UserRole.lgaAdmin) _loadSummaries();
  }

  @override
  void dispose() {
    _overviewTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadDashboardOverview([String? electionId]) async {
    final targetId = electionId ?? _selectedElectionId;
    if (_overviewRequestInFlight) return;
    _overviewRequestInFlight = true;
    if (_overview == null && mounted) setState(() { _overviewLoading = true; _overviewError = null; });
    try {
      final overview = await _service.getDashboardOverview(electionId: targetId);
      if (mounted) {
        setState(() {
          _overview = overview;
          _selectedElectionId = targetId ?? overview.electionId;
          _overviewError = null;
          _overviewLoading = false;
        });
      }
    } catch (error) {
      if (mounted) setState(() {
        _overviewError = error is ApiException ? error.message : 'Unable to load live result totals.';
        _overviewLoading = false;
      });
    } finally {
      _overviewRequestInFlight = false;
    }
  }

  Future<void> _loadSummaries() async {
    try { final data = await _service.getSummaryReadiness(electionId: _selectedElectionId); if (mounted) setState(() { _summaries = data; _summaryError = null; }); }
    catch (error) { if (mounted) setState(() => _summaryError = error is ApiException ? error.message : 'Unable to load summary completeness.'); }
  }

  Future<void> _loadReportElections() async {
    try {
      final elections = await _service.getReportableElections();
      if (mounted) setState(() { _reportElections = elections; _reportElectionId ??= elections.firstOrNull?.id; });
    } catch (_) {
      // The review queue remains usable when there are no reportable elections.
    }
  }

  Future<void> _load([String? electionId]) async {
    final targetId = electionId ?? _selectedElectionId;
    setState(() { _loading = true; _error = null; });
    try {
      final items = await _service.getQueue(electionId: targetId);
      if (mounted) setState(() { _items = items; _loading = false; });
    } catch (error) {
      if (mounted) setState(() { _error = error is ApiException ? error.message : 'Unable to load this review queue.'; _loading = false; });
    }
  }

  void _onElectionChanged(String? newElectionId) {
    if (newElectionId == null || newElectionId == _selectedElectionId) return;
    setState(() {
      _selectedElectionId = newElectionId;
    });
    _load(newElectionId);
    _loadDashboardOverview(newElectionId);
    if (widget.user.role == UserRole.lgaAdmin || widget.user.role == UserRole.stateAdmin) _loadSummaries();
  }

  Future<void> _refreshAll() async {
    await _load(_selectedElectionId);
    await _loadDashboardOverview(_selectedElectionId);
    if (widget.user.role == UserRole.lgaAdmin || widget.user.role == UserRole.stateAdmin) await _loadSummaries();
    if (widget.user.role == UserRole.stateAdmin) await _loadReportElections();
  }

  Future<void> _export() async {
    final electionId = _reportElectionId;
    if (electionId == null) return;
    setState(() => _exporting = true);
    try {
      final report = await _service.exportStateReport(electionId);
      if (!mounted) return;
      await showDialog<void>(context: context, builder: (context) => AlertDialog(
        title: const Text('Official CSV report generated'),
        content: SelectableText('${report.filename}\n${report.rowCount} approved rows\nGenerated ${report.generatedAt}\n\n${report.csv}', maxLines: 14),
        actions: [
          TextButton(onPressed: () async {
            await Clipboard.setData(ClipboardData(text: report.csv));
            if (context.mounted) Navigator.pop(context);
            if (mounted) ScaffoldMessenger.of(this.context).showSnackBar(const SnackBar(content: Text('CSV copied to clipboard.')));
          }, child: const Text('Copy CSV')),
          FilledButton(onPressed: () async {
            try {
              final path = await FilePicker.platform.saveFile(fileName: report.filename,
                type: FileType.custom, allowedExtensions: const ['csv'],
                bytes: Uint8List.fromList(utf8.encode(report.csv)));
              if (context.mounted) Navigator.pop(context);
              if (mounted) {
                ScaffoldMessenger.of(this.context).showSnackBar(
                  SnackBar(content: Text(path != null ? 'Report saved: $path' : 'Report saved.')),
                );
              }
            } catch (error) {
              if (mounted) {
                ScaffoldMessenger.of(this.context).showSnackBar(
                  SnackBar(content: Text('Could not save report: $error')),
                );
              }
            }
          }, child: const Text('Save CSV')),
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Close')),
        ],
      ));
    } catch (error) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error is ApiException ? error.message : 'Could not export report.')));
    } finally { if (mounted) setState(() => _exporting = false); }
  }

  Future<void> _logout() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Sign out'),
        content: const Text('Are you sure you want to sign out?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Sign out'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    if (widget.authController != null) {
      await widget.authController!.logout();
    } else {
      await BackendConfig.authService.logout();
    }
    if (!mounted) return;
    Navigator.of(context).pushNamedAndRemoveUntil(RouteNames.login, (route) => false);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: AppColors.background,
    appBar: AppBar(
      title: Text(_title, style: AppTextStyles.sectionTitle()),
      actions: [
        IconButton(onPressed: _loading ? null : _refreshAll, tooltip: 'Refresh', icon: const Icon(Icons.refresh)),
        IconButton(onPressed: _logout, tooltip: 'Sign out', icon: const Icon(Icons.logout_rounded)),
      ],
    ),
    body: RefreshIndicator(onRefresh: _refreshAll, child: _loading
      ? const Center(child: CircularProgressIndicator())
      : ListView(padding: const EdgeInsets.all(AppSpacing.lg), children: [
          Text(_title, style: AppTextStyles.screenTitle()),
          const SizedBox(height: AppSpacing.xs),
          Text(_queueDescription, style: AppTextStyles.body(color: AppColors.textSecondary)),
          // ── Delegated provisioning shortcut ──────────────────────────────
          if (widget.user.canProvisionUsers) ...[ 
            const SizedBox(height: AppSpacing.lg),
            Card(
              color: AppColors.surface,
              elevation: 0,
              child: ListTile(
                leading: const Icon(Icons.person_add_alt_1_outlined),
                title: const Text('Create account'),
                subtitle: const Text('Provision accounts within your assigned area.'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => Navigator.pushNamed(context, RouteNames.adminProvisionUser),
              ),
            ),
            Card(
              color: AppColors.surface,
              elevation: 0,
              child: ListTile(
                leading: const Icon(Icons.manage_accounts_outlined),
                title: const Text('Manage accounts'),
                subtitle: const Text('Reset passwords, activate or deactivate accounts.'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => Navigator.pushNamed(context, RouteNames.adminManagement),
              ),
            ),
          ],
          const SizedBox(height: AppSpacing.lg),
          _dashboardOverviewPanel(),
          if (widget.user.role == UserRole.lgaAdmin || widget.user.role == UserRole.stateAdmin) ...[
            const SizedBox(height: AppSpacing.lg),
            _summaryPanel(),
          ],
          if (widget.user.role == UserRole.stateAdmin) ...[
            const SizedBox(height: AppSpacing.lg),
            _exportPanel(),
          ],
          if (_error != null) ...[
            const SizedBox(height: AppSpacing.lg),
            _messageCard(_error!, isError: true),
          ] else if (_items.isEmpty) ...[
            const SizedBox(height: AppSpacing.xl),
            _messageCard('No results are waiting in your queue.'),
          ] else ...[
            const SizedBox(height: AppSpacing.lg),
            ..._queueWidgets(),
          ],
        ])),
  );

  List<Widget> _queueWidgets() {
    if (widget.user.role == UserRole.wardAdmin) return _items.map(_submissionCard).toList();
    final grouped = <String, List<ReviewSubmission>>{};
    for (final item in _items) {
      final key = widget.user.role == UserRole.lgaAdmin ? item.wardCode : item.lgaCode;
      grouped.putIfAbsent(key, () => []).add(item);
    }
    return grouped.entries.expand((entry) => <Widget>[
      Padding(padding: const EdgeInsets.only(top: AppSpacing.md, bottom: AppSpacing.xs), child: Row(children: [
        Expanded(child: Text('${widget.user.role == UserRole.lgaAdmin ? 'Ward' : 'LGA'} ${entry.key}', style: AppTextStyles.sectionTitle())),
        Text('${entry.value.length} results', style: AppTextStyles.caption()),
      ])),
      ...entry.value.map(_submissionCard),
    ]).toList();
  }

  Widget _exportPanel() {
    final elections = _reportElections;
    return Card(color: AppColors.surface, elevation: 0, child: Padding(padding: const EdgeInsets.all(AppSpacing.md), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('Official report export', style: AppTextStyles.sectionTitle()),
      const SizedBox(height: AppSpacing.sm),
      if (elections.isEmpty) Text('Submitted polling unit results are required before an official report can be generated.', style: AppTextStyles.bodySmall()),
      if (elections.isNotEmpty) DropdownButtonFormField<String>(value: elections.any((election) => election.id == _reportElectionId) ? _reportElectionId : elections.first.id, decoration: const InputDecoration(labelText: 'Election'), items: elections.map((election) => DropdownMenuItem(value: election.id, child: Text(election.label))).toList(), onChanged: (value) => setState(() => _reportElectionId = value)),
      const SizedBox(height: AppSpacing.sm),
      SizedBox(width: double.infinity, child: FilledButton.icon(onPressed: elections.isEmpty || _exporting ? null : _export, icon: _exporting ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.download_outlined), label: Text(_exporting ? 'Generating…' : 'Generate CSV'))),
    ])));
  }

  Widget _dashboardOverviewPanel() {
    if (_overviewLoading && _overview == null) {
      return const Card(
        child: Padding(
          padding: EdgeInsets.all(AppSpacing.lg),
          child: Center(child: CircularProgressIndicator()),
        ),
      );
    }
    final overview = _overview;
    if (overview == null) {
      return _messageCard(_overviewError ?? 'Election overview is unavailable.', isError: true);
    }
    if (overview.ongoingElectionCount == 0 || overview.electionName == null) {
      return Card(
        color: AppColors.surface,
        elevation: 0,
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.lg),
          child: Row(
            children: [
              const Icon(Icons.event_busy_outlined, color: AppColors.textSecondary),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('No ongoing election', style: AppTextStyles.sectionTitle()),
                  Text('This dashboard will show scoped results when an election is open and within its scheduled window.', style: AppTextStyles.bodySmall(color: AppColors.textSecondary)),
                ]),
              ),
              IconButton(onPressed: _loadDashboardOverview, tooltip: 'Refresh overview', icon: const Icon(Icons.refresh)),
            ],
          ),
        ),
      );
    }

    final expectedLabel = widget.user.role == UserRole.stateAdmin ? 'Active LGAs' : 'Active polling units';
    final approvedLabel = 'Submitted & collated';
    final awaitingLabel = 'Pending submissions';
    final missingLabel = widget.user.role == UserRole.stateAdmin ? 'Pending LGAs' : 'Unreported units';
    final parties = overview.partyVotes.entries.toList()
      ..sort((a, b) => _voteCount(b.value).compareTo(_voteCount(a.value)));
    final totalPartyVotes = parties.fold<int>(0, (sum, item) => sum + _voteCount(item.value));

    return Card(
      color: AppColors.surface,
      elevation: 0,
      shape: RoundedRectangleBorder(
        side: const BorderSide(color: AppColors.border),
        borderRadius: BorderRadius.circular(AppSpacing.md),
      ),
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(overview.electionName!, style: AppTextStyles.sectionTitle()),
              Text(overview.electionCode ?? '', style: AppTextStyles.caption()),
            ])),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: AppSpacing.xs),
              decoration: BoxDecoration(color: AppColors.successLight, borderRadius: BorderRadius.circular(20)),
              child: Text('ONGOING · ${overview.ongoingElectionCount}', style: AppTextStyles.caption(color: AppColors.success)),
            ),
          ]),
          if (overview.activeElections.length > 1) ...[
            const SizedBox(height: AppSpacing.md),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm),
              decoration: BoxDecoration(
                color: AppColors.background,
                borderRadius: BorderRadius.circular(AppSpacing.sm),
                border: Border.all(color: AppColors.border),
              ),
              child: DropdownButtonHideUnderline(
                child: DropdownButton<String>(
                  isExpanded: true,
                  value: overview.activeElections.any((e) => e['id'] == _selectedElectionId || e['electionCode'] == _selectedElectionId)
                      ? _selectedElectionId
                      : overview.activeElections.first['id'] as String?,
                  items: overview.activeElections.map((e) {
                    final id = (e['id'] ?? e['electionCode']) as String;
                    final name = (e['name'] ?? id) as String;
                    final code = (e['electionCode'] ?? id) as String;
                    return DropdownMenuItem<String>(
                      value: id,
                      child: Text('Viewing: $name ($code)', style: AppTextStyles.bodySmall().copyWith(fontWeight: FontWeight.bold)),
                    );
                  }).toList(),
                  onChanged: _onElectionChanged,
                ),
              ),
            ),
          ],
          const SizedBox(height: AppSpacing.md),
          Wrap(spacing: AppSpacing.xl, runSpacing: AppSpacing.md, children: [
            _overviewMetric(expectedLabel, overview.expected),
            _overviewMetric(approvedLabel, overview.approved),
            _overviewMetric(awaitingLabel, overview.awaiting),
            _overviewMetric(missingLabel, overview.missing),
          ]),
          const Divider(height: AppSpacing.xl),
          Row(children: [
            Expanded(child: Text('Party result overview · ${parties.length} ${parties.length == 1 ? 'party' : 'parties'}', style: AppTextStyles.sectionTitle())),
            IconButton(onPressed: _overviewRequestInFlight ? null : _loadDashboardOverview, tooltip: 'Refresh live result totals', icon: const Icon(Icons.refresh)),
          ]),
          Text('${overview.partySource} · refreshed every 60 seconds', style: AppTextStyles.bodySmall(color: AppColors.textSecondary)),
          if (_overviewError != null) Padding(padding: const EdgeInsets.only(top: AppSpacing.xs), child: Text('Showing the last successful totals. ${_overviewError!}', style: AppTextStyles.caption(color: AppColors.warning))),
          if (parties.isEmpty)
            Padding(
              padding: const EdgeInsets.only(top: AppSpacing.md),
              child: Text('No approved party figures are available yet.', style: AppTextStyles.bodySmall(color: AppColors.textSecondary)),
            )
          else ...[
            const SizedBox(height: AppSpacing.sm),
            ...parties.map((entry) {
              final votes = _voteCount(entry.value);
              final share = totalPartyVotes == 0 ? 0.0 : votes / totalPartyVotes;
              final percent = (share * 100).toStringAsFixed(1);
              return Semantics(
                label: '${entry.key}: ${_formatCount(votes)} votes, $percent percent of party votes',
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: AppSpacing.xs),
                  child: Row(children: [
                    SizedBox(width: 64, child: Text(entry.key, style: AppTextStyles.body().copyWith(fontWeight: FontWeight.w600))),
                    Expanded(child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(4),
                        child: LinearProgressIndicator(value: share, minHeight: 8, backgroundColor: AppColors.border, color: AppColors.primary),
                      ),
                    )),
                    SizedBox(width: 110, child: Text('${_formatCount(votes)}  ·  $percent%', textAlign: TextAlign.right, style: AppTextStyles.bodySmall())),
                  ]),
                ),
              );
            }),
            const Divider(height: AppSpacing.lg),
            Align(alignment: Alignment.centerRight, child: Text('Total party votes  ${_formatCount(totalPartyVotes)}', style: AppTextStyles.body().copyWith(fontWeight: FontWeight.w600))),
          ],
          if (overview.approvalComplete)
            Padding(
              padding: const EdgeInsets.only(top: AppSpacing.md),
              child: Row(children: [
                const Icon(Icons.verified_outlined, size: 18, color: AppColors.success),
                const SizedBox(width: AppSpacing.xs),
                Expanded(child: Text(_approvalCompleteLabel, style: AppTextStyles.bodySmall(color: AppColors.success))),
              ]),
            ),
        ]),
      ),
    );
  }

  String get _approvalCompleteLabel => switch (widget.user.role) {
    UserRole.wardAdmin => 'All active polling units in this ward have submitted official results.',
    UserRole.lgaAdmin => 'All polling units across this LGA have submitted official results.',
    UserRole.stateAdmin => 'All reporting units across the state have completed direct submissions.',
    _ => 'All results collated.',
  };

  Widget _overviewMetric(String label, int value) => SizedBox(
    width: 140,
    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(_formatCount(value), style: AppTextStyles.sectionTitle()),
      Text(label, style: AppTextStyles.caption(color: AppColors.textSecondary)),
    ]),
  );

  int _voteCount(dynamic value) => value is num ? value.toInt() : int.tryParse('$value') ?? 0;

  String _formatCount(int value) {
    final digits = value.toString();
    final buffer = StringBuffer();
    for (var index = 0; index < digits.length; index++) {
      if (index > 0 && (digits.length - index) % 3 == 0) buffer.write(',');
      buffer.write(digits[index]);
    }
    return buffer.toString();
  }

  Widget _summaryPanel() => Card(
    color: AppColors.surface,
    elevation: 0,
    child: Padding(
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(widget.user.role == UserRole.lgaAdmin ? 'LGA collation progress' : 'State collation progress', style: AppTextStyles.sectionTitle()),
          const SizedBox(height: AppSpacing.xs),
          Text(
            widget.user.role == UserRole.lgaAdmin
              ? 'Results are collated directly upon submission by Polling Unit Staff. No manual intermediate approvals required.'
              : 'Continuous state collation aggregated directly from submitted polling unit results.',
            style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
          ),
          if (_summaryError != null) Padding(padding: const EdgeInsets.only(top: AppSpacing.sm), child: Text(_summaryError!, style: AppTextStyles.bodySmall(color: AppColors.error))),
          if (_summaries.isEmpty && _summaryError == null) Padding(padding: const EdgeInsets.only(top: AppSpacing.sm), child: Text('No elections are available.', style: AppTextStyles.bodySmall())),
          ..._summaries.map((summary) => Padding(
            padding: const EdgeInsets.only(top: AppSpacing.md),
            child: Container(
              padding: const EdgeInsets.all(AppSpacing.md),
              decoration: BoxDecoration(color: AppColors.background, borderRadius: BorderRadius.circular(AppSpacing.sm)),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(summary.electionName, style: AppTextStyles.body().copyWith(fontWeight: FontWeight.w600)),
                  Text(summary.electionCode, style: AppTextStyles.caption()),
                  const SizedBox(height: AppSpacing.xs),
                  Text(
                    'Directly collated: ${summary.expected - summary.missing}/${summary.expected} units · Missing: ${summary.missing}',
                    style: AppTextStyles.bodySmall(),
                  ),
                  const SizedBox(height: AppSpacing.xs),
                  LinearProgressIndicator(
                    value: summary.expected > 0 ? (summary.expected - summary.missing) / summary.expected : 0,
                    backgroundColor: AppColors.border,
                    color: AppColors.primary,
                  ),
                  if (summary.missing == 0)
                    Padding(
                      padding: const EdgeInsets.only(top: AppSpacing.xs),
                      child: Row(
                        children: [
                          const Icon(Icons.check_circle, size: 16, color: AppColors.success),
                          const SizedBox(width: 4),
                          Text('100% units collated', style: AppTextStyles.bodySmall(color: AppColors.success)),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          )),
        ],
      ),
    ),
  );

  Widget _submissionCard(ReviewSubmission item) => Card(
    color: AppColors.surface, elevation: 0,
    shape: RoundedRectangleBorder(side: const BorderSide(color: AppColors.border), borderRadius: BorderRadius.circular(AppSpacing.md)),
    child: Padding(padding: const EdgeInsets.all(AppSpacing.lg), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [Expanded(child: Text('${item.pollingUnitCode} · ${item.wardCode}', style: AppTextStyles.sectionTitle())), _statusPill(item.status)]),
      const SizedBox(height: AppSpacing.xs),
      Text('${item.stateCode} / ${item.lgaCode} / ${item.wardCode} / ${item.pollingUnitCode}', style: AppTextStyles.bodySmall(color: AppColors.textSecondary)),
      Text('Election ${item.electionId} · Revision ${item.revision}', style: AppTextStyles.caption()),
      const SizedBox(height: AppSpacing.md),
      Text('Result figures', style: AppTextStyles.inputLabel()),
      const SizedBox(height: AppSpacing.xs),
      SelectableText(const JsonEncoder.withIndent('  ').convert(item.figures), style: AppTextStyles.bodySmall()),
      if (item.evidence.isNotEmpty) ...[
        const SizedBox(height: AppSpacing.md),
        Text('Evidence files', style: AppTextStyles.inputLabel()),
        const SizedBox(height: AppSpacing.xs),
        Wrap(spacing: AppSpacing.sm, runSpacing: AppSpacing.sm, children: item.evidence.map((evidence) => OutlinedButton.icon(
          onPressed: () async {
            try { await _service.openEvidence(evidence); }
            catch (error) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error is ApiException ? error.message : 'Could not open evidence.'))); }
          },
          icon: Icon(switch (evidence.type) {
            'result_photo' => Icons.image_outlined,
            'declaration_video' => Icons.videocam_outlined,
            'testimonial_video' => Icons.record_voice_over_outlined,
            _ => Icons.picture_as_pdf_outlined,
          }),
          label: Text(switch (evidence.type) {
            'result_photo' => 'Result photo (EC8A)',
            'declaration_video' => 'Declaration video',
            'testimonial_video' => 'Video testimonial',
            _ => 'Voter register',
          }),
        )).toList()),
      ],
      if (item.decisions.isNotEmpty) ...[
        const SizedBox(height: AppSpacing.md),
        Text('Review history', style: AppTextStyles.inputLabel()),
        ...item.decisions.map((decision) => Padding(padding: const EdgeInsets.only(top: 4), child: Text('${decision['action']}${decision['reason'] == null ? '' : ': ${decision['reason']}'}', style: AppTextStyles.bodySmall(color: AppColors.textSecondary)))),
      ],
      if (widget.user.role == UserRole.superAdmin) ...[
        const SizedBox(height: AppSpacing.md),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            icon: const Icon(Icons.edit_note_rounded, size: 18),
            label: const Text('Correct Result (Rule A)'),
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.warning,
              side: const BorderSide(color: AppColors.warning),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            ),
            onPressed: () => _showCorrectionModal(item),
          ),
        ),
      ],
    ])),
  );

  void _showCorrectionModal(ReviewSubmission item) {
    final controllers = <String, TextEditingController>{};
    for (final entry in item.figures.entries) {
      controllers[entry.key] = TextEditingController(text: '${entry.value}');
    }
    final reasonController = TextEditingController();
    bool isSaving = false;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx2, setModalState) {
            return Padding(
              padding: EdgeInsets.only(
                left: AppSpacing.lg,
                right: AppSpacing.lg,
                top: AppSpacing.lg,
                bottom: MediaQuery.of(ctx2).viewInsets.bottom + AppSpacing.lg,
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.shield_outlined, color: AppColors.warning),
                        const SizedBox(width: 8),
                        Text('Super Admin Correction (Rule A)',
                            style: AppTextStyles.sectionTitle().copyWith(fontSize: 16)),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Station: ${item.pollingUnitCode} · Current Revision: ${item.revision}',
                      style: AppTextStyles.caption(color: AppColors.textSecondary),
                    ),
                    const Divider(height: 24),
                    Text('Party Votes', style: AppTextStyles.inputLabel()),
                    const SizedBox(height: 8),
                    ...controllers.entries.map((entry) => Padding(
                          padding: const EdgeInsets.symmetric(vertical: 4),
                          child: Row(
                            children: [
                              SizedBox(
                                width: 80,
                                child: Text(entry.key,
                                    style: AppTextStyles.body().copyWith(fontWeight: FontWeight.bold)),
                              ),
                              Expanded(
                                child: TextField(
                                  controller: entry.value,
                                  keyboardType: TextInputType.number,
                                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                                  decoration: InputDecoration(
                                    isDense: true,
                                    contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(6)),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        )),
                    const SizedBox(height: 16),
                    Text('Mandatory Audit Justification', style: AppTextStyles.inputLabel()),
                    const SizedBox(height: 6),
                    TextField(
                      controller: reasonController,
                      maxLines: 2,
                      decoration: InputDecoration(
                        hintText: 'Enter reason for modifying original submitted figures...',
                        hintStyle: AppTextStyles.caption(),
                        contentPadding: const EdgeInsets.all(10),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(6)),
                      ),
                    ),
                    const SizedBox(height: 16),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        style: FilledButton.styleFrom(backgroundColor: AppColors.warning),
                        onPressed: isSaving
                            ? null
                            : () async {
                                final reason = reasonController.text.trim();
                                if (reason.isEmpty) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    const SnackBar(content: Text('Justification reason is required under Rule A.')),
                                  );
                                  return;
                                }
                                setModalState(() => isSaving = true);
                                try {
                                  final partyVotes = <String, int>{};
                                  for (final entry in controllers.entries) {
                                    partyVotes[entry.key] = int.tryParse(entry.value.text) ?? 0;
                                  }
                                  await _service.correctResult(
                                    submissionId: item.id,
                                    expectedRevision: item.revision,
                                    reason: reason,
                                    partyVotes: partyVotes,
                                  );
                                  if (mounted) {
                                    Navigator.of(ctx).pop();
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(content: Text('Result successfully corrected for ${item.pollingUnitCode}.')),
                                    );
                                    _load();
                                    _loadDashboardOverview();
                                  }
                                } catch (err) {
                                  setModalState(() => isSaving = false);
                                  if (mounted) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(content: Text('Correction failed: $err')),
                                    );
                                  }
                                }
                              },
                        child: Text(isSaving ? 'Submitting...' : 'Apply Official Correction'),
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  Widget _statusPill(String status) => Container(
    padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: AppSpacing.xs),
    decoration: BoxDecoration(
      color: status == 'submitted' || status == 'verified' || status == 'state_approved'
          ? AppColors.successLight
          : AppColors.primaryLight,
      borderRadius: BorderRadius.circular(20),
    ),
    child: Text(
      status == 'submitted' ? 'DIRECTLY RECORDED' : status.replaceAll('_', ' ').toUpperCase(),
      style: AppTextStyles.caption(
        color: status == 'submitted' || status == 'verified' || status == 'state_approved'
            ? AppColors.success
            : AppColors.primary,
      ),
    ),
  );

  Widget _messageCard(String text, {bool isError = false}) => Container(padding: const EdgeInsets.all(AppSpacing.lg), decoration: BoxDecoration(color: isError ? AppColors.errorLight : AppColors.surface, borderRadius: BorderRadius.circular(AppSpacing.md)), child: Text(text, style: AppTextStyles.body(color: isError ? AppColors.error : AppColors.textSecondary)));
}

extension _FirstOrNull<T> on List<T> { T? get firstOrNull => isEmpty ? null : first; }
