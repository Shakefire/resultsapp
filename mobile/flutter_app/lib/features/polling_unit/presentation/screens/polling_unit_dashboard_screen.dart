// lib/features/polling_unit/presentation/screens/polling_unit_dashboard_screen.dart
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_border_radius.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../../../core/constants/route_names.dart';
import '../../../authentication/controllers/auth_controller.dart';
import '../../../authentication/presentation/widgets/primary_button.dart';
import '../../controllers/polling_unit_dashboard_controller.dart';
import '../../models/result_submission.dart';
import '../../../result_submission/models/submission_state.dart';
import '../../../result_submission/services/device_location_service.dart';
import '../widgets/dashboard_header.dart';
import '../widgets/assignment_card.dart';
import '../widgets/result_status_card.dart';
import '../widgets/polling_unit_bottom_nav.dart';
import '../widgets/field_components.dart';
import 'submissions_history_screen.dart';
import 'profile_tab_screen.dart';

/// The official Polling Unit Staff Dashboard screen.
/// Implements the quiet, institutional, mobile-first operational workspace.
class PollingUnitDashboardScreen extends StatefulWidget {
  const PollingUnitDashboardScreen({
    super.key,
    required this.authController,
    this.dashboardController,
  });

  final AuthController authController;
  final PollingUnitDashboardController? dashboardController;

  @override
  State<PollingUnitDashboardScreen> createState() =>
      _PollingUnitDashboardScreenState();
}

class _PollingUnitDashboardScreenState extends State<PollingUnitDashboardScreen> {
  late final PollingUnitDashboardController _controller;

  @override
  void initState() {
    super.initState();
    _controller = widget.dashboardController ?? PollingUnitDashboardController();
    _controller.loadDashboard();
    DeviceLocationService.warmUpPermissionsAndLocation();
  }

  @override
  void dispose() {
    if (widget.dashboardController == null) {
      _controller.dispose();
    }
    super.dispose();
  }

  Future<void> _navigateToResultAction([String? electionId]) async {
    final result = _controller.result;
    if (result == null || !result.isSubmitted) {
      await Navigator.of(context).pushNamed(
        RouteNames.submitResult,
        arguments: electionId != null ? {'electionId': electionId} : null,
      );
    } else {
      await Navigator.of(context).pushNamed(RouteNames.submissionDetails);
    }
    if (mounted) {
      _controller.refresh();
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        return Scaffold(
          backgroundColor: AppColors.background,
          body: SafeArea(
            child: _buildBody(context),
          ),
          bottomNavigationBar: PollingUnitBottomNav(
            currentIndex: _controller.selectedTabIndex,
            onTap: _controller.setTabIndex,
          ),
        );
      },
    );
  }

  Widget _buildBody(BuildContext context) {
    if (_controller.isLoading) {
      return const _DashboardLoadingSkeleton();
    }

    if (_controller.hasError) {
      return _DashboardErrorView(
        errorMessage: _controller.errorMessage ?? 'Unable to load dashboard',
        onRetry: _controller.retry,
      );
    }

    switch (_controller.selectedTabIndex) {
      case 1:
        return _buildCollectionTab(context);
      case 2:
        return SubmissionsHistoryScreen(
          controller: _controller,
          onStartCollection: () => _navigateToResultAction(),
          onResumeDraft: (electionId) => _navigateToResultAction(electionId),
          onViewSubmission: () => _navigateToResultAction(),
        );
      case 3:
        return ProfileTabScreen(
          authController: widget.authController,
          dashboardController: _controller,
        );
      case 0:
      default:
        return _buildHomeOperationalTab(context);
    }
  }

  /// Dedicated Collection Tab (Screen 06 launcher / active contest workspace)
  Widget _buildCollectionTab(BuildContext context) {
    final assignment = _controller.assignment;
    final result = _controller.result;
    final isSubmitted = result != null && result.isSubmitted;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Text('Result Collection', style: AppTextStyles.sectionTitle().copyWith(fontSize: 18)),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            onPressed: _controller.refresh,
            tooltip: 'Refresh',
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _controller.refresh,
        color: AppColors.primary,
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.md),
          children: [
            if (assignment != null)
              PollingUnitCard(
                code: assignment.pollingUnitId,
                name: assignment.pollingUnitName,
                ward: assignment.ward,
                lga: assignment.lga,
                state: assignment.state,
              ),
            const SizedBox(height: AppSpacing.md),
            ElectionSummaryCard(
              electionName: 'Presidential Election 2027',
              statusLabel: isSubmitted
                  ? 'Submitted'
                  : (result?.status == ResultStatus.draft ? 'Draft Saved' : 'Active Collection'),
              statusColor: isSubmitted
                  ? AppColors.success
                  : (result?.status == ResultStatus.draft ? AppColors.warning : AppColors.primary),
              lastUpdated: isSubmitted
                  ? 'Official collation record locked'
                  : (result?.status == ResultStatus.draft
                      ? 'Draft saved on this device'
                      : 'Due today by 6:00 PM'),
            ),
            const SizedBox(height: AppSpacing.lg),
            Container(
              padding: const EdgeInsets.all(AppSpacing.md),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: AppBorderRadius.card,
                border: Border.all(color: AppColors.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Collection Checklist', style: AppTextStyles.sectionTitle().copyWith(fontSize: 15)),
                  const SizedBox(height: AppSpacing.sm),
                  _buildChecklistRow(
                    icon: Icons.check_circle_outline,
                    title: '1. Confirm Station Details',
                    subtitle: 'Verify assigned station code, ward, and contest.',
                    isDone: true,
                  ),
                  const Divider(height: 16),
                  _buildChecklistRow(
                    icon: Icons.format_list_numbered_rounded,
                    title: '2. Enter Form EC8A Figures',
                    subtitle: 'Input accredited voters, political party votes, and rejected ballots.',
                    isDone: isSubmitted || (result?.status == ResultStatus.draft && (result?.ballotsCast ?? 0) > 0),
                  ),
                  const Divider(height: 16),
                  _buildChecklistRow(
                    icon: Icons.camera_alt_outlined,
                    title: '3. Capture Evidence',
                    subtitle: 'Take clear photo of Form EC8A and record declaration video.',
                    isDone: isSubmitted,
                  ),
                  const Divider(height: 16),
                  _buildChecklistRow(
                    icon: Icons.send_rounded,
                    title: '4. Review & Submit',
                    subtitle: 'Confirm all figures match signed result sheet before transmit.',
                    isDone: isSubmitted,
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.xl),
            PrimaryActionButton(
              label: isSubmitted
                  ? 'VIEW SUBMISSION DETAILS'
                  : (result?.status == ResultStatus.draft
                      ? 'RESUME SUBMISSION'
                      : 'START RESULT COLLECTION'),
              icon: isSubmitted ? Icons.visibility_outlined : Icons.edit_note_rounded,
              onPressed: () => _navigateToResultAction(
                _controller.pendingDrafts.isNotEmpty ? _controller.pendingDrafts.first.electionId : null,
              ),
            ),
            const SizedBox(height: AppSpacing.xxl),
          ],
        ),
      ),
    );
  }

  Widget _buildChecklistRow({
    required IconData icon,
    required String title,
    required String subtitle,
    required bool isDone,
  }) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(
          isDone ? Icons.check_circle_rounded : icon,
          size: 20,
          color: isDone ? AppColors.success : AppColors.textSecondary,
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: AppTextStyles.body().copyWith(
                  fontWeight: FontWeight.w600,
                  fontSize: 14,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                subtitle,
                style: AppTextStyles.caption(color: AppColors.textSecondary),
              ),
            ],
          ),
        ),
      ],
    );
  }

  /// Primary operational home tab
  Widget _buildHomeOperationalTab(BuildContext context) {
    final screenWidth = MediaQuery.of(context).size.width;
    final hPadding = screenWidth < 390
        ? AppSpacing.horizontalPaddingSmall
        : AppSpacing.horizontalPaddingLarge;

    final user = widget.authController.currentUser;
    final userName = user?.fullName ?? 'Kabir Muhammad Hassan';
    final assignment = _controller.assignment;
    final result = _controller.result;

    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 600),
        child: RefreshIndicator(
          onRefresh: _controller.refresh,
          color: AppColors.primary,
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: EdgeInsets.symmetric(horizontal: hPadding),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SizedBox(height: AppSpacing.sm),

                // 1. Header (Dynamic Greeting, Profile shortcut)
                DashboardHeader(
                  userName: userName,
                  onMenuPressed: () => _controller.setTabIndex(3), // Navigate to Profile
                  onNotificationsPressed: () => _controller.setTabIndex(2), // Navigate to Submissions
                  unreadNotificationsCount: 0,
                ),

                // Institutional Connectivity & Sync Banner
                if (!_controller.isOnline || _controller.pendingSyncCount > 0 || _controller.isSyncing) ...[
                  const SizedBox(height: AppSpacing.sm),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      color: _controller.isOnline ? const Color(0xFFEFF6FF) : const Color(0xFFFEF3C7),
                      borderRadius: AppBorderRadius.card,
                      border: Border.all(
                        color: _controller.isOnline ? const Color(0xFFBFDBFE) : const Color(0xFFFDE68A),
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          _controller.isOnline ? Icons.sync_rounded : Icons.cloud_off_rounded,
                          size: 16,
                          color: _controller.isOnline ? const Color(0xFF1D4ED8) : const Color(0xFFB45309),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            _controller.isSyncing
                                ? (_controller.syncStatusMessage ?? 'Synchronizing records with server...')
                                : (!_controller.isOnline
                                    ? 'Offline Mode · Working locally. Results are saved securely on device.'
                                    : '${_controller.pendingSyncCount} draft(s) pending sync.'),
                            style: AppTextStyles.caption(
                              color: _controller.isOnline ? const Color(0xFF1E40AF) : const Color(0xFF92400E),
                            ).copyWith(fontWeight: FontWeight.w600, fontSize: 12),
                          ),
                        ),
                        if (_controller.isOnline && _controller.pendingSyncCount > 0 && !_controller.isSyncing)
                          TextButton(
                            onPressed: _controller.syncAllPending,
                            style: TextButton.styleFrom(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                              minimumSize: Size.zero,
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            ),
                            child: const Text('SYNC NOW', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 11, color: AppColors.primary)),
                          ),
                      ],
                    ),
                  ),
                ],

                const SizedBox(height: AppSpacing.xl),

                // 2. Assignment Information
                if (assignment != null) AssignmentCard(assignment: assignment),

                const SizedBox(height: AppSpacing.lg),

                // 3. Result Section - Dominant operational action
                if (result != null)
                  ResultStatusCard(
                    result: result,
                    onActionPressed: () => _navigateToResultAction(
                      _controller.pendingDrafts.isNotEmpty ? _controller.pendingDrafts.first.electionId : null,
                    ),
                  ),

                // If result is submitted but other pending drafts exist, or if multiple pending drafts exist:
                if (result != null && result.isSubmitted && _controller.pendingDrafts.isNotEmpty) ...[
                  const SizedBox(height: AppSpacing.lg),
                  Text(
                    'IN-PROGRESS LOCAL DRAFTS (${_controller.pendingDrafts.length})',
                    style: AppTextStyles.caption(color: const Color(0xFFB45309)).copyWith(
                      fontWeight: FontWeight.bold,
                      letterSpacing: 0.8,
                    ),
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  for (final draft in _controller.pendingDrafts) ...[
                    _buildHomeAdditionalDraftCard(draft),
                    const SizedBox(height: AppSpacing.sm),
                  ],
                ] else if (_controller.pendingDrafts.length > 1) ...[
                  const SizedBox(height: AppSpacing.lg),
                  Text(
                    'ADDITIONAL PENDING DRAFTS (${_controller.pendingDrafts.length - 1})',
                    style: AppTextStyles.caption(color: const Color(0xFFB45309)).copyWith(
                      fontWeight: FontWeight.bold,
                      letterSpacing: 0.8,
                    ),
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  for (int i = 1; i < _controller.pendingDrafts.length; i++) ...[
                    _buildHomeAdditionalDraftCard(_controller.pendingDrafts[i]),
                    const SizedBox(height: AppSpacing.sm),
                  ],
                ],

                const SizedBox(height: AppSpacing.xxxl),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildHomeAdditionalDraftCard(ResultSubmissionDraft draft) {
    final contestName = _formatContestName(draft.electionId);
    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: AppBorderRadius.card,
        border: Border.all(color: const Color(0xFFFDE68A), width: 1.5),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: const Color(0xFFFEF3C7),
              borderRadius: BorderRadius.circular(8),
            ),
            child: const Icon(Icons.edit_note_rounded, color: Color(0xFFD97706), size: 22),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  contestName,
                  style: AppTextStyles.body().copyWith(fontWeight: FontWeight.bold, fontSize: 14),
                ),
                Text(
                  'Draft saved · ${draft.figures.totalValidVotes} valid votes',
                  style: AppTextStyles.caption(color: AppColors.textSecondary),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          FilledButton(
            onPressed: () => _navigateToResultAction(draft.electionId),
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFFD97706),
              foregroundColor: Colors.white,
              visualDensity: VisualDensity.compact,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
            ),
            child: const Text('RESUME', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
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
}

/// Clean institutional skeleton / loading view.
class _DashboardLoadingSkeleton extends StatelessWidget {
  const _DashboardLoadingSkeleton();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 600),
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.horizontalPaddingLarge),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: AppSpacing.xl),
              Container(
                width: 140,
                height: 18,
                decoration: BoxDecoration(
                  color: AppColors.border.withValues(alpha: 0.6),
                  borderRadius: BorderRadius.circular(4),
                ),
              ),
              const SizedBox(height: AppSpacing.sm),
              Container(
                width: 220,
                height: 28,
                decoration: BoxDecoration(
                  color: AppColors.border.withValues(alpha: 0.8),
                  borderRadius: BorderRadius.circular(4),
                ),
              ),
              const SizedBox(height: AppSpacing.xxl),
              Expanded(
                child: Container(
                  width: double.infinity,
                  decoration: BoxDecoration(
                    color: AppColors.surface,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.border),
                  ),
                  child: const Center(
                    child: CircularProgressIndicator(color: AppColors.primary),
                  ),
                ),
              ),
              const SizedBox(height: AppSpacing.xl),
            ],
          ),
        ),
      ),
    );
  }
}

/// Robust error view with user-facing message and retry action.
class _DashboardErrorView extends StatelessWidget {
  const _DashboardErrorView({
    required this.errorMessage,
    required this.onRetry,
  });

  final String errorMessage;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 450),
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.horizontalPaddingLarge),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              const Icon(
                Icons.wifi_off_rounded,
                size: 56,
                color: AppColors.textSecondary,
              ),
              const SizedBox(height: AppSpacing.md),
              Text(
                'Connection Error',
                style: AppTextStyles.screenTitle(),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AppSpacing.sm),
              Text(
                errorMessage,
                style: AppTextStyles.body(color: AppColors.textSecondary),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: AppSpacing.xxl),
              SizedBox(
                width: double.infinity,
                child: PrimaryButton(
                  label: 'RETRY CONNECTION',
                  onPressed: onRetry,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
