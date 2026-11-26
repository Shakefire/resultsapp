// mobile/flutter_app/lib/features/public/presentation/widgets/irev_app_bar.dart
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_text_styles.dart';

class IReVAppBar extends StatelessWidget implements PreferredSizeWidget {
  const IReVAppBar({
    super.key,
    this.title = 'Public Results Portal',
    this.subtitle = 'INEC Official Transparency',
    this.canGoBack = false,
    this.onBack,
    this.onRefresh,
    this.onOpenHistory,
    this.hasCorrections = false,
    this.correctionCount = 0,
    this.actions,
  });

  final String title;
  final String subtitle;
  final bool canGoBack;
  final VoidCallback? onBack;
  final VoidCallback? onRefresh;
  final VoidCallback? onOpenHistory;
  final bool hasCorrections;
  final int correctionCount;
  final List<Widget>? actions;

  @override
  Size get preferredSize => const Size.fromHeight(68.0);

  @override
  Widget build(BuildContext context) {
    return AppBar(
      backgroundColor: AppColors.primary,
      foregroundColor: Colors.white,
      elevation: 1,
      centerTitle: false,
      leading: canGoBack
          ? IconButton(
              icon: const Icon(Icons.arrow_back, color: Colors.white),
              tooltip: 'Go Back',
              onPressed: onBack ?? () => Navigator.of(context).maybePop(),
            )
          : Container(
              margin: const EdgeInsets.only(left: 12),
              padding: const EdgeInsets.all(8),
              child: const CircleAvatar(
                backgroundColor: Colors.white,
                child: Icon(Icons.how_to_vote, color: AppColors.primary, size: 20),
              ),
            ),
      title: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            title,
            style: AppTextStyles.bodyMedium(color: Colors.white).copyWith(
              fontWeight: FontWeight.bold,
              letterSpacing: 0.5,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            subtitle,
            style: AppTextStyles.caption(color: Colors.white.withValues(alpha: 0.85)),
          ),
        ],
      ),
      actions: [
        if (hasCorrections && onOpenHistory != null)
          IconButton(
            icon: Badge(
              label: Text('$correctionCount'),
              backgroundColor: AppColors.warning,
              textColor: Colors.white,
              child: const Icon(Icons.history_edu, color: Colors.white),
            ),
            tooltip: 'Rule A Revision History ($correctionCount)',
            onPressed: onOpenHistory,
          ),
        if (onRefresh != null)
          IconButton(
            icon: const Icon(Icons.refresh, color: Colors.white),
            tooltip: 'Refresh Results',
            onPressed: onRefresh,
          ),
        ...?actions,
        const SizedBox(width: 8),
      ],
    );
  }
}
