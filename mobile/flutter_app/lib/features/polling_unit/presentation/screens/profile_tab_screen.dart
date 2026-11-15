// lib/features/polling_unit/presentation/screens/profile_tab_screen.dart
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_border_radius.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../../../core/constants/route_names.dart';
import '../../../authentication/controllers/auth_controller.dart';
import '../../../authentication/presentation/widgets/primary_button.dart';
import '../../controllers/polling_unit_dashboard_controller.dart';

/// Screen 14: Polling Officer Profile Screen
/// Displays authenticated staff credentials, assignment details, settings, and working logout.
class ProfileTabScreen extends StatelessWidget {
  const ProfileTabScreen({
    super.key,
    required this.authController,
    required this.dashboardController,
  });

  final AuthController authController;
  final PollingUnitDashboardController dashboardController;

  Future<void> _onLogout(BuildContext context) async {
    await authController.logout();
    if (!context.mounted) return;
    Navigator.of(context).pushNamedAndRemoveUntil(RouteNames.login, (r) => false);
  }

  void _showHelpAndSupportModal(BuildContext context) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        return Container(
          decoration: const BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
          ),
          padding: const EdgeInsets.all(AppSpacing.horizontalPaddingLarge),
          child: Column(
            mainAxisSize: MainAxisSize.min,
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
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: AppColors.primary.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: const Icon(Icons.support_agent_rounded, color: AppColors.primary, size: 24),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Help & Election Support',
                          style: AppTextStyles.sectionTitle().copyWith(fontSize: 17),
                        ),
                        Text(
                          'Dedicated INEC field assistance desk',
                          style: AppTextStyles.caption(color: AppColors.textSecondary),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.lg),
              _buildSupportTile(
                icon: Icons.phone_in_talk_rounded,
                title: 'Collation Desk Hotline',
                subtitle: '0700-COLLATE (0700-2655283)',
                caption: 'Toll-free · 6:00 AM – 10:00 PM WAT',
              ),
              const Divider(height: 16),
              _buildSupportTile(
                icon: Icons.phone_android_rounded,
                title: 'State Operational Line',
                subtitle: '+234 1 800 4632',
                caption: 'Direct Lagos State Field Operations',
              ),
              const Divider(height: 16),
              _buildSupportTile(
                icon: Icons.mail_outline_rounded,
                title: 'Operations Email Desk',
                subtitle: 'support@inecnigeria.org',
                caption: 'Priority technical support for field officers',
              ),
              const Divider(height: 16),
              _buildSupportTile(
                icon: Icons.supervisor_account_rounded,
                title: 'Ward Supervisory Collation Officer',
                subtitle: 'Ward A (Isale Odo) Collation Center',
                caption: 'On-site supervisor for physical return',
              ),
              const SizedBox(height: AppSpacing.xl),
              SizedBox(
                width: double.infinity,
                child: PrimaryButton(
                  label: 'CLOSE',
                  onPressed: () => Navigator.of(ctx).pop(),
                ),
              ),
              const SizedBox(height: AppSpacing.md),
            ],
          ),
        );
      },
    );
  }

  Widget _buildSupportTile({
    required IconData icon,
    required String title,
    required String subtitle,
    required String caption,
  }) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, color: AppColors.primary, size: 22),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: AppTextStyles.body().copyWith(fontWeight: FontWeight.w600, fontSize: 14),
              ),
              const SizedBox(height: 2),
              Text(
                subtitle,
                style: AppTextStyles.body().copyWith(
                  fontWeight: FontWeight.w700,
                  color: AppColors.primary,
                  fontSize: 14,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                caption,
                style: AppTextStyles.caption(color: AppColors.textSecondary),
              ),
            ],
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = authController.currentUser;
    final assignment = dashboardController.assignment;

    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.horizontalPaddingLarge,
        vertical: AppSpacing.lg,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Staff Profile', style: AppTextStyles.screenTitle()),
          const SizedBox(height: AppSpacing.xs),
          Text(
            'Official accreditation credentials and assigned polling station.',
            style: AppTextStyles.subtitle(),
          ),

          const SizedBox(height: AppSpacing.lg),

          // User info card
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
                  children: [
                    Container(
                      width: 48,
                      height: 48,
                      decoration: const BoxDecoration(
                        color: AppColors.primaryLight,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.person_rounded,
                        color: AppColors.primary,
                        size: 26,
                      ),
                    ),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            user?.fullName ?? 'Kabir Muhammad Hassan',
                            style: AppTextStyles.sectionTitle().copyWith(fontSize: 17),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Presiding Officer · ${user?.userId ?? "PU-0047"}',
                            style: AppTextStyles.caption(color: AppColors.textSecondary),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AppSpacing.md),
                const Divider(color: AppColors.border),
                const SizedBox(height: AppSpacing.md),
                _ProfileRow(label: 'Role', value: 'Polling Unit Staff'),
                const SizedBox(height: AppSpacing.sm),
                _ProfileRow(
                  label: 'Assigned PU',
                  value: assignment?.pollingUnitId ?? 'PU 0047',
                ),
                const SizedBox(height: AppSpacing.sm),
                _ProfileRow(
                  label: 'Station',
                  value: assignment?.pollingUnitName ?? 'Gwarinpa Primary School',
                ),
                const SizedBox(height: AppSpacing.sm),
                _ProfileRow(
                  label: 'Ward & LGA',
                  value: assignment?.wardAndLga ?? 'Ward 03 · AMAC',
                ),
                const SizedBox(height: AppSpacing.sm),
                _ProfileRow(
                  label: 'State',
                  value: assignment?.state ?? 'FCT',
                ),
              ],
            ),
          ),

          const SizedBox(height: AppSpacing.lg),

          // Settings & Directives Section
          Text(
            'ACCOUNT & SECURITY',
            style: AppTextStyles.caption(color: AppColors.textSecondary).copyWith(
              fontWeight: FontWeight.bold,
              letterSpacing: 0.8,
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          Material(
            color: AppColors.surface,
            borderRadius: AppBorderRadius.card,
            clipBehavior: Clip.antiAlias,
            child: Container(
              decoration: BoxDecoration(
                borderRadius: AppBorderRadius.card,
                border: Border.all(color: AppColors.border),
              ),
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(Icons.lock_reset_rounded, color: AppColors.primary),
                    title: Text('Change Password', style: AppTextStyles.body()),
                    trailing: const Icon(Icons.chevron_right_rounded, color: AppColors.textSecondary),
                    onTap: () => Navigator.of(context).pushNamed(RouteNames.resetPassword),
                  ),
                  const Divider(height: 1, color: AppColors.border),
                  ListTile(
                    leading: const Icon(Icons.help_outline_rounded, color: AppColors.primary),
                    title: Text('Help & Election Support', style: AppTextStyles.body()),
                    trailing: const Icon(Icons.chevron_right_rounded, color: AppColors.textSecondary),
                    onTap: () => _showHelpAndSupportModal(context),
                  ),
                ],
              ),
            ),
          ),

          const SizedBox(height: AppSpacing.xl),

          // Logout Button
          SizedBox(
            width: double.infinity,
            height: AppSpacing.buttonHeight,
            child: OutlinedButton.icon(
              onPressed: () => _onLogout(context),
              icon: const Icon(Icons.logout_rounded, color: AppColors.error, size: 18),
              label: Text(
                'LOGOUT',
                style: AppTextStyles.buttonText(color: AppColors.error),
              ),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.error,
                side: const BorderSide(color: AppColors.error, width: 1.5),
                shape: const RoundedRectangleBorder(
                  borderRadius: AppBorderRadius.button,
                ),
              ),
            ),
          ),

          const SizedBox(height: AppSpacing.xxl),
        ],
      ),
    );
  }
}

class _ProfileRow extends StatelessWidget {
  const _ProfileRow({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: AppTextStyles.bodySmall(color: AppColors.textSecondary)),
        Flexible(
          child: Text(
            value,
            textAlign: TextAlign.right,
            style: AppTextStyles.body(color: AppColors.textPrimary).copyWith(
              fontWeight: FontWeight.w500,
            ),
          ),
        ),
      ],
    );
  }
}
