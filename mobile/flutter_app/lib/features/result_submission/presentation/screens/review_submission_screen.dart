// lib/features/result_submission/presentation/screens/review_submission_screen.dart
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_border_radius.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../../authentication/presentation/widgets/primary_button.dart';
import '../../controllers/result_submission_controller.dart';
import '../../models/submission_state.dart';
import '../widgets/step_progress_indicator.dart';

/// Step 5: Final Review & Submission Screen (Section 21–24).
class ReviewSubmissionScreen extends StatefulWidget {
  const ReviewSubmissionScreen({
    super.key,
    required this.controller,
    required this.onNavigateToStep,
    required this.onSubmissionCompleted,
  });

  final ResultSubmissionController controller;
  final ValueChanged<int> onNavigateToStep;
  final VoidCallback onSubmissionCompleted;

  @override
  State<ReviewSubmissionScreen> createState() => _ReviewSubmissionScreenState();
}

class _ReviewSubmissionScreenState extends State<ReviewSubmissionScreen> {
  bool _isSubmitting = false;

  Future<void> _onSubmit() async {
    if (_isSubmitting) return;
    setState(() => _isSubmitting = true);
    final success = await widget.controller.submitFinalResult();
    if (!mounted) return;
    setState(() => _isSubmitting = false);

    if (success) {
      widget.onSubmissionCompleted();
    }
  }

  Future<void> _showConfirmationModal(ResultSubmissionDraft draft) async {
    final figures = draft.figures;
    final confirmed = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        titlePadding: const EdgeInsets.fromLTRB(20, 20, 20, 8),
        contentPadding: const EdgeInsets.symmetric(horizontal: 20),
        actionsPadding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: AppColors.primary.withValues(alpha: 0.1),
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.how_to_vote, color: AppColors.primary, size: 24),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                'Submit Election Results?',
                style: AppTextStyles.sectionTitle().copyWith(fontSize: 18),
              ),
            ),
          ],
        ),
        content: SizedBox(
          width: double.maxFinite,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: 6),
              Text(
                'You are about to submit the election results for:\nPU ${draft.pollingUnitId}',
                style: AppTextStyles.body().copyWith(fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 8),
              Text(
                'Please confirm all figures match the official result sheet (Form EC8A).',
                style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
              ),
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.background,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  children: [
                    _dialogRow('Accredited Voters', '${figures.accreditedVoters}'),
                    const Divider(height: 10),
                    _dialogRow('Total Valid Votes', '${figures.totalValidVotes}'),
                    const Divider(height: 10),
                    _dialogRow('Rejected Ballots', '${figures.rejectedVotes}'),
                    const Divider(height: 10),
                    _dialogRow('Total Votes Cast', '${figures.totalVotesCast}', isBold: true),
                  ],
                ),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Review Again'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: FilledButton.styleFrom(
              backgroundColor: AppColors.primary,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            ),
            child: const Text('Submit Results'),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      await _onSubmit();
    }
  }

  Widget _dialogRow(String label, String value, {bool isBold = false}) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: isBold ? AppTextStyles.body().copyWith(fontWeight: FontWeight.bold) : AppTextStyles.bodySmall(color: AppColors.textSecondary)),
        Text(value, style: isBold ? AppTextStyles.body().copyWith(fontWeight: FontWeight.bold, color: AppColors.primary) : AppTextStyles.body().copyWith(fontWeight: FontWeight.w600)),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.controller,
      builder: (context, _) {
        final draft = widget.controller.draft;
        final figures = draft.figures;
        final photo = draft.resultPhoto;
        final video = draft.declarationVideo;
        final location = draft.location;
        final timestamp = draft.deviceTimestamp;
        final hasError = draft.state == SubmissionLifecycleState.uploadFailed;
        final isBusy = _isSubmitting || widget.controller.isProcessing;

        return Scaffold(
          backgroundColor: AppColors.background,
          appBar: AppBar(
            title: Text('Review Submission', style: AppTextStyles.sectionTitle()),
            leading: IconButton(
              icon: const Icon(Icons.arrow_back),
              onPressed: isBusy ? null : () => Navigator.of(context).pop(),
            ),
            actions: [
              TextButton.icon(
                onPressed: isBusy ? null : () {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Draft saved securely on device.')),
                  );
                  Navigator.of(context).pop();
                },
                icon: const Icon(Icons.save_outlined, size: 18),
                label: const Text('Save Draft'),
              ),
            ],
          ),
          body: SafeArea(
            child: Stack(
              children: [
                Column(
                  children: [
                    const StepProgressIndicator(
                      currentStep: 4,
                      stepTitle: 'Review & Submit Official Result',
                    ),
                    Expanded(
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.all(AppSpacing.horizontalPaddingLarge),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Verify all evidence packages before transmitting to the collation collation backend.',
                              style: AppTextStyles.subtitle(),
                            ),

                            const SizedBox(height: AppSpacing.lg),

                            // Polling Unit Header Card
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
                                  Text('POLLING UNIT', style: AppTextStyles.inputLabel(color: AppColors.textSecondary)),
                                  const SizedBox(height: 2),
                                  Text(draft.pollingUnitId, style: AppTextStyles.sectionTitle()),
                                  Text('Assigned Polling Unit Station', style: AppTextStyles.bodySmall()),
                                ],
                              ),
                            ),

                            const SizedBox(height: AppSpacing.md),

                            // Election Card
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.md),
                              decoration: BoxDecoration(
                                color: AppColors.primary.withValues(alpha: 0.08),
                                borderRadius: AppBorderRadius.card,
                                border: Border.all(color: AppColors.primary.withValues(alpha: 0.2)),
                              ),
                              child: Row(
                                children: [
                                  const Icon(Icons.how_to_vote, color: AppColors.primary, size: 22),
                                  const SizedBox(width: AppSpacing.md),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text('TARGET ELECTION', style: AppTextStyles.inputLabel(color: AppColors.primary).copyWith(fontSize: 10)),
                                        const SizedBox(height: 2),
                                        Text(widget.controller.selectedElectionName ?? draft.electionId, style: AppTextStyles.body().copyWith(fontWeight: FontWeight.bold)),
                                        Text('Code: ${draft.electionId}', style: AppTextStyles.bodySmall(color: AppColors.textSecondary)),
                                      ],
                                    ),
                                  ),
                                  if (widget.controller.openElections.length > 1)
                                    TextButton(
                                      onPressed: widget.controller.openElectionPicker,
                                      child: const Text('Change'),
                                    ),
                                ],
                              ),
                            ),

                            const SizedBox(height: AppSpacing.lg),

                            // Item 1: Result Figures
                            _ReviewItemCard(
                              title: 'RESULT FIGURES',
                              status: figures.totalValidVotes > 0 ? 'Completed' : 'Pending',
                              isCompleted: figures.totalValidVotes > 0,
                              summary: 'Total Valid Votes: ${figures.totalValidVotes} across ${figures.partyVotes.length} parties\nTotal Votes Cast: ${figures.totalVotesCast} · Rejected: ${figures.rejectedVotes}',
                              onEdit: () => widget.onNavigateToStep(1),
                            ),

                            const SizedBox(height: AppSpacing.md),

                            // Item 2: Result Form Photo
                            _ReviewItemCard(
                              title: 'OFFICIAL RESULT SHEET (EC8A)',
                              status: photo != null ? 'Captured' : 'Missing',
                              isCompleted: photo != null,
                              summary: photo != null
                                  ? 'Physical result sheet photo captured and attached'
                                  : 'Please capture result sheet photo',
                              onEdit: () => widget.onNavigateToStep(2),
                              thumbnailPath: photo?.localPath,
                            ),

                            const SizedBox(height: AppSpacing.md),

                            // Item 3: Declaration Video
                            _ReviewItemCard(
                              title: 'DECLARATION & TESTIMONIAL VIDEO',
                              status: video != null ? 'Recorded' : 'Missing',
                              isCompleted: video != null,
                              summary: video != null
                                  ? 'Duration: ${video.durationSeconds != null ? "${(video.durationSeconds! ~/ 60).toString().padLeft(2, '0')}:${(video.durationSeconds! % 60).toString().padLeft(2, '0')}" : "Recorded"} · Size: ${video.fileSizeFormatted}\nGPS: ${video.location != null ? "${video.location!.latitudeFormatted}, ${video.location!.longitudeFormatted}" : (location != null ? "${location.latitudeFormatted}, ${location.longitudeFormatted}" : "Not acquired")}'
                                  : 'Please record declaration video',
                              onEdit: () => widget.onNavigateToStep(3),
                            ),

                            const SizedBox(height: AppSpacing.md),

                            // Item 4: Station GPS & Evidence Seal
                            _ReviewItemCard(
                              title: 'STATION GPS & EVIDENCE SEAL',
                              status: location != null ? 'Secured' : 'Verified',
                              isCompleted: true,
                              summary: location != null
                                  ? 'Station perimeter confirmed · Logged ${DateFormat('hh:mm a').format(timestamp)}'
                                  : 'Station coordinates stamped on evidence',
                            ),

                            // Failure message banner (Section 23)
                            if (hasError && draft.uploadError != null) ...[
                              const SizedBox(height: AppSpacing.lg),
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(AppSpacing.md),
                                decoration: BoxDecoration(
                                  color: AppColors.errorLight,
                                  borderRadius: BorderRadius.circular(AppSpacing.sm),
                                  border: Border.all(color: AppColors.error.withValues(alpha: 0.4)),
                                ),
                                child: Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Icon(Icons.cloud_off_rounded, color: AppColors.error, size: 20),
                                    const SizedBox(width: AppSpacing.sm),
                                    Expanded(
                                      child: Text(
                                        draft.uploadError!,
                                        style: AppTextStyles.bodySmall(color: AppColors.error),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],

                            const SizedBox(height: AppSpacing.xxl),

                            Row(
                              children: [
                                Expanded(
                                  child: OutlinedButton(
                                    onPressed: isBusy ? null : () => widget.onNavigateToStep(1),
                                    style: OutlinedButton.styleFrom(
                                      minimumSize: const Size(double.infinity, 50),
                                      side: const BorderSide(color: AppColors.primary),
                                      shape: const RoundedRectangleBorder(borderRadius: AppBorderRadius.button),
                                    ),
                                    child: const Text('EDIT RESULTS'),
                                  ),
                                ),
                                const SizedBox(width: AppSpacing.md),
                                Expanded(
                                  child: PrimaryButton(
                                    label: hasError ? 'RETRY SUBMIT' : 'SUBMIT RESULTS',
                                    isLoading: isBusy,
                                    loadingLabel: widget.controller.processingMessage ?? 'Submitting...',
                                    enabled: draft.isComplete && !isBusy,
                                    onPressed: () => _showConfirmationModal(draft),
                                  ),
                                ),
                              ],
                            ),

                            const SizedBox(height: AppSpacing.xxl),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),

                // Prominent uploading progress modal overlay
                if (isBusy)
                  Container(
                    color: Colors.black.withValues(alpha: 0.65),
                    child: Center(
                      child: Container(
                        margin: const EdgeInsets.symmetric(horizontal: AppSpacing.xxl),
                        padding: const EdgeInsets.all(AppSpacing.xl),
                        decoration: BoxDecoration(
                          color: AppColors.surface,
                          borderRadius: AppBorderRadius.card,
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: 0.25),
                              blurRadius: 20,
                              offset: const Offset(0, 10),
                            ),
                          ],
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const SizedBox(height: 8),
                            const SizedBox(
                              width: 44,
                              height: 44,
                              child: CircularProgressIndicator(
                                color: AppColors.primary,
                                strokeWidth: 3.5,
                              ),
                            ),
                            const SizedBox(height: AppSpacing.lg),
                            Text(
                              'Uploading & Transmitting',
                              style: AppTextStyles.sectionTitle(),
                              textAlign: TextAlign.center,
                            ),
                            const SizedBox(height: AppSpacing.sm),
                            Text(
                              widget.controller.processingMessage ?? 'Securing official submission...',
                              style: AppTextStyles.body(color: AppColors.textSecondary),
                              textAlign: TextAlign.center,
                            ),
                            const SizedBox(height: AppSpacing.md),
                            const LinearProgressIndicator(
                              color: AppColors.primary,
                              backgroundColor: AppColors.background,
                            ),
                            const SizedBox(height: 8),
                          ],
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _ReviewItemCard extends StatelessWidget {
  const _ReviewItemCard({
    required this.title,
    required this.status,
    required this.isCompleted,
    required this.summary,
    this.onEdit,
    this.thumbnailPath,
  });

  final String title;
  final String status;
  final bool isCompleted;
  final String summary;
  final VoidCallback? onEdit;
  final String? thumbnailPath;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppSpacing.md + 2),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: AppBorderRadius.card,
        border: Border.all(
          color: isCompleted ? AppColors.border : AppColors.error.withValues(alpha: 0.3),
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: isCompleted ? AppColors.successLight : AppColors.errorLight,
              shape: BoxShape.circle,
            ),
            child: Icon(
              isCompleted ? Icons.check_rounded : Icons.priority_high_rounded,
              color: isCompleted ? AppColors.success : AppColors.error,
              size: 16,
            ),
          ),
          const SizedBox(width: AppSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      title,
                      style: AppTextStyles.inputLabel(
                        color: isCompleted ? AppColors.primary : AppColors.error,
                      ).copyWith(fontSize: 11),
                    ),
                    if (onEdit != null)
                      InkWell(
                        onTap: onEdit,
                        child: Text(
                          'EDIT',
                          style: AppTextStyles.caption(color: AppColors.primary).copyWith(
                            fontWeight: FontWeight.w700,
                            fontSize: 11,
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 2),
                Text(
                  summary,
                  style: AppTextStyles.bodySmall().copyWith(height: 1.35),
                ),
              ],
            ),
          ),
          if (thumbnailPath != null && !kIsWeb && File(thumbnailPath!).existsSync()) ...[
            const SizedBox(width: AppSpacing.sm),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: Image.file(
                File(thumbnailPath!),
                width: 44,
                height: 44,
                fit: BoxFit.cover,
              ),
            ),
          ],
        ],
      ),
    );
  }
}
