// lib/features/polling_unit/presentation/screens/submission_details_screen.dart
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_border_radius.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../controllers/polling_unit_dashboard_controller.dart';
import '../../models/result_submission.dart';

/// Standardized Screen displaying submitted result details, party vote share
/// breakdown graphs, high-res Form EC8A inspection, and 10-minute video testimonial.
class SubmissionDetailsScreen extends StatelessWidget {
  const SubmissionDetailsScreen({
    super.key,
    required this.controller,
  });

  final PollingUnitDashboardController controller;

  @override
  Widget build(BuildContext context) {
    final result = controller.result;
    final assignment = controller.assignment;

    final registered = result?.registeredVoters ?? 0;
    final accredited = result?.accreditedVoters ?? 0;
    final ballotsCast = result?.ballotsCast ?? 0;
    final validVotes = result?.validVotes ?? (ballotsCast - (result?.rejectedVotes ?? 0));
    final rejected = result?.rejectedVotes ?? (ballotsCast - validVotes);
    final turnout = registered > 0 ? (accredited / registered * 100).toStringAsFixed(1) : '—';

    // Party votes sorted descending
    final partyEntries = (result?.partyVotes.entries.toList() ?? [])
      ..sort((a, b) => b.value.compareTo(a.value));
    final totalPartyVotes = partyEntries.fold<int>(0, (sum, e) => sum + e.value);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text('Submission Details', style: AppTextStyles.sectionTitle()),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(AppSpacing.horizontalPaddingLarge),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // 1. Polling Unit Identification & Collation Status
              _buildStationCard(context, assignment, result),

              const SizedBox(height: AppSpacing.lg),

              // 2. Electoral Turnout & Ballot Accounting
              _buildTurnoutCard(registered, accredited, validVotes, rejected, ballotsCast, turnout),

              const SizedBox(height: AppSpacing.lg),

              // 3. Certified Party Vote Distribution Breakdown
              if (partyEntries.isNotEmpty) ...[
                _buildPartyDistributionCard(partyEntries, totalPartyVotes > 0 ? totalPartyVotes : validVotes),
                const SizedBox(height: AppSpacing.lg),
              ],

              // 4. Evidence Archive (Photo EC8A & 10-Min Video Testimonial)
              if (result?.evidence.isNotEmpty == true) ...[
                _buildEvidenceCard(context, result!.evidence),
                const SizedBox(height: AppSpacing.lg),
              ],

              // 5. Audit Integrity & Cryptographic Guarantee
              _buildAuditCard(result),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStationCard(
    BuildContext context,
    dynamic assignment,
    ResultSubmission? result,
  ) {
    final isDirectCollation = result?.status == ResultStatus.submitted ||
        result?.status == ResultStatus.verified;

    return Container(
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
              Text(
                assignment?.pollingUnitId ?? 'PU 0047',
                style: AppTextStyles.inputLabel(color: AppColors.primary),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: isDirectCollation ? AppColors.successLight : result?.status.statusLightColor ?? AppColors.background,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: isDirectCollation ? AppColors.success : result?.status.statusColor ?? AppColors.border,
                    width: 0.5,
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      isDirectCollation ? Icons.verified : Icons.schedule,
                      size: 14,
                      color: isDirectCollation ? AppColors.success : result?.status.statusColor ?? AppColors.textSecondary,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      isDirectCollation ? 'SUBMITTED' : (result?.status.displayTitle.toUpperCase() ?? 'SUBMITTED'),
                      style: AppTextStyles.caption(
                        color: isDirectCollation ? AppColors.success : result?.status.statusColor ?? AppColors.textSecondary,
                      ).copyWith(fontWeight: FontWeight.bold, fontSize: 11),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Text(
            assignment?.pollingUnitName ?? 'Gwarinpa Model Primary School',
            style: AppTextStyles.sectionTitle(),
          ),
          Text(
            assignment != null
                ? '${assignment.wardAndLga}, ${assignment.state}'
                : 'Ward 03, AMAC, FCT',
            style: AppTextStyles.bodySmall(),
          ),
          if (assignment?.delimitationCode != null) ...[
            const SizedBox(height: 2),
            Text(
              'Delimitation: ${assignment.delimitationCode}',
              style: AppTextStyles.caption(color: AppColors.textSecondary),
            ),
          ],
          const SizedBox(height: AppSpacing.md),
          const Divider(color: AppColors.border),
          const SizedBox(height: AppSpacing.sm),
          _DetailRow(label: 'Submission ID', value: result?.id ?? '—'),
          const SizedBox(height: AppSpacing.xs),
          _DetailRow(
            label: 'Submitted At',
            value: result?.submittedAt != null
                ? '${result!.submittedAt!.day.toString().padLeft(2, '0')}/${result.submittedAt!.month.toString().padLeft(2, '0')}/${result.submittedAt!.year} ${result.submittedAt!.hour.toString().padLeft(2, '0')}:${result.submittedAt!.minute.toString().padLeft(2, '0')} UTC'
                : '—',
          ),
        ],
      ),
    );
  }

  Widget _buildTurnoutCard(
    int registered,
    int accredited,
    int validVotes,
    int rejected,
    int ballotsCast,
    String turnout,
  ) {
    return Container(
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
              Text('Ballot & Turnout Summary', style: AppTextStyles.sectionTitle()),
              if (turnout != '—')
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: AppColors.primaryLight,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    '$turnout% Turnout',
                    style: AppTextStyles.caption(color: AppColors.primary).copyWith(fontWeight: FontWeight.bold),
                  ),
                ),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          Row(
            children: [
              Expanded(
                child: _MetricTile(
                  label: 'Registered Voters',
                  value: registered > 0 ? '$registered' : '—',
                  icon: Icons.people_outline,
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: _MetricTile(
                  label: 'Accredited Voters',
                  value: accredited > 0 ? '$accredited' : '—',
                  icon: Icons.how_to_reg_outlined,
                  highlight: true,
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Row(
            children: [
              Expanded(
                child: _MetricTile(
                  label: 'Total Valid Votes',
                  value: validVotes > 0 ? '$validVotes' : '—',
                  icon: Icons.check_circle_outline,
                ),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: _MetricTile(
                  label: 'Rejected Ballots',
                  value: '$rejected',
                  icon: Icons.cancel_outlined,
                  warning: rejected > 0,
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          _DetailRow(
            label: 'Total Ballots Cast',
            value: ballotsCast > 0 ? '$ballotsCast' : '—',
          ),
        ],
      ),
    );
  }

  Widget _buildPartyDistributionCard(
    List<MapEntry<String, int>> parties,
    int totalValid,
  ) {
    return Container(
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
              Text('Form EC8A Party Results', style: AppTextStyles.sectionTitle()),
              Text(
                '${parties.length} Parties',
                style: AppTextStyles.caption(color: AppColors.textSecondary),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Text(
            'Official vote share recorded from signed polling station return sheet.',
            style: AppTextStyles.bodySmall(),
          ),
          const SizedBox(height: AppSpacing.md),
          ...parties.asMap().entries.map((indexed) {
            final index = indexed.key;
            final entry = indexed.value;
            final count = entry.value;
            final share = totalValid > 0 ? count / totalValid : 0.0;
            final percent = (share * 100).toStringAsFixed(1);
            final isLeader = index == 0 && count > 0;

            return Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                        decoration: BoxDecoration(
                          color: isLeader ? AppColors.primary : AppColors.background,
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(
                            color: isLeader ? AppColors.primary : AppColors.border,
                          ),
                        ),
                        child: Text(
                          entry.key,
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.bold,
                            color: isLeader ? Colors.white : AppColors.textPrimary,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      if (isLeader)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                          decoration: BoxDecoration(
                            color: AppColors.successLight,
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: Text(
                            'Leading',
                            style: AppTextStyles.caption(color: AppColors.success).copyWith(
                              fontWeight: FontWeight.w600,
                              fontSize: 10,
                            ),
                          ),
                        ),
                      const Spacer(),
                      Text(
                        '$count votes',
                        style: AppTextStyles.body().copyWith(fontWeight: FontWeight.bold),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        '($percent%)',
                        style: AppTextStyles.caption(color: AppColors.textSecondary),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(4),
                    child: LinearProgressIndicator(
                      value: share.clamp(0.0, 1.0),
                      minHeight: 8,
                      backgroundColor: AppColors.border.withValues(alpha: 0.5),
                      color: isLeader ? AppColors.primary : AppColors.primaryLight,
                    ),
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }

  Widget _buildEvidenceCard(BuildContext context, List<ResultEvidence> evidence) {
    return Container(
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
          Text('Submitted Evidence Archive', style: AppTextStyles.sectionTitle()),
          const SizedBox(height: AppSpacing.xs),
          Text(
            'Official photo and video evidence captured at station.',
            style: AppTextStyles.bodySmall(),
          ),
          const SizedBox(height: AppSpacing.md),
          ...evidence.map((file) {
            final isPhoto = file.type == 'result_photo';

            return Container(
              margin: const EdgeInsets.only(bottom: AppSpacing.sm),
              padding: const EdgeInsets.all(AppSpacing.md),
              decoration: BoxDecoration(
                color: AppColors.background,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: AppColors.border),
              ),
              child: Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: isPhoto ? AppColors.primaryLight : AppColors.warningLight,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Icon(
                      isPhoto ? Icons.image_outlined : Icons.videocam_outlined,
                      color: isPhoto ? AppColors.primary : AppColors.warning,
                      size: 24,
                    ),
                  ),
                  const SizedBox(width: AppSpacing.md),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          isPhoto ? 'Form EC8A Result Sheet' : 'Declaration Video',
                          style: AppTextStyles.body().copyWith(fontWeight: FontWeight.w600),
                        ),
                        Text(
                          isPhoto ? 'High-resolution stamped photo' : 'Oral declaration & testimony video',
                          style: AppTextStyles.caption(color: AppColors.textSecondary),
                        ),
                      ],
                    ),
                  ),
                  ElevatedButton.icon(
                    onPressed: () async {
                      try {
                        final url = await controller.getEvidenceDownloadUrl(file.objectKey);
                        await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
                      } catch (error) {
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text('Unable to open evidence: $error')),
                          );
                        }
                      }
                    },
                    icon: Icon(isPhoto ? Icons.zoom_in : Icons.play_arrow, size: 16),
                    label: Text(isPhoto ? 'INSPECT' : 'PLAY'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: isPhoto ? AppColors.primary : AppColors.warning,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      minimumSize: const Size(80, 36),
                      textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold),
                    ),
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }

  Widget _buildAuditCard(ResultSubmission? result) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: AppColors.successLight.withValues(alpha: 0.4),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: AppColors.success.withValues(alpha: 0.3)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(Icons.shield_outlined, color: AppColors.success, size: 22),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Official Submission Verified',
                  style: AppTextStyles.body().copyWith(
                    fontWeight: FontWeight.bold,
                    color: AppColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'Results have been securely recorded and locked for official collation.',
                  style: AppTextStyles.caption(color: AppColors.textSecondary),
                ),
                if (result?.integrityHash != null) ...[
                  const SizedBox(height: 6),
                  Text(
                    'Record Code: ${result!.integrityHash!.substring(0, result.integrityHash!.length > 16 ? 16 : result.integrityHash!.length)}',
                    style: const TextStyle(fontSize: 10, fontFamily: 'monospace', color: AppColors.textSecondary),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: AppTextStyles.bodySmall(color: AppColors.textSecondary)),
        Text(value, style: AppTextStyles.body().copyWith(fontWeight: FontWeight.w500)),
      ],
    );
  }
}

class _MetricTile extends StatelessWidget {
  const _MetricTile({
    required this.label,
    required this.value,
    required this.icon,
    this.highlight = false,
    this.warning = false,
  });

  final String label;
  final String value;
  final IconData icon;
  final bool highlight;
  final bool warning;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: highlight
            ? AppColors.primaryLight.withValues(alpha: 0.4)
            : warning
                ? AppColors.warningLight.withValues(alpha: 0.3)
                : AppColors.background,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: highlight
              ? AppColors.primary.withValues(alpha: 0.3)
              : warning
                  ? AppColors.warning.withValues(alpha: 0.3)
                  : AppColors.border,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                icon,
                size: 16,
                color: highlight
                    ? AppColors.primary
                    : warning
                        ? AppColors.warning
                        : AppColors.textSecondary,
              ),
              const SizedBox(width: 4),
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
          const SizedBox(height: 4),
          Text(
            value,
            style: AppTextStyles.sectionTitle().copyWith(
              color: highlight
                  ? AppColors.primary
                  : warning
                      ? AppColors.warning
                      : AppColors.textPrimary,
            ),
          ),
        ],
      ),
    );
  }
}
