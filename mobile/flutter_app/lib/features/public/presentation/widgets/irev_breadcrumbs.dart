// mobile/flutter_app/lib/features/public/presentation/widgets/irev_breadcrumbs.dart
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_text_styles.dart';

class BreadcrumbItem {
  const BreadcrumbItem({
    required this.label,
    this.onTap,
  });

  final String label;
  final VoidCallback? onTap;
}

class IReVBreadcrumbs extends StatelessWidget {
  const IReVBreadcrumbs({
    super.key,
    required this.items,
  });

  final List<BreadcrumbItem> items;

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) return const SizedBox.shrink();

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(bottom: BorderSide(color: AppColors.border, width: 1)),
      ),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: [
            for (int i = 0; i < items.length; i++) ...[
              if (i > 0)
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 6),
                  child: Icon(Icons.chevron_right, size: 16, color: AppColors.textPlaceholder),
                ),
              _buildCrumb(items[i], isLast: i == items.length - 1),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildCrumb(BreadcrumbItem item, {required bool isLast}) {
    final isClickable = item.onTap != null && !isLast;

    return InkWell(
      onTap: isClickable ? item.onTap : null,
      borderRadius: BorderRadius.circular(4),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
        child: Text(
          item.label,
          style: AppTextStyles.bodySmall(
            color: isLast
                ? AppColors.textPrimary
                : (isClickable ? AppColors.primary : AppColors.textSecondary),
          ).copyWith(
            fontWeight: isLast ? FontWeight.w700 : (isClickable ? FontWeight.w600 : FontWeight.normal),
            decoration: isClickable ? TextDecoration.underline : TextDecoration.none,
          ),
        ),
      ),
    );
  }
}
