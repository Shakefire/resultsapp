// mobile/flutter_app/lib/features/public/presentation/widgets/submission_progress_bar.dart
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_text_styles.dart';

class SubmissionProgressBar extends StatelessWidget {
  const SubmissionProgressBar({
    super.key,
    required this.submitted,
    required this.total,
    required this.percentage,
    this.title = 'Results Upload Progress',
  });

  final int submitted;
  final int total;
  final double percentage;
  final String title;

  @override
  Widget build(BuildContext context) {
    final progress = total > 0 ? (submitted / total).clamp(0.0, 1.0) : 0.0;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.border, width: 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                title,
                style: AppTextStyles.bodyMedium(color: AppColors.textPrimary).copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
              Text(
                '${percentage.toStringAsFixed(1)}%',
                style: AppTextStyles.bodyMedium(color: AppColors.primary).copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: LinearProgressIndicator(
              value: progress,
              minHeight: 12,
              backgroundColor: AppColors.border,
              valueColor: const AlwaysStoppedAnimation<Color>(AppColors.primary),
            ),
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '${_format(submitted)} of ${_format(total)} polling units uploaded',
                style: AppTextStyles.caption(color: AppColors.textSecondary),
              ),
              Text(
                '${_format((total - submitted).clamp(0, total))} pending',
                style: AppTextStyles.caption(color: AppColors.warning).copyWith(
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  String _format(int n) {
    return n.toString().replaceAllMapped(
          RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
          (Match m) => '${m[1]},',
        );
  }
}
