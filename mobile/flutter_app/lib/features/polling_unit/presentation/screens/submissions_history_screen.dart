// lib/features/polling_unit/presentation/screens/submissions_history_screen.dart
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_border_radius.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../../result_submission/models/submission_state.dart';
import '../../controllers/polling_unit_dashboard_controller.dart';
import '../../models/result_submission.dart';
import '../widgets/field_components.dart';

/// Screen 13: Dedicated Submissions History Screen under direct collation.
class SubmissionsHistoryScreen extends StatelessWidget {
  const SubmissionsHistoryScreen({
    super.key,
    required this.controller,
    required this.onStartCollection,
    required this.onViewSubmission,
    this.onResumeDraft,
  });

  final PollingUnitDashboardController controller;
  final VoidCallback onStartCollection;
  final VoidCallback onViewSubmission;
  final void Function(String electionId)? onResumeDraft;

  @override
  Widget build(BuildContext context) {
    final assignment = controller.assignment;
    final result = controller.result;
    final isSubmitted = result != null && result.isSubmitted;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text(
          'Station Submissions',
          style: AppTextStyles.sectionTitle().copyWith(fontSize: 18),
        ),
        actions: [
          if (controller.pendingSyncCount > 0)
            IconButton(
              icon: controller.isSyncing
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.primary),
                    )
                  : const Icon(Icons.sync_rounded, color: AppColors.primary),
              onPressed: controller.isSyncing ? null : controller.syncAllPending,
              tooltip: 'Sync All Pending',
            ),
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            onPressed: controller.refresh,
            tooltip: 'Refresh',
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: controller.refresh,
        color: AppColors.primary,
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.md),
          children: [
            // Institutional Connectivity & Sync Status Bar
            Container(
              margin: const EdgeInsets.only(bottom: AppSpacing.md),
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: 8),
              decoration: BoxDecoration(
                color: controller.isOnline ? const Color(0xFFECFDF5) : const Color(0xFFFEF3C7),
                borderRadius: AppBorderRadius.card,
                border: Border.all(
                  color: controller.isOnline ? const Color(0xFFA7F3D0) : const Color(0xFFFDE68A),
                ),
              ),
              child: Row(
                children: [
                  Icon(
                    controller.isOnline ? Icons.cloud_done_outlined : Icons.cloud_off_outlined,
                    size: 18,
                    color: controller.isOnline ? const Color(0xFF047857) : const Color(0xFFB45309),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      controller.isOnline
                          ? (controller.pendingSyncCount > 0
                              ? 'Online · ${controller.pendingSyncCount} record(s) pending sync'
                              : 'Online · All records synchronized')
                          : 'Offline Mode · Captured results saved securely on device',
                      style: AppTextStyles.caption(
                        color: controller.isOnline ? const Color(0xFF065F46) : const Color(0xFF92400E),
                      ).copyWith(fontWeight: FontWeight.w600, fontSize: 12),
                    ),
                  ),
                  if (controller.isOnline && controller.pendingSyncCount > 0)
                    TextButton(
                      onPressed: controller.isSyncing ? null : controller.syncAllPending,
                      style: TextButton.styleFrom(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                      child: Text(
                        controller.isSyncing ? 'Syncing...' : 'SYNC NOW',
                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 11, color: AppColors.primary),
                      ),
                    ),
                ],
              ),
            ),

            if (controller.offlineDrafts.any((d) => d.isConflict)) ...[
              for (final conflictDraft in controller.offlineDrafts.where((d) => d.isConflict)) ...[
                Container(
                  margin: const EdgeInsets.only(bottom: AppSpacing.md),
                  padding: const EdgeInsets.all(AppSpacing.md),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFF1F2),
                    borderRadius: AppBorderRadius.card,
                    border: Border.all(color: const Color(0xFFFECDD3), width: 1.5),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Icon(Icons.warning_amber_rounded, color: Color(0xFFBE123C), size: 20),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'SYNCHRONIZATION CONFLICT',
                              style: AppTextStyles.caption(color: const Color(0xFF9F1239)).copyWith(
                                fontWeight: FontWeight.bold,
                                letterSpacing: 0.8,
                              ),
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: const Color(0xFFFFE4E6),
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: Text(
                              'Local Data Preserved',
                              style: AppTextStyles.caption(color: const Color(0xFF9F1239)).copyWith(
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        conflictDraft.conflictReason ??
                            'A submission already exists for this contest. Local figures have NOT been overwritten.',
                        style: AppTextStyles.body().copyWith(fontSize: 13, color: const Color(0xFF881337)),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Local Recorded Figures: ${conflictDraft.accreditedVoters} Accredited · ${conflictDraft.totalValidVotes} Valid Votes',
                        style: AppTextStyles.caption(color: const Color(0xFF9F1239)).copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Per authoritative business rules, only Super Admin may edit submitted result figures. Contact your collation center supervisor.',
                        style: AppTextStyles.caption(color: const Color(0xFF9F1239)),
                      ),
                    ],
                  ),
                ),
              ],
            ],
            // Polling Unit Context Card
            if (assignment != null)
              Container(
                margin: const EdgeInsets.only(bottom: AppSpacing.md),
                padding: const EdgeInsets.all(AppSpacing.md),
                decoration: BoxDecoration(
                  color: AppColors.primary.withValues(alpha: 0.06),
                  borderRadius: AppBorderRadius.card,
                  border: Border.all(color: AppColors.primary.withValues(alpha: 0.15)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.how_to_vote_outlined, color: AppColors.primary, size: 24),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${assignment.pollingUnitId} · ${assignment.pollingUnitName}',
                            style: AppTextStyles.body().copyWith(fontWeight: FontWeight.bold, fontSize: 14),
                          ),
                          Text(
                            '${assignment.ward} · ${assignment.lga}',
                            style: AppTextStyles.caption(color: AppColors.textSecondary),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

            if (controller.pendingDrafts.isNotEmpty) ...[
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'PENDING SUBMISSIONS & DRAFTS (${controller.pendingDrafts.length})',
                    style: AppTextStyles.caption(color: const Color(0xFFB45309)).copyWith(
                      fontWeight: FontWeight.bold,
                      letterSpacing: 0.8,
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: const Color(0xFFFEF3C7),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFFDE68A)),
                    ),
                    child: Text(
                      'Saved on Device',
                      style: AppTextStyles.caption(color: const Color(0xFF92400E)).copyWith(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),
              for (final draft in controller.pendingDrafts) ...[
                _buildPendingDraftCard(draft),
                const SizedBox(height: AppSpacing.md),
              ],
              const SizedBox(height: AppSpacing.sm),
            ],

            Text(
              'SCHEDULED CONTESTS',
              style: AppTextStyles.caption(color: AppColors.textSecondary).copyWith(
                fontWeight: FontWeight.bold,
                letterSpacing: 0.8,
              ),
            ),
            const SizedBox(height: AppSpacing.sm),

            // Contest 1: Presidential Election
            _buildContestCard(
              title: 'Presidential Election 2027',
              contestCode: 'PRES-2027',
              result: result,
              isPrimary: true,
              isSubmitted: isSubmitted,
            ),

            const SizedBox(height: AppSpacing.md),

            // Contest 2: Senatorial Election
            _buildContestPlaceholderCard(
              title: 'Senatorial Election',
              subtitle: 'FCT Senatorial District (SEN-2027)',
              statusLabel: 'Not Started',
              statusColor: AppColors.textSecondary,
              description: 'Awaiting collation of presidential results before opening.',
            ),

            const SizedBox(height: AppSpacing.md),

            // Contest 3: House of Representatives
            _buildContestPlaceholderCard(
              title: 'House of Representatives',
              subtitle: 'AMAC / Bwari Federal Constituency (HOR-2027)',
              statusLabel: 'Not Started',
              statusColor: AppColors.textSecondary,
              description: 'Scheduled following senatorial collation.',
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildContestCard({
    required String title,
    required String contestCode,
    required ResultSubmission? result,
    required bool isPrimary,
    required bool isSubmitted,
  }) {
    String statusLabel = 'Not Started';
    Color statusColor = AppColors.textSecondary;
    IconData statusIcon = Icons.radio_button_unchecked;

    final isDraft = result != null && result.status == ResultStatus.draft;

    if (result != null && result.isSubmitted) {
      statusLabel = 'Submitted';
      statusColor = const Color(0xFF16A34A);
      statusIcon = Icons.check_circle_rounded;
    } else if (isDraft) {
      statusLabel = 'Draft Saved';
      statusColor = const Color(0xFFD97706);
      statusIcon = Icons.edit_note_rounded;
    }

    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: AppBorderRadius.card,
        border: Border.all(
          color: isSubmitted
              ? const Color(0xFF86EFAC)
              : (isDraft ? const Color(0xFFFDE68A) : AppColors.border),
          width: (isSubmitted || isDraft) ? 1.5 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  title,
                  style: AppTextStyles.sectionTitle().copyWith(fontSize: 16),
                ),
              ),
              StatusBadge(
                label: statusLabel,
                backgroundColor: statusColor.withValues(alpha: 0.12),
                textColor: statusColor,
                icon: statusIcon,
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            contestCode,
            style: AppTextStyles.caption(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppSpacing.md),
          if (isSubmitted && result != null) ...[
            Container(
              padding: const EdgeInsets.all(AppSpacing.sm),
              decoration: BoxDecoration(
                color: const Color(0xFFF0FDF4),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (result.id.isNotEmpty)
                    Text(
                      'Receipt: ${result.id}',
                      style: AppTextStyles.caption(color: const Color(0xFF166534)).copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  if (result.submittedAt != null)
                    Text(
                      'Submitted at ${_formatTime(result.submittedAt!)} · Directly collated',
                      style: AppTextStyles.caption(color: const Color(0xFF166534)),
                    ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.md),
            SizedBox(
              width: double.infinity,
              height: 44,
              child: OutlinedButton.icon(
                onPressed: onViewSubmission,
                icon: const Icon(Icons.visibility_outlined, size: 18),
                label: const Text('View Submission Details'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.primary,
                  side: const BorderSide(color: AppColors.primary),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                ),
              ),
            ),
          ] else if (isDraft) ...[
            const SizedBox(height: AppSpacing.sm),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFFEF3C7),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Draft saved on this device',
                    style: AppTextStyles.caption(color: const Color(0xFF92400E)).copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  if (result.submittedAt != null)
                    Text(
                      'Last saved at ${_formatTime(result.submittedAt!)}',
                      style: AppTextStyles.caption(color: const Color(0xFFB45309)),
                    ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.md),
            SizedBox(
              width: double.infinity,
              height: 44,
              child: FilledButton.icon(
                onPressed: () {
                  if (onResumeDraft != null && result.id.isNotEmpty) {
                    final parts = result.id.split('-');
                    final elecId = parts.length > 2 ? parts.sublist(2).join('-') : '';
                    onResumeDraft!(elecId);
                  } else {
                    onStartCollection();
                  }
                },
                icon: const Icon(Icons.edit_note_rounded, size: 18),
                label: const Text(
                  'RESUME SUBMISSION',
                  style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 0.5),
                ),
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFFD97706),
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                ),
              ),
            ),
          ] else ...[
            SizedBox(
              width: double.infinity,
              height: 44,
              child: FilledButton.icon(
                onPressed: onStartCollection,
                icon: const Icon(Icons.play_arrow_rounded, size: 18),
                label: const Text('Start Result Collection'),
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildContestPlaceholderCard({
    required String title,
    required String subtitle,
    required String statusLabel,
    required Color statusColor,
    required String description,
  }) {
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
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                title,
                style: AppTextStyles.sectionTitle().copyWith(fontSize: 16),
              ),
              StatusBadge(
                label: statusLabel,
                backgroundColor: statusColor.withValues(alpha: 0.12),
                textColor: statusColor,
                icon: Icons.hourglass_empty_rounded,
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            subtitle,
            style: AppTextStyles.caption(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppSpacing.sm),
          Text(
            description,
            style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
          ),
        ],
      ),
    );
  }

  Widget _buildPendingDraftCard(ResultSubmissionDraft draft) {
    final contestTitle = _formatContestName(draft.electionId);
    final figures = draft.figures;

    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: AppBorderRadius.card,
        border: Border.all(
          color: const Color(0xFFFDE68A),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFFD97706).withValues(alpha: 0.06),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  contestTitle,
                  style: AppTextStyles.sectionTitle().copyWith(fontSize: 16),
                ),
              ),
              const StatusBadge(
                label: 'Draft Saved',
                backgroundColor: Color(0xFFFEF3C7),
                textColor: Color(0xFFD97706),
                icon: Icons.edit_note_rounded,
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            'Contest ID: ${draft.electionId}',
            style: AppTextStyles.caption(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppSpacing.md),

          // Draft Summary Box
          Container(
            padding: const EdgeInsets.all(AppSpacing.sm),
            decoration: BoxDecoration(
              color: const Color(0xFFFFFBEB),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: const Color(0xFFFEF3C7)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Accredited: ${figures.accreditedVoters > 0 ? figures.accreditedVoters : "Not entered"}',
                      style: AppTextStyles.caption(color: const Color(0xFF92400E)).copyWith(fontWeight: FontWeight.w600),
                    ),
                    Text(
                      'Valid Votes: ${figures.totalValidVotes}',
                      style: AppTextStyles.caption(color: const Color(0xFF92400E)).copyWith(fontWeight: FontWeight.w600),
                    ),
                    Text(
                      'Total Cast: ${figures.totalVotesCast}',
                      style: AppTextStyles.caption(color: const Color(0xFF92400E)).copyWith(fontWeight: FontWeight.w600),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    _buildMiniBadge(
                      icon: draft.hasPhoto ? Icons.check_circle : Icons.radio_button_unchecked,
                      label: draft.hasPhoto ? 'Photo Ready' : 'Photo Pending',
                      isComplete: draft.hasPhoto,
                    ),
                    const SizedBox(width: 12),
                    _buildMiniBadge(
                      icon: draft.hasVideo ? Icons.check_circle : Icons.radio_button_unchecked,
                      label: draft.hasVideo ? 'Video Ready' : 'Video Pending',
                      isComplete: draft.hasVideo,
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  'Last updated ${_formatTime(draft.deviceTimestamp)} · Local draft',
                  style: AppTextStyles.caption(color: const Color(0xFFB45309)),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppSpacing.md),

          SizedBox(
            width: double.infinity,
            height: 44,
            child: FilledButton.icon(
              onPressed: () {
                if (onResumeDraft != null) {
                  onResumeDraft!(draft.electionId);
                } else {
                  onStartCollection();
                }
              },
              icon: const Icon(Icons.edit_note_rounded, size: 18),
              label: const Text(
                'RESUME SUBMISSION',
                style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 0.5),
              ),
              style: FilledButton.styleFrom(
                backgroundColor: const Color(0xFFD97706),
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _formatContestName(String electionId) {
    final lower = electionId.toLowerCase();
    if (lower.contains('pres')) return 'Presidential Election 2027';
    if (lower.contains('sen')) return 'Senatorial Election 2027';
    if (lower.contains('hor') || lower.contains('rep')) return 'House of Representatives 2027';
    if (lower.contains('gov')) return 'Governorship Election 2027';
    return electionId;
  }

  Widget _buildMiniBadge({
    required IconData icon,
    required String label,
    required bool isComplete,
  }) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(
          icon,
          size: 13,
          color: isComplete ? const Color(0xFF16A34A) : AppColors.textSecondary,
        ),
        const SizedBox(width: 3),
        Text(
          label,
          style: TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w500,
            color: isComplete ? const Color(0xFF166534) : AppColors.textSecondary,
          ),
        ),
      ],
    );
  }

  String _formatTime(DateTime dt) {
    final hour = dt.hour > 12 ? dt.hour - 12 : (dt.hour == 0 ? 12 : dt.hour);
    final period = dt.hour >= 12 ? 'PM' : 'AM';
    final minute = dt.minute.toString().padLeft(2, '0');
    return '${dt.day}/${dt.month}/${dt.year} $hour:$minute $period';
  }
}
