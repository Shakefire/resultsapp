// lib/features/polling_unit/presentation/screens/results_tab_screen.dart
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_border_radius.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../../authentication/models/user_model.dart';
import '../../../authentication/models/user_role.dart';
import '../../controllers/polling_unit_dashboard_controller.dart';
import '../../models/result_submission.dart';
import '../../../collation/models/collation_models.dart';
import '../../../collation/services/collation_remote_service.dart';

/// Screen rendered within the 'Live Results' tab of the bottom navigation.
/// Displays live collation results with increasing dynamic complexity based
/// on the user's privilege level and real-time submissions.
class ResultsTabScreen extends StatefulWidget {
  const ResultsTabScreen({
    super.key,
    required this.controller,
    this.user,
    required this.onSubmitResultPressed,
    required this.onViewSubmissionPressed,
    this.collationService,
  });

  final PollingUnitDashboardController controller;
  final UserModel? user;
  final VoidCallback onSubmitResultPressed;
  final VoidCallback onViewSubmissionPressed;
  final CollationRemoteService? collationService;

  @override
  State<ResultsTabScreen> createState() => _ResultsTabScreenState();
}

class _ResultsTabScreenState extends State<ResultsTabScreen> {
  bool _isRefreshing = false;
  late final CollationRemoteService _collation =
      widget.collationService ?? CollationRemoteService();
  ContestCollationSummary? _collationSummary;
  bool _isRecalculating = false;

  @override
  void initState() {
    super.initState();
    _loadCollation();
  }

  Future<void> _loadCollation() async {
    final role = widget.user?.role ?? UserRole.pollingUnitStaff;
    if (role == UserRole.pollingUnitStaff) {
      return;
    }
    try {
      final overview = await _collation.getOverview();
      if (overview.contests.isNotEmpty && mounted) {
        setState(() {
          _collationSummary = overview.contests.first;
        });
      }
    } catch (_) {
      // Non-blocking
    }
  }

  Future<void> _handleRefresh() async {
    setState(() => _isRefreshing = true);
    await Future.wait([
      widget.controller.refresh(),
      _loadCollation(),
    ]);
    if (mounted) setState(() => _isRefreshing = false);
  }

  Future<void> _triggerRecalculate() async {
    if (_collationSummary == null) return;
    setState(() => _isRecalculating = true);
    final success = await _collation.recalculate(_collationSummary!.contestId);
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            success
              ? 'Collation tallies successfully recalculated.'
              : 'Recalculation failed. Please verify credentials.',
          ),
          backgroundColor: success ? AppColors.success : AppColors.error,
        ),
      );
      await _loadCollation();
      setState(() => _isRecalculating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final result = widget.controller.result;
    final assignment = widget.controller.assignment;
    final user = widget.user;
    final role = user?.role ?? UserRole.pollingUnitStaff;
    final isAdmin = role != UserRole.pollingUnitStaff;

    final isSubmitted = result != null &&
        (result.status == ResultStatus.submitted || result.status == ResultStatus.verified);

    // If administrative role and summary exists, use aggregated figures
    final summary = _collationSummary;
    final useSummary = isAdmin && summary != null;

    final parties = useSummary
        ? summary.partyVotes.map((p) => MapEntry(p.partyCode, p.voteCount)).toList()
        : ((result?.partyVotes.entries.toList() ?? [])..sort((a, b) => b.value.compareTo(a.value)));

    final totalPartyVotes = useSummary
        ? summary.totalValidVotes
        : parties.fold<int>(0, (sum, e) => sum + e.value);

    final registered = useSummary ? summary.registeredVoters : (result?.registeredVoters ?? 0);
    final accredited = useSummary ? summary.accreditedVoters : (result?.accreditedVoters ?? 0);
    final rejected = useSummary ? (summary.totalVotesCast - summary.totalValidVotes) : (result?.rejectedVotes ?? 0);
    final turnoutRate = registered > 0 ? (accredited / registered * 100) : 0.0;

    // Dynamics: Margin of lead between 1st and 2nd place
    final leadMargin = parties.length >= 2 ? (parties[0].value - parties[1].value) : 0;
    final leadPercent = totalPartyVotes > 0 && parties.length >= 2
        ? (leadMargin / totalPartyVotes * 100).toStringAsFixed(1)
        : null;

    final levelTitle = switch (role) {
      UserRole.pollingUnitStaff => 'Polling Unit & Ward Live Stream',
      UserRole.wardAdmin => 'Ward Collation Stream',
      UserRole.lgaAdmin => 'LGA Collation Center',
      UserRole.stateAdmin => 'State Collation Center',
      UserRole.superAdmin => 'National Command Stream',
    };

    final scopeSubtitle = switch (role) {
      UserRole.pollingUnitStaff =>
        assignment != null ? '${assignment.pollingUnitName} (${assignment.wardAndLga})' : 'Assigned Station',
      UserRole.wardAdmin => 'Aggregating all polling stations across this ward',
      UserRole.lgaAdmin => 'Real-time LGA collation across all ward returns',
      UserRole.stateAdmin => 'State-level aggregation of all LGAs',
      UserRole.superAdmin => 'Federation-wide real-time live result tallies',
    };

    return RefreshIndicator(
      onRefresh: _handleRefresh,
      color: AppColors.primary,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.horizontalPaddingLarge,
          vertical: AppSpacing.lg,
        ),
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
                      Text('Live Results', style: AppTextStyles.screenTitle()),
                      const SizedBox(height: 2),
                      Text(levelTitle, style: AppTextStyles.caption(color: AppColors.primary).copyWith(fontWeight: FontWeight.bold)),
                    ],
                  ),
                ),
                IconButton(
                  icon: _isRefreshing
                      ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.refresh),
                  onPressed: _isRefreshing ? null : _handleRefresh,
                  tooltip: 'Refresh live results',
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.xs),
            Text(
              scopeSubtitle,
              style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
            ),

            const SizedBox(height: AppSpacing.xl),

            // Live Collation Status Pill & Dynamics Header
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(AppSpacing.md),
              decoration: BoxDecoration(
                color: (isSubmitted || isAdmin) ? AppColors.successLight.withValues(alpha: 0.5) : AppColors.surface,
                borderRadius: AppBorderRadius.card,
                border: Border.all(color: (isSubmitted || isAdmin) ? AppColors.success.withValues(alpha: 0.3) : AppColors.border),
              ),
              child: Row(
                children: [
                  Icon(
                    (isSubmitted || isAdmin) ? Icons.sensors_rounded : Icons.sensors_off_rounded,
                    color: (isSubmitted || isAdmin) ? AppColors.success : AppColors.textSecondary,
                    size: 24,
                  ),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          (isSubmitted || isAdmin) ? 'LIVE COLLATION ACTIVE' : 'PENDING OFFICIAL SUBMISSION',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.bold,
                            letterSpacing: 0.5,
                            color: (isSubmitted || isAdmin) ? AppColors.success : AppColors.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          (isSubmitted || isAdmin)
                              ? 'Direct edge collation verified. Figures collated into live totals.'
                              : 'Transmit official Form EC8A to contribute to live collation tallies.',
                          style: AppTextStyles.caption(color: AppColors.textSecondary),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: AppSpacing.lg),

            // Collation Progress & Coverage Card (for Administrative scopes or when summary exists)
            if (summary != null) ...[
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(AppSpacing.md),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: AppBorderRadius.card,
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('Collation Coverage', style: AppTextStyles.sectionTitle()),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: AppColors.primaryLight,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            '${summary.coveragePercentage.toStringAsFixed(1)}%',
                            style: AppTextStyles.caption(color: AppColors.primary).copyWith(fontWeight: FontWeight.bold),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      '${summary.submittedPollingUnits} of ${summary.totalPollingUnits} Polling Units reported (${summary.outstandingPollingUnits} pending)',
                      style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: (summary.coveragePercentage / 100).clamp(0.0, 1.0),
                        minHeight: 8,
                        backgroundColor: AppColors.border.withValues(alpha: 0.5),
                        color: AppColors.primary,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppSpacing.md),

              // Active Anomalies Alert Card if any
              if (summary.activeAnomaliesCount > 0) ...[
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(AppSpacing.md),
                  decoration: BoxDecoration(
                    color: AppColors.warningLight.withValues(alpha: 0.5),
                    borderRadius: AppBorderRadius.card,
                    border: Border.all(color: AppColors.warning),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.warning_amber_rounded, color: AppColors.warning, size: 24),
                      const SizedBox(width: AppSpacing.md),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${summary.activeAnomaliesCount} Anomaly Flag(s) Detected',
                              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: AppColors.warning),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              'Discrepancies flagged for administrative review. Authentic submissions preserved.',
                              style: AppTextStyles.caption(color: AppColors.textSecondary),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
              ],
            ],

            if (!isSubmitted && !isAdmin) ...[
              // Prompt to submit if unsubmitted polling unit staff
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(AppSpacing.xl),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: AppBorderRadius.card,
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  children: [
                    const Icon(Icons.how_to_vote_outlined, size: 48, color: AppColors.primary),
                    const SizedBox(height: AppSpacing.md),
                    Text('Record & Transmit Station Result', style: AppTextStyles.sectionTitle()),
                    const SizedBox(height: AppSpacing.xs),
                    Text(
                      'When voting concludes, record Form EC8A figures and transmit. Once submitted, live party shares and voter turnout visualizations activate immediately.',
                      textAlign: TextAlign.center,
                      style: AppTextStyles.bodySmall(),
                    ),
                    const SizedBox(height: AppSpacing.lg),
                    ElevatedButton.icon(
                      onPressed: widget.onSubmitResultPressed,
                      icon: const Icon(Icons.send_rounded, size: 18),
                      label: const Text('SUBMIT RESULT'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primary,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                        shape: const RoundedRectangleBorder(borderRadius: AppBorderRadius.button),
                      ),
                    ),
                  ],
                ),
              ),
            ] else ...[
              // 1. Dynamic Turnout & Metric Speedometer Row
              Row(
                children: [
                  Expanded(
                    child: _LiveStatCard(
                      label: 'Total Collated',
                      value: '$totalPartyVotes',
                      subtext: 'Valid Votes',
                      icon: Icons.check_circle_outline,
                      color: AppColors.primary,
                    ),
                  ),
                  const SizedBox(width: AppSpacing.sm),
                  Expanded(
                    child: _LiveStatCard(
                      label: 'Turnout Rate',
                      value: registered > 0 ? '${turnoutRate.toStringAsFixed(1)}%' : '—',
                      subtext: registered > 0 ? '$accredited / $registered' : 'Awaiting sync',
                      icon: Icons.trending_up,
                      color: AppColors.success,
                    ),
                  ),
                ],
              ),

              const SizedBox(height: AppSpacing.md),

              // 2. Frontrunner & Dynamics Margin Banner
              if (parties.isNotEmpty)
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.sm),
                  decoration: BoxDecoration(
                    color: AppColors.primaryLight.withValues(alpha: 0.5),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: AppColors.primary.withValues(alpha: 0.2)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.emoji_events_outlined, color: AppColors.primary, size: 20),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          leadPercent != null
                              ? '${parties[0].key} leads by $leadMargin votes (+$leadPercent% margin)'
                              : '${parties[0].key} is currently in the lead',
                          style: AppTextStyles.bodySmall().copyWith(
                            fontWeight: FontWeight.bold,
                            color: AppColors.primary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),

              const SizedBox(height: AppSpacing.md),

              // 3. Dynamic Party Vote Distribution Waterfall Chart
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(AppSpacing.lg),
                decoration: BoxDecoration(
                  color: AppColors.surface,
                  borderRadius: AppBorderRadius.card,
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('Party Vote Share', style: AppTextStyles.sectionTitle()),
                        Text(
                          '${parties.length} Parties Reported',
                          style: AppTextStyles.caption(color: AppColors.textSecondary),
                        ),
                      ],
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    Text(
                      'Live dynamic vote proportions calculated directly from submitted figures.',
                      style: AppTextStyles.bodySmall(),
                    ),
                    const SizedBox(height: AppSpacing.md),
                    ...parties.asMap().entries.map((indexed) {
                      final idx = indexed.key;
                      final party = indexed.value;
                      final count = party.value;
                      final share = totalPartyVotes > 0 ? count / totalPartyVotes : 0.0;
                      final percent = (share * 100).toStringAsFixed(1);
                      final isFirst = idx == 0;

                      return Padding(
                        padding: const EdgeInsets.symmetric(vertical: 6),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                SizedBox(
                                  width: 60,
                                  child: Text(
                                    party.key,
                                    style: TextStyle(
                                      fontWeight: FontWeight.bold,
                                      fontSize: 13,
                                      color: isFirst ? AppColors.primary : AppColors.textPrimary,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: ClipRRect(
                                    borderRadius: BorderRadius.circular(4),
                                    child: LinearProgressIndicator(
                                      value: share.clamp(0.0, 1.0),
                                      minHeight: 10,
                                      backgroundColor: AppColors.border.withValues(alpha: 0.4),
                                      color: isFirst ? AppColors.primary : AppColors.textSecondary.withValues(alpha: 0.7),
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 12),
                                SizedBox(
                                  width: 90,
                                  child: Text(
                                    '$count ($percent%)',
                                    textAlign: TextAlign.right,
                                    style: AppTextStyles.bodySmall().copyWith(
                                      fontWeight: isFirst ? FontWeight.bold : FontWeight.w500,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      );
                    }),
                    if (rejected > 0) ...[
                      const Divider(height: AppSpacing.lg),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Rejected / Invalid Ballots', style: AppTextStyles.bodySmall(color: AppColors.error)),
                          Text('$rejected', style: AppTextStyles.bodySmall(color: AppColors.error).copyWith(fontWeight: FontWeight.bold)),
                        ],
                      ),
                    ],
                  ],
                ),
              ),

              const SizedBox(height: AppSpacing.lg),

              // Admin Recalculate Button
              if (isAdmin && summary != null) ...[
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    onPressed: _isRecalculating ? null : _triggerRecalculate,
                    icon: _isRecalculating
                        ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                        : const Icon(Icons.sync_rounded, size: 18),
                    label: Text(_isRecalculating ? 'RECALCULATING...' : 'RECALCULATE COLLATION TALLIES'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: const RoundedRectangleBorder(borderRadius: AppBorderRadius.button),
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
              ],

              // Action button to inspect full submission evidence
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  onPressed: widget.onViewSubmissionPressed,
                  icon: const Icon(Icons.visibility_outlined, size: 18),
                  label: const Text('INSPECT SUBMISSION & EVIDENCE'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.primary,
                    side: const BorderSide(color: AppColors.primary),
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    shape: const RoundedRectangleBorder(borderRadius: AppBorderRadius.button),
                  ),
                ),
              ),
            ],
            const SizedBox(height: AppSpacing.xxl),
          ],
        ),
      ),
    );
  }
}

class _LiveStatCard extends StatelessWidget {
  const _LiveStatCard({
    required this.label,
    required this.value,
    required this.subtext,
    required this.icon,
    required this.color,
  });

  final String label;
  final String value;
  final String subtext;
  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: AppBorderRadius.card,
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 16, color: color),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTextStyles.caption(color: AppColors.textSecondary),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(value, style: AppTextStyles.sectionTitle().copyWith(color: color)),
          const SizedBox(height: 2),
          Text(subtext, style: const TextStyle(fontSize: 10, color: AppColors.textSecondary)),
        ],
      ),
    );
  }
}
