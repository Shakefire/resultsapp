// lib/features/result_submission/presentation/screens/location_verification_screen.dart
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_border_radius.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../../authentication/presentation/widgets/primary_button.dart';
import '../../controllers/result_submission_controller.dart';
import '../widgets/step_progress_indicator.dart';

/// Step 4: Location & Timestamp Verification (Section 3, 4, 26 & 27).
class LocationVerificationScreen extends StatefulWidget {
  const LocationVerificationScreen({
    super.key,
    required this.controller,
    required this.onNextStep,
  });

  final ResultSubmissionController controller;
  final VoidCallback onNextStep;

  @override
  State<LocationVerificationScreen> createState() =>
      _LocationVerificationScreenState();
}

class _LocationVerificationScreenState extends State<LocationVerificationScreen> {
  @override
  void initState() {
    super.initState();
    if (widget.controller.location == null) {
      widget.controller.refreshCurrentLocation();
    }
  }

  @override
  Widget build(BuildContext context) {
    final location = widget.controller.location;
    final timestamp = widget.controller.draft.deviceTimestamp;
    final isAcquiring = widget.controller.isProcessing;

    final bool hasLowAccuracy =
        location != null && location.accuracyMeters > 25.0;

    final isVerified = location != null && !isAcquiring;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text('Location Verification', style: AppTextStyles.sectionTitle()),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ),
      body: SafeArea(
        child: Column(
          children: [
            const StepProgressIndicator(
              currentStep: 4,
              stepTitle: 'Step 4 of 5 · Station Location',
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(AppSpacing.horizontalPaddingLarge),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    const SizedBox(height: AppSpacing.md),

                    // Main Verification Status Card
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.xl),
                      decoration: BoxDecoration(
                        color: AppColors.surface,
                        borderRadius: AppBorderRadius.card,
                        border: Border.all(
                          color: isVerified
                              ? const Color(0xFF86EFAC)
                              : (hasLowAccuracy ? AppColors.warning : AppColors.border),
                          width: 1.5,
                        ),
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 72,
                            height: 72,
                            decoration: BoxDecoration(
                              color: isVerified
                                  ? const Color(0xFFDCFCE7)
                                  : (isAcquiring ? AppColors.primaryLight : const Color(0xFFFEF3C7)),
                              shape: BoxShape.circle,
                            ),
                            child: isAcquiring
                                ? const Center(
                                    child: SizedBox(
                                      width: 32,
                                      height: 32,
                                      child: CircularProgressIndicator(
                                        color: AppColors.primary,
                                        strokeWidth: 3,
                                      ),
                                    ),
                                  )
                                : Icon(
                                    isVerified ? Icons.check_circle_rounded : Icons.location_searching_rounded,
                                    color: isVerified ? const Color(0xFF16A34A) : const Color(0xFFD97706),
                                    size: 42,
                                  ),
                          ),
                          const SizedBox(height: AppSpacing.lg),
                          Text(
                            isVerified
                                ? 'Location Verified'
                                : (isAcquiring ? 'Checking Station Location...' : 'Location Could Not Be Verified'),
                            style: AppTextStyles.sectionTitle().copyWith(
                              fontSize: 20,
                              color: isVerified ? const Color(0xFF15803D) : AppColors.textPrimary,
                            ),
                            textAlign: TextAlign.center,
                          ),
                          const SizedBox(height: AppSpacing.sm),
                          Text(
                            isVerified
                                ? 'You are within your assigned polling station area.'
                                : 'Move closer to your designated polling unit and try again.',
                            style: AppTextStyles.body(color: AppColors.textSecondary),
                            textAlign: TextAlign.center,
                          ),
                          const SizedBox(height: AppSpacing.lg),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                            decoration: BoxDecoration(
                              color: AppColors.background,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: AppColors.border),
                            ),
                            child: Text(
                              'Polling Unit: ${widget.controller.pollingUnitId}',
                              style: AppTextStyles.bodySmall().copyWith(
                                fontWeight: FontWeight.bold,
                                color: AppColors.primary,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),

                    const SizedBox(height: AppSpacing.lg),

                    // Refresh Button
                    SizedBox(
                      width: double.infinity,
                      child: OutlinedButton.icon(
                        onPressed: isAcquiring
                            ? null
                            : () => widget.controller.refreshCurrentLocation(),
                        icon: const Icon(Icons.refresh_rounded, size: 18),
                        label: Text(
                          isAcquiring ? 'Checking Location...' : 'Check Location Again',
                          style: AppTextStyles.buttonText(color: AppColors.primary),
                        ),
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size(double.infinity, 48),
                          shape: const RoundedRectangleBorder(
                            borderRadius: AppBorderRadius.button,
                          ),
                        ),
                      ),
                    ),

                    const SizedBox(height: AppSpacing.lg),

                    // Technical Diagnostics Collapsible (Admin / Supervisor mode)
                    Theme(
                      data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
                      child: ExpansionTile(
                        title: Text(
                          'View Technical Details (Admin / Support)',
                          style: AppTextStyles.caption(color: AppColors.textSecondary).copyWith(
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        leading: const Icon(Icons.tune_rounded, size: 18, color: AppColors.textSecondary),
                        children: [
                          Container(
                            padding: const EdgeInsets.all(AppSpacing.md),
                            decoration: BoxDecoration(
                              color: AppColors.surface,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: AppColors.border),
                            ),
                            child: Column(
                              children: [
                                if (location != null) ...[
                                  _CoordRow(label: 'Latitude', value: location.latitudeFormatted),
                                  const SizedBox(height: 6),
                                  _CoordRow(label: 'Longitude', value: location.longitudeFormatted),
                                  const SizedBox(height: 6),
                                  _CoordRow(label: 'Accuracy Radius', value: location.accuracyFormatted, highlight: true),
                                  const SizedBox(height: 6),
                                  _CoordRow(label: 'Mock Detection', value: location.isMock ? 'Detected (Flagged)' : 'Passed (Normal)'),
                                ] else ...[
                                  const Text('No GPS telemetry locked yet.', style: TextStyle(fontSize: 12)),
                                ],
                                const Divider(height: 16),
                                _CoordRow(
                                  label: 'Device Time',
                                  value: DateFormat('HH:mm:ss').format(timestamp),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),

                    const SizedBox(height: AppSpacing.xl),

                    PrimaryButton(
                      label: 'CONTINUE TO REVIEW',
                      enabled: isVerified,
                      onPressed: widget.onNextStep,
                    ),

                    const SizedBox(height: AppSpacing.xl),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CoordRow extends StatelessWidget {
  const _CoordRow({
    required this.label,
    required this.value,
    this.highlight = false,
  });

  final String label;
  final String value;
  final bool highlight;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: AppTextStyles.bodySmall(color: AppColors.textSecondary)),
        Text(
          value,
          style: TextStyle(
            color: highlight ? AppColors.primary : AppColors.textPrimary,
            fontWeight: FontWeight.w600,
            fontSize: 14,
            fontFamily: 'monospace',
          ),
        ),
      ],
    );
  }
}
