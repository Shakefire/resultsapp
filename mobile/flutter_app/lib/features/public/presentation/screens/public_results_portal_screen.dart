// mobile/flutter_app/lib/features/public/presentation/screens/public_results_portal_screen.dart
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_border_radius.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../models/public_result_models.dart';
import '../../services/public_results_remote_service.dart';

class PublicResultsPortalScreen extends StatefulWidget {
  const PublicResultsPortalScreen({
    super.key,
    this.service,
  });

  final PublicResultsRemoteService? service;

  @override
  State<PublicResultsPortalScreen> createState() => _PublicResultsPortalScreenState();
}

class _PublicResultsPortalScreenState extends State<PublicResultsPortalScreen> {
  late final PublicResultsRemoteService _service =
      widget.service ?? PublicResultsRemoteService();

  bool _isLoading = true;
  List<PublicElection> _elections = [];
  PublicElection? _selectedElection;
  List<PublicContestSummary> _contests = [];
  PublicContestSummary? _selectedContest;
  PublicContestDetail? _contestDetail;
  List<PublicBreakdownItem> _breakdown = [];
  List<PublicRevisionHistoryItem> _history = [];

  @override
  void initState() {
    super.initState();
    _loadInitialData();
  }

  Future<void> _loadInitialData() async {
    setState(() => _isLoading = true);
    try {
      final elections = await _service.getPublishedElections();
      _elections = elections;
      if (elections.isNotEmpty) {
        _selectedElection = elections.first;
        await _loadContests(elections.first.id);
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<void> _loadContests(String electionId) async {
    final contests = await _service.getPublishedContests(electionId: electionId);
    _contests = contests;
    if (contests.isNotEmpty) {
      _selectedContest = contests.first;
      await _loadContestDetail(contests.first.id);
    } else {
      _selectedContest = null;
      _contestDetail = null;
      _breakdown = [];
      _history = [];
    }
  }

  Future<void> _loadContestDetail(String contestId) async {
    final detail = await _service.getContestResults(contestId);
    final breakdown = await _service.getContestBreakdown(contestId);
    final history = await _service.getContestHistory(contestId);

    if (mounted) {
      setState(() {
        _contestDetail = detail;
        _breakdown = breakdown;
        _history = history;
      });
    }
  }

  void _showHistoryModal() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(AppBorderRadius.lg)),
      ),
      builder: (ctx) {
        return DraggableScrollableSheet(
          initialChildSize: 0.6,
          maxChildSize: 0.9,
          minChildSize: 0.4,
          expand: false,
          builder: (context, scrollController) {
            return Padding(
              padding: const EdgeInsets.all(AppSpacing.md),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      margin: const EdgeInsets.only(bottom: AppSpacing.md),
                      decoration: BoxDecoration(
                        color: AppColors.border,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  Row(
                    children: [
                      const Icon(Icons.history_edu, color: AppColors.primary),
                      const SizedBox(width: AppSpacing.sm),
                      Text(
                        'Transparency Revision Log',
                        style: AppTextStyles.sectionTitle(color: AppColors.textPrimary),
                      ),
                    ],
                  ),
                  const SizedBox(height: AppSpacing.xs),
                  Text(
                    'All Super Admin adjustments committed under official audit oversight.',
                    style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
                  ),
                  const Divider(height: AppSpacing.lg),
                  Expanded(
                    child: _history.isEmpty
                      ? const Center(child: Text('No historical corrections on record.'))
                      : ListView.separated(
                          controller: scrollController,
                          itemCount: _history.length,
                          separatorBuilder: (_, __) => const Divider(height: AppSpacing.md),
                          itemBuilder: (context, index) {
                            final h = _history[index];
                            return ListTile(
                              contentPadding: EdgeInsets.zero,
                              leading: CircleAvatar(
                                backgroundColor: AppColors.warningLight,
                                child: Text(
                                  'R${h.newRevision}',
                                  style: const TextStyle(
                                    color: AppColors.warning,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ),
                              title: Text(
                                h.reason,
                                style: AppTextStyles.body(color: AppColors.textPrimary),
                              ),
                              subtitle: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const SizedBox(height: AppSpacing.xs),
                                  Text(
                                    h.summaryDiff,
                                    style: AppTextStyles.caption(color: AppColors.textSecondary),
                                  ),
                                  const SizedBox(height: AppSpacing.xs),
                                  Text(
                                    'Adjusted by: ${h.correctedBy} • ${h.correctedAt}',
                                    style: AppTextStyles.caption(color: AppColors.textDisabled),
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Future<void> _exportCsv() async {
    if (_selectedContest == null) return;
    final csv = await _service.exportContestCsv(_selectedContest!.id);
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('CSV Report Generated (${csv.length} bytes ready for download)'),
        backgroundColor: AppColors.primary,
        duration: const Duration(seconds: 3),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Public Results Portal', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18)),
            Text('INEC Official Transparency', style: TextStyle(fontSize: 12, color: Colors.white70)),
          ],
        ),
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
        actions: [
          IconButton(
            icon: const Icon(Icons.file_download_outlined),
            tooltip: 'Export CSV Report',
            onPressed: _exportCsv,
          ),
          IconButton(
            icon: const Icon(Icons.refresh),
            tooltip: 'Refresh Results',
            onPressed: () {
              if (_selectedContest != null) {
                _loadContestDetail(_selectedContest!.id);
              }
            },
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: AppColors.primary))
          : RefreshIndicator(
              onRefresh: () async {
                if (_selectedContest != null) {
                  await _loadContestDetail(_selectedContest!.id);
                }
              },
              child: SingleChildScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.all(AppSpacing.md),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _buildElectionContestSelectors(),
                    const SizedBox(height: AppSpacing.md),
                    if (_contestDetail != null) ...[
                      if (_contestDetail!.hasCorrections) _buildCorrectionNoticeCard(),
                      _buildOverviewCard(_contestDetail!),
                      const SizedBox(height: AppSpacing.md),
                      _buildPartyStandingsCard(_contestDetail!),
                      const SizedBox(height: AppSpacing.md),
                      _buildBreakdownSection(_breakdown),
                    ] else ...[
                      const Center(
                        child: Padding(
                          padding: EdgeInsets.all(AppSpacing.xl),
                          child: Text('No published results available for this selection.'),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
    );
  }

  Widget _buildElectionContestSelectors() {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppBorderRadius.md),
        side: const BorderSide(color: AppColors.border),
      ),
      color: AppColors.surface,
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.sm),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'SELECT ELECTION & CONTEST',
              style: AppTextStyles.caption(color: AppColors.textSecondary),
            ),
            const SizedBox(height: AppSpacing.xs),
            if (_elections.length > 1) ...[
              DropdownButtonFormField<String>(
                value: _selectedElection?.id,
                decoration: const InputDecoration(
                  isDense: true,
                  contentPadding: EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  border: OutlineInputBorder(),
                ),
                items: _elections.map((e) {
                  return DropdownMenuItem<String>(
                    value: e.id,
                    child: Text(e.title, overflow: TextOverflow.ellipsis),
                  );
                }).toList(),
                onChanged: (electionId) {
                  if (electionId != null) {
                    final election = _elections.firstWhere((e) => e.id == electionId);
                    setState(() => _selectedElection = election);
                    _loadContests(electionId);
                  }
                },
              ),
              const SizedBox(height: AppSpacing.sm),
            ],
            if (_contests.isNotEmpty)
              DropdownButtonFormField<String>(
                value: _selectedContest?.id,
                decoration: const InputDecoration(
                  isDense: true,
                  contentPadding: EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  border: OutlineInputBorder(),
                ),
                items: _contests.map((c) {
                  return DropdownMenuItem<String>(
                    value: c.id,
                    child: Text('${c.name} (${c.code})', overflow: TextOverflow.ellipsis),
                  );
                }).toList(),
                onChanged: (contestId) {
                  if (contestId != null) {
                    final contest = _contests.firstWhere((c) => c.id == contestId);
                    setState(() => _selectedContest = contest);
                    _loadContestDetail(contestId);
                  }
                },
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildCorrectionNoticeCard() {
    return Container(
      margin: const EdgeInsets.only(bottom: AppSpacing.md),
      padding: const EdgeInsets.all(AppSpacing.sm),
      decoration: BoxDecoration(
        color: AppColors.warningLight,
        borderRadius: BorderRadius.circular(AppBorderRadius.md),
        border: Border.all(color: AppColors.warning.withOpacity(0.5)),
      ),
      child: Row(
        children: [
          const Icon(Icons.info_outline, color: AppColors.warning, size: 28),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Official Figures Adjusted by Audit',
                  style: AppTextStyles.sectionTitle(color: AppColors.textPrimary),
                ),
                Text(
                  'Super Admin corrections committed (${_contestDetail?.correctionCount ?? 1} adjustment).',
                  style: AppTextStyles.caption(color: AppColors.textSecondary),
                ),
              ],
            ),
          ),
          TextButton(
            onPressed: _showHistoryModal,
            child: const Text('View Log', style: TextStyle(color: AppColors.warning, fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );
  }

  Widget _buildOverviewCard(PublicContestDetail detail) {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppBorderRadius.md),
        side: const BorderSide(color: AppColors.border),
      ),
      color: AppColors.surface,
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        detail.contestName,
                        style: AppTextStyles.sectionTitle(color: AppColors.textPrimary),
                      ),
                      Text(
                        detail.entityName,
                        style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppColors.successLight,
                    borderRadius: BorderRadius.circular(AppBorderRadius.sm),
                    border: Border.all(color: AppColors.success),
                  ),
                  child: const Text(
                    'OFFICIAL PUBLISHED',
                    style: TextStyle(
                      color: AppColors.success,
                      fontWeight: FontWeight.bold,
                      fontSize: 10,
                    ),
                  ),
                ),
              ],
            ),
            const Divider(height: AppSpacing.lg),
            // Coverage bar
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Polling Units Reporting Coverage',
                  style: AppTextStyles.caption(color: AppColors.textPrimary),
                ),
                Text(
                  '${detail.coveragePercentage.toStringAsFixed(1)}%',
                  style: AppTextStyles.caption(color: AppColors.primary),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.xs),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: (detail.coveragePercentage / 100).clamp(0.0, 1.0),
                backgroundColor: AppColors.border,
                valueColor: const AlwaysStoppedAnimation<Color>(AppColors.primary),
                minHeight: 8,
              ),
            ),
            const SizedBox(height: AppSpacing.xs),
            Text(
              '${_formatNumber(detail.submittedPollingUnits)} of ${_formatNumber(detail.totalPollingUnits)} Polling Units returned',
              style: AppTextStyles.caption(color: AppColors.textSecondary),
            ),
            const SizedBox(height: AppSpacing.md),
            // Metrics grid
            Row(
              children: [
                _buildMetricBox('Total Valid Votes', _formatNumber(detail.totalValidVotes)),
                const SizedBox(width: AppSpacing.sm),
                _buildMetricBox('Total Votes Cast', _formatNumber(detail.totalVotesCast)),
              ],
            ),
            const SizedBox(height: AppSpacing.sm),
            Row(
              children: [
                _buildMetricBox('Accredited Voters', _formatNumber(detail.accreditedVoters)),
                const SizedBox(width: AppSpacing.sm),
                _buildMetricBox('Turnout Rate', '${detail.turnoutPercentage.toStringAsFixed(1)}%'),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMetricBox(String label, String value) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: AppSpacing.xs),
        decoration: BoxDecoration(
          color: AppColors.background,
          borderRadius: BorderRadius.circular(AppBorderRadius.sm),
          border: Border.all(color: AppColors.border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: AppTextStyles.caption(color: AppColors.textSecondary)),
            const SizedBox(height: 2),
            Text(value, style: AppTextStyles.body(color: AppColors.textPrimary)),
          ],
        ),
      ),
    );
  }

  Widget _buildPartyStandingsCard(PublicContestDetail detail) {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppBorderRadius.md),
        side: const BorderSide(color: AppColors.border),
      ),
      color: AppColors.surface,
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Candidate & Party Results',
              style: AppTextStyles.sectionTitle(color: AppColors.textPrimary),
            ),
            const Divider(height: AppSpacing.md),
            if (detail.partyVotes.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: AppSpacing.md),
                child: Text('No party vote tallies recorded.'),
              )
            else
              ...detail.partyVotes.map((pv) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.md),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                decoration: BoxDecoration(
                                  color: AppColors.primaryLight,
                                  borderRadius: BorderRadius.circular(4),
                                ),
                                child: Text(
                                  pv.partyCode,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.bold,
                                    fontSize: 12,
                                    color: AppColors.primary,
                                  ),
                                ),
                              ),
                              const SizedBox(width: AppSpacing.xs),
                              Text(
                                pv.candidateName ?? pv.partyName,
                                style: AppTextStyles.body(color: AppColors.textPrimary),
                              ),
                            ],
                          ),
                          Text(
                            '${_formatNumber(pv.voteCount)} (${pv.percentage.toStringAsFixed(1)}%)',
                            style: AppTextStyles.body(color: AppColors.textPrimary),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(3),
                        child: LinearProgressIndicator(
                          value: (pv.percentage / 100).clamp(0.0, 1.0),
                          backgroundColor: AppColors.border,
                          valueColor: const AlwaysStoppedAnimation<Color>(AppColors.primary),
                          minHeight: 6,
                        ),
                      ),
                    ],
                  ),
                );
              }),
          ],
        ),
      ),
    );
  }

  Widget _buildBreakdownSection(List<PublicBreakdownItem> breakdown) {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppBorderRadius.md),
        side: const BorderSide(color: AppColors.border),
      ),
      color: AppColors.surface,
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.md),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Territorial Breakdown',
                  style: AppTextStyles.sectionTitle(color: AppColors.textPrimary),
                ),
                Text(
                  '${breakdown.length} Entities',
                  style: AppTextStyles.caption(color: AppColors.textSecondary),
                ),
              ],
            ),
            const Divider(height: AppSpacing.md),
            if (breakdown.isEmpty)
              const Padding(
                padding: EdgeInsets.all(AppSpacing.md),
                child: Text('No breakdown entities available.'),
              )
            else
              ListView.separated(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: breakdown.length,
                separatorBuilder: (_, __) => const Divider(height: AppSpacing.sm),
                itemBuilder: (context, index) {
                  final item = breakdown[index];
                  return ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(item.entityName, style: AppTextStyles.body(color: AppColors.textPrimary)),
                    subtitle: Text(
                      'Turnout: ${item.turnoutPercentage.toStringAsFixed(1)}% • Coverage: ${item.coveragePercentage.toStringAsFixed(1)}%',
                      style: AppTextStyles.caption(color: AppColors.textSecondary),
                    ),
                    trailing: Text(
                      '${_formatNumber(item.totalValidVotes)} votes',
                      style: AppTextStyles.body(color: AppColors.textPrimary),
                    ),
                  );
                },
              ),
          ],
        ),
      ),
    );
  }

  String _formatNumber(int number) {
    return number.toString().replaceAllMapped(
          RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
          (Match m) => '${m[1]},',
        );
  }
}
