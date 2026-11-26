// mobile/flutter_app/lib/features/public/presentation/widgets/summary_stat_card.dart
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_text_styles.dart';

class SummaryStatCard extends StatelessWidget {
  const SummaryStatCard({
    super.key,
    required this.title,
    required this.value,
    this.subtitle,
    required this.icon,
    this.iconColor = AppColors.primary,
    this.accentColor,
    this.badgeText,
  });

  final String title;
  final String value;
  final String? subtitle;
  final IconData icon;
  final Color iconColor;
  final Color? accentColor;
  final String? badgeText;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.border, width: 1),
        boxShadow: const [
          BoxShadow(
            color: Color(0x06000000),
            offset: Offset(0, 2),
            blurRadius: 4,
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                title.toUpperCase(),
                style: AppTextStyles.caption(color: AppColors.textSecondary).copyWith(
                  fontWeight: FontWeight.w700,
                  letterSpacing: 0.5,
                ),
              ),
              Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(
                  color: (accentColor ?? iconColor).withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: Icon(icon, size: 16, color: accentColor ?? iconColor),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              Text(
                value,
                style: AppTextStyles.h3(color: AppColors.textPrimary).copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
              if (badgeText != null) ...[
                const SizedBox(width: 6),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: (accentColor ?? iconColor).withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text(
                    badgeText!,
                    style: AppTextStyles.caption(color: accentColor ?? iconColor).copyWith(
                      fontWeight: FontWeight.bold,
                      fontSize: 11,
                    ),
                  ),
                ),
              ],
            ],
          ),
          if (subtitle != null) ...[
            const SizedBox(height: 4),
            Text(
              subtitle!,
              style: AppTextStyles.caption(color: AppColors.textPlaceholder),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ],
      ),
    );
  }
}

class IReVSummaryGrid extends StatelessWidget {
  const IReVSummaryGrid({
    super.key,
    required this.totalPollingUnits,
    required this.submittedPollingUnits,
    required this.coveragePercentage,
    required this.isPublished,
    this.publishedAt,
    this.hasCorrections = false,
  });

  final int totalPollingUnits;
  final int submittedPollingUnits;
  final double coveragePercentage;
  final bool isPublished;
  final String? publishedAt;
  final bool hasCorrections;

  @override
  Widget build(BuildContext context) {
    final pendingCount = (totalPollingUnits - submittedPollingUnits).clamp(0, totalPollingUnits);
    final pendingPercentage = totalPollingUnits > 0
        ? (pendingCount / totalPollingUnits * 100).clamp(0.0, 100.0)
        : 0.0;

    return LayoutBuilder(
      builder: (context, constraints) {
        final isCompact = constraints.maxWidth < 600;
        final crossAxisCount = isCompact ? 2 : 4;
        final aspectRatio = isCompact ? 1.45 : 1.7;

        return GridView.count(
          crossAxisCount: crossAxisCount,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 12,
          crossAxisSpacing: 12,
          childAspectRatio: aspectRatio,
          children: [
            SummaryStatCard(
              title: 'Total Stations',
              value: _formatNumber(totalPollingUnits),
              subtitle: 'Delimited Polling Units',
              icon: Icons.how_to_vote_outlined,
              iconColor: AppColors.textPrimary,
            ),
            SummaryStatCard(
              title: 'Received / EC8A',
              value: _formatNumber(submittedPollingUnits),
              subtitle: '${coveragePercentage.toStringAsFixed(1)}% Completed',
              icon: Icons.check_circle_outline,
              iconColor: AppColors.primary,
              accentColor: AppColors.primary,
              badgeText: '${coveragePercentage.toStringAsFixed(1)}%',
            ),
            SummaryStatCard(
              title: 'Pending Stations',
              value: _formatNumber(pendingCount),
              subtitle: '${pendingPercentage.toStringAsFixed(1)}% Outstanding',
              icon: Icons.pending_actions_outlined,
              iconColor: AppColors.warning,
              accentColor: AppColors.warning,
              badgeText: '${pendingPercentage.toStringAsFixed(1)}%',
            ),
            SummaryStatCard(
              title: 'Publication',
              value: isPublished ? 'Official' : 'Draft',
              subtitle: hasCorrections ? 'Rule A Corrected' : (isPublished ? 'Verified' : 'Unpublished'),
              icon: isPublished ? Icons.verified_user : Icons.lock_outline,
              iconColor: isPublished ? AppColors.primary : AppColors.textPlaceholder,
              accentColor: isPublished ? AppColors.primary : AppColors.textSecondary,
              badgeText: isPublished ? 'PUBLISHED' : 'PENDING',
            ),
          ],
        );
      },
    );
  }

  String _formatNumber(int num) {
    return num.toString().replaceAllMapped(
          RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
          (Match m) => '${m[1]},',
        );
  }
}
