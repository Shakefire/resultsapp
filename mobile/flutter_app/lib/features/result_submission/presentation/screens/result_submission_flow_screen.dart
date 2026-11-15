// lib/features/result_submission/presentation/screens/result_submission_flow_screen.dart
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_border_radius.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../../authentication/presentation/widgets/primary_button.dart';
import '../../../polling_unit/presentation/widgets/field_components.dart';
import '../../controllers/result_submission_controller.dart';
import 'result_figures_screen.dart';
import 'capture_result_form_screen.dart';
import 'declaration_video_screen.dart';
import 'review_submission_screen.dart';
import '../../services/device_location_service.dart';

/// Master workflow coordinator screen hosting the 5-step evidence capture flow (Section 1).
class ResultSubmissionFlowScreen extends StatefulWidget {
  const ResultSubmissionFlowScreen({
    super.key,
    required this.pollingUnitId,
    this.electionId,
    this.controller,
    this.onSubmitted,
  });

  final String pollingUnitId;
  final String? electionId;
  final ResultSubmissionController? controller;
  final VoidCallback? onSubmitted;

  @override
  State<ResultSubmissionFlowScreen> createState() =>
      _ResultSubmissionFlowScreenState();
}

class _ResultSubmissionFlowScreenState
    extends State<ResultSubmissionFlowScreen> {
  late final ResultSubmissionController _controller;

  @override
  void initState() {
    super.initState();
    _controller = widget.controller ??
        ResultSubmissionController(
          pollingUnitId: widget.pollingUnitId,
          electionId: widget.electionId ?? '',
        );
    _controller.initialize(widget.electionId);
    DeviceLocationService.warmUpPermissionsAndLocation();
  }

  @override
  void dispose() {
    if (widget.controller == null) {
      _controller.dispose();
    }
    super.dispose();
  }

  void _onStepCompleted(int currentStep) {
    if (currentStep < 4) {
      _controller.setStep(currentStep + 1);
    }
  }

  void _onSubmissionCompleted() {
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => _SubmissionSuccessDialog(
        confirmationCode: _controller.draft.serverConfirmationCode ?? 'INEC-CONFIRMED',
        pollingUnitId: widget.pollingUnitId,
        onDone: () {
          Navigator.of(ctx).pop(); // dismiss dialog
          Navigator.of(context).pop(); // return to dashboard
          widget.onSubmitted?.call();
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        if (!_controller.isInitialized) {
          return const Scaffold(
            backgroundColor: AppColors.background,
            body: Center(
              child: CircularProgressIndicator(color: AppColors.primary),
            ),
          );
        }

        if (_controller.configurationError != null) {
          return Scaffold(
            backgroundColor: AppColors.background,
            appBar: AppBar(title: Text('Result submission', style: AppTextStyles.sectionTitle())),
            body: Center(child: Padding(
              padding: const EdgeInsets.all(AppSpacing.xl),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                const Icon(Icons.event_busy_outlined, size: 44, color: AppColors.warning),
                const SizedBox(height: AppSpacing.md),
                Text(_controller.configurationError!, textAlign: TextAlign.center, style: AppTextStyles.body()),
                const SizedBox(height: AppSpacing.lg),
                OutlinedButton.icon(onPressed: () => Navigator.pop(context), icon: const Icon(Icons.arrow_back), label: const Text('Return to dashboard')),
              ]),
            )),
          );
        }

        if (_controller.mustSelectElection) {
          return _ElectionSelectionScreen(
            controller: _controller,
            onElectionSelected: _controller.closeElectionPicker,
          );
        }

        switch (_controller.currentStep) {
          case 1:
            return ResultFiguresScreen(
              controller: _controller,
              onNextStep: () => _onStepCompleted(1),
            );
          case 2:
            return CaptureResultFormScreen(
              controller: _controller,
              onNextStep: () => _onStepCompleted(2),
            );
          case 3:
            return DeclarationVideoScreen(
              controller: _controller,
              onNextStep: () => _onStepCompleted(3),
            );
          case 4:
          default:
            return ReviewSubmissionScreen(
              controller: _controller,
              onNavigateToStep: (step) => _controller.setStep(step),
              onSubmissionCompleted: _onSubmissionCompleted,
            );
        }
      },
    );
  }
}

class _SubmissionSuccessDialog extends StatelessWidget {
  const _SubmissionSuccessDialog({
    required this.confirmationCode,
    required this.pollingUnitId,
    required this.onDone,
  });

  final String confirmationCode;
  final String pollingUnitId;
  final VoidCallback onDone;

  @override
  Widget build(BuildContext context) {
    final nowFormatted = DateFormat('dd MMM yyyy · hh:mm a').format(DateTime.now());

    return AlertDialog(
      shape: const RoundedRectangleBorder(borderRadius: AppBorderRadius.card),
      backgroundColor: AppColors.surface,
      contentPadding: const EdgeInsets.all(AppSpacing.xxl),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 64,
            height: 64,
            decoration: const BoxDecoration(
              color: AppColors.successLight,
              shape: BoxShape.circle,
            ),
            child: const Icon(Icons.check_circle_rounded, color: AppColors.success, size: 40),
          ),
          const SizedBox(height: AppSpacing.lg),
          Text(
            'Results Submitted Successfully',
            style: AppTextStyles.sectionTitle().copyWith(fontSize: 18),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: AppSpacing.xs),
          Text(
            'Your polling unit results and evidence have been recorded and locked for official collation.',
            style: AppTextStyles.bodySmall(),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: AppSpacing.lg),
          ReferenceNumberCard(
            receiptCode: confirmationCode,
            stationCode: 'PU $pollingUnitId',
            submittedAtText: nowFormatted,
          ),
          const SizedBox(height: AppSpacing.xxl),
          PrimaryButton(
            label: 'RETURN TO DASHBOARD',
            onPressed: onDone,
          ),
        ],
      ),
    );
  }
}

class _ElectionSelectionScreen extends StatelessWidget {
  const _ElectionSelectionScreen({
    required this.controller,
    required this.onElectionSelected,
  });

  final ResultSubmissionController controller;
  final VoidCallback onElectionSelected;

  @override
  Widget build(BuildContext context) {
    final elections = controller.openElections;
    final selectedCode = controller.electionId;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text('Select Election', style: AppTextStyles.sectionTitle()),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.horizontalPaddingLarge),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Select Active Election', style: AppTextStyles.screenTitle()),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Multiple elections are currently active. Choose the election you are recording results for:',
                style: AppTextStyles.subtitle(),
              ),
              const SizedBox(height: AppSpacing.xl),
              Expanded(
                child: ListView.builder(
                  itemCount: elections.length,
                  itemBuilder: (ctx, index) {
                    final item = elections[index];
                    final code = (item['election_code'] ?? item['id'] ?? '') as String;
                    final name = (item['name'] ?? code) as String;
                    final isSelected = code == selectedCode || item['id'] == selectedCode;

                    return Card(
                      color: isSelected
                          ? AppColors.primary.withValues(alpha: 0.05)
                          : AppColors.surface,
                      elevation: 0,
                      margin: const EdgeInsets.only(bottom: AppSpacing.md),
                      shape: RoundedRectangleBorder(
                        borderRadius: AppBorderRadius.card,
                        side: BorderSide(
                          color: isSelected ? AppColors.primary : AppColors.border,
                          width: isSelected ? 2 : 1,
                        ),
                      ),
                      child: InkWell(
                        borderRadius: AppBorderRadius.card,
                        onTap: () {
                          controller.selectElection(code);
                        },
                        child: Padding(
                          padding: const EdgeInsets.all(AppSpacing.lg),
                          child: Row(
                            children: [
                              Icon(
                                isSelected
                                    ? Icons.radio_button_checked
                                    : Icons.radio_button_unchecked,
                                color: isSelected ? AppColors.primary : AppColors.textSecondary,
                              ),
                              const SizedBox(width: AppSpacing.md),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      name,
                                      style: AppTextStyles.body().copyWith(
                                        fontWeight: FontWeight.bold,
                                        color: isSelected ? AppColors.primary : AppColors.textPrimary,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Row(
                                      children: [
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                          decoration: BoxDecoration(
                                            color: AppColors.success.withValues(alpha: 0.15),
                                            borderRadius: BorderRadius.circular(4),
                                          ),
                                          child: const Text(
                                            'ACTIVE',
                                            style: TextStyle(
                                              fontSize: 10,
                                              fontWeight: FontWeight.bold,
                                              color: AppColors.success,
                                            ),
                                          ),
                                        ),
                                        const SizedBox(width: 8),
                                        Text(
                                          code,
                                          style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
              const SizedBox(height: AppSpacing.md),
              PrimaryButton(
                label: 'CONTINUE TO RECORD FIGURES',
                onPressed: selectedCode.isNotEmpty ? onElectionSelected : null,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
