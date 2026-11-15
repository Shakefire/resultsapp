// lib/features/polling_unit/presentation/widgets/field_components.dart
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_border_radius.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../../core/constants/app_text_styles.dart';

/// 1. Standardized Status Badge Pill
class StatusBadge extends StatelessWidget {
  const StatusBadge({
    super.key,
    required this.label,
    required this.backgroundColor,
    required this.textColor,
    this.icon,
  });

  final String label;
  final Color backgroundColor;
  final Color textColor;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 14, color: textColor),
            const SizedBox(width: 4),
          ],
          Text(
            label,
            style: AppTextStyles.caption(color: textColor).copyWith(
              fontWeight: FontWeight.w600,
              fontSize: 12,
            ),
          ),
        ],
      ),
    );
  }
}

/// 2. Official EC8A Political Party Vote Entry Row
/// Neutral layout matching official election result sheet standards.
/// Zero party branding, zero candidate names, zero party colors.
class ResultVoteInputCard extends StatelessWidget {
  const ResultVoteInputCard({
    super.key,
    required this.partyCode,
    required this.partyName,
    required this.controller,
    this.onChanged,
  });

  final String partyCode;
  final String partyName;
  final TextEditingController controller;
  final ValueChanged<String>? onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: AppSpacing.sm),
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.md,
        vertical: AppSpacing.sm + 2,
      ),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          // Left: Party Acronym & Full Name
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  partyCode,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: AppColors.textPrimary,
                    letterSpacing: 0.5,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  partyName,
                  style: const TextStyle(
                    fontSize: 12.5,
                    color: AppColors.textSecondary,
                    height: 1.2,
                  ),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
          const SizedBox(width: AppSpacing.md),
          // Right: Aligned Numeric Input Box
          SizedBox(
            width: 120,
            child: TextFormField(
              controller: controller,
              keyboardType: TextInputType.number,
              textAlign: TextAlign.end,
              inputFormatters: [
                FilteringTextInputFormatter.digitsOnly,
                LengthLimitingTextInputFormatter(7),
              ],
              onChanged: onChanged,
              style: const TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.bold,
                color: AppColors.textPrimary,
                letterSpacing: 0.5,
              ),
              decoration: InputDecoration(
                hintText: '0',
                hintStyle: TextStyle(
                  fontSize: 20,
                  color: AppColors.textSecondary.withValues(alpha: 0.35),
                  fontWeight: FontWeight.normal,
                ),
                filled: true,
                fillColor: AppColors.background,
                isDense: true,
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.md,
                  vertical: 10,
                ),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(6),
                  borderSide: const BorderSide(color: AppColors.border),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(6),
                  borderSide: const BorderSide(color: AppColors.border),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(6),
                  borderSide: const BorderSide(color: AppColors.primary, width: 2),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// 3. Live Arithmetic Validation Feedback Banner
class ValidationBanner extends StatelessWidget {
  const ValidationBanner({
    super.key,
    required this.isValid,
    required this.message,
    this.subtitle,
    this.isAmber = false,
  });

  const ValidationBanner.success({
    super.key,
    required this.message,
    this.subtitle,
  })  : isValid = true,
        isAmber = false;

  const ValidationBanner.incomplete({
    super.key,
    required this.message,
    this.subtitle,
  })  : isValid = false,
        isAmber = true;

  const ValidationBanner.error({
    super.key,
    required this.message,
    this.subtitle,
  })  : isValid = false,
        isAmber = false;

  final bool isValid;
  final bool isAmber;
  final String message;
  final String? subtitle;

  @override
  Widget build(BuildContext context) {
    final Color bgColor;
    final Color borderColor;
    final Color textColor;
    final IconData icon;

    if (isValid) {
      bgColor = const Color(0xFFDCFCE7);
      borderColor = const Color(0xFF86EFAC);
      textColor = const Color(0xFF166534);
      icon = Icons.check_circle_rounded;
    } else if (isAmber) {
      bgColor = const Color(0xFFFEF3C7);
      borderColor = const Color(0xFFFCD34D);
      textColor = const Color(0xFF92400E);
      icon = Icons.info_outline_rounded;
    } else {
      bgColor = const Color(0xFFFEE2E2);
      borderColor = const Color(0xFFFCA5A5);
      textColor = const Color(0xFFB91C1C);
      icon = Icons.error_outline_rounded;
    }

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: borderColor),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: textColor, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  message,
                  style: AppTextStyles.bodySmall(color: textColor).copyWith(
                    fontWeight: FontWeight.w600,
                    fontSize: 13,
                  ),
                ),
                if (subtitle != null) ...[
                  const SizedBox(height: 2),
                  Text(
                    subtitle!,
                    style: AppTextStyles.caption(color: textColor).copyWith(
                      fontSize: 12,
                    ),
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

/// 4. Evidence Upload / Capture Card (Clean, Plain-Language)
class EvidenceUploadCard extends StatelessWidget {
  const EvidenceUploadCard({
    super.key,
    required this.title,
    required this.subtitle,
    required this.isCaptured,
    this.previewThumbnailPath,
    required this.onCapture,
    this.onPreview,
    this.onRetake,
    this.icon = Icons.camera_alt_outlined,
  });

  final String title;
  final String subtitle;
  final bool isCaptured;
  final String? previewThumbnailPath;
  final VoidCallback onCapture;
  final VoidCallback? onPreview;
  final VoidCallback? onRetake;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: AppBorderRadius.card,
        border: Border.all(
          color: isCaptured ? const Color(0xFF86EFAC) : AppColors.border,
          width: isCaptured ? 1.5 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  title,
                  style: AppTextStyles.sectionTitle().copyWith(fontSize: 15),
                ),
              ),
              if (isCaptured)
                const StatusBadge(
                  label: 'Added',
                  backgroundColor: Color(0xFFDCFCE7),
                  textColor: Color(0xFF166534),
                  icon: Icons.check,
                )
              else
                StatusBadge(
                  label: 'Required',
                  backgroundColor: AppColors.warning.withValues(alpha: 0.1),
                  textColor: AppColors.warning,
                ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            subtitle,
            style: AppTextStyles.caption(color: AppColors.textSecondary),
          ),
          const SizedBox(height: AppSpacing.md),
          if (isCaptured) ...[
            if (previewThumbnailPath != null && previewThumbnailPath!.isNotEmpty)
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: Container(
                  height: 120,
                  width: double.infinity,
                  color: AppColors.background,
                  child: File(previewThumbnailPath!).existsSync()
                      ? Image.file(
                          File(previewThumbnailPath!),
                          fit: BoxFit.cover,
                          errorBuilder: (context, error, stackTrace) => _buildPlaceholder(),
                        )
                      : _buildPlaceholder(),
                ),
              ),
            const SizedBox(height: AppSpacing.sm),
            Row(
              children: [
                if (onPreview != null)
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: onPreview,
                      icon: const Icon(Icons.visibility_outlined, size: 16),
                      label: const Text('Preview'),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.primary,
                        side: const BorderSide(color: AppColors.primary),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(8),
                        ),
                      ),
                    ),
                  ),
                if (onPreview != null && onRetake != null)
                  const SizedBox(width: AppSpacing.md),
                if (onRetake != null)
                  Expanded(
                    child: TextButton.icon(
                      onPressed: onRetake,
                      icon: const Icon(Icons.refresh_rounded, size: 16),
                      label: const Text('Retake'),
                      style: TextButton.styleFrom(
                        foregroundColor: AppColors.textSecondary,
                      ),
                    ),
                  ),
              ],
            ),
          ] else ...[
            SizedBox(
              width: double.infinity,
              height: 44,
              child: FilledButton.icon(
                onPressed: onCapture,
                icon: Icon(icon, size: 18),
                label: Text(title.contains('Video') ? 'Record Video' : 'Capture Photo'),
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildPlaceholder() {
    return Center(
      child: Icon(
        icon,
        size: 40,
        color: AppColors.textSecondary.withValues(alpha: 0.4),
      ),
    );
  }
}

/// 5. Polling Unit Identification Card
class PollingUnitCard extends StatelessWidget {
  const PollingUnitCard({
    super.key,
    required this.code,
    required this.name,
    required this.ward,
    required this.lga,
    required this.state,
    this.registeredVoters,
  });

  final String code;
  final String name;
  final String ward;
  final String lga;
  final String state;
  final int? registeredVoters;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppSpacing.md),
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
              const Icon(Icons.location_on_rounded, color: AppColors.primary, size: 18),
              const SizedBox(width: 6),
              Text(
                'PU $code',
                style: AppTextStyles.bodySmall(color: AppColors.primary).copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            name,
            style: AppTextStyles.sectionTitle().copyWith(fontSize: 16),
          ),
          const SizedBox(height: 4),
          Text(
            '$ward · $lga · $state',
            style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
          ),
        ],
      ),
    );
  }
}

/// 6. Election Contest Summary Card
class ElectionSummaryCard extends StatelessWidget {
  const ElectionSummaryCard({
    super.key,
    required this.electionName,
    required this.statusLabel,
    required this.statusColor,
    this.lastUpdated,
  });

  final String electionName;
  final String statusLabel;
  final Color statusColor;
  final String? lastUpdated;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppSpacing.md),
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
                'TODAY\'S ELECTION',
                style: AppTextStyles.caption(color: AppColors.textSecondary).copyWith(
                  letterSpacing: 0.8,
                  fontWeight: FontWeight.w600,
                ),
              ),
              StatusBadge(
                label: statusLabel,
                backgroundColor: statusColor.withValues(alpha: 0.12),
                textColor: statusColor,
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            electionName,
            style: AppTextStyles.sectionTitle().copyWith(fontSize: 17),
          ),
          if (lastUpdated != null) ...[
            const SizedBox(height: 4),
            Text(
              lastUpdated!,
              style: AppTextStyles.caption(color: AppColors.textSecondary),
            ),
          ],
        ],
      ),
    );
  }
}

/// 7. Official Receipt Reference Card
class ReferenceNumberCard extends StatelessWidget {
  const ReferenceNumberCard({
    super.key,
    required this.receiptCode,
    required this.stationCode,
    required this.submittedAtText,
  });

  final String receiptCode;
  final String stationCode;
  final String submittedAtText;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: const Color(0xFFF0FDF4),
        borderRadius: AppBorderRadius.card,
        border: Border.all(color: const Color(0xFFBBF7D0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'OFFICIAL RECEIPT NUMBER',
            style: AppTextStyles.caption(color: const Color(0xFF15803D)).copyWith(
              fontWeight: FontWeight.bold,
              letterSpacing: 0.8,
            ),
          ),
          const SizedBox(height: 4),
          SelectableText(
            receiptCode,
            style: const TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.bold,
              color: Color(0xFF166534),
              letterSpacing: 1.0,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Station: $stationCode',
            style: AppTextStyles.bodySmall(color: const Color(0xFF15803D)),
          ),
          Text(
            'Submitted: $submittedAtText',
            style: AppTextStyles.caption(color: const Color(0xFF15803D)),
          ),
        ],
      ),
    );
  }
}

/// 8. Standardized Primary Action Button
class PrimaryActionButton extends StatelessWidget {
  const PrimaryActionButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.isLoading = false,
    this.enabled = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool isLoading;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      height: 52,
      child: ElevatedButton(
        onPressed: (enabled && !isLoading) ? onPressed : null,
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.primary,
          foregroundColor: Colors.white,
          disabledBackgroundColor: AppColors.primary.withValues(alpha: 0.4),
          disabledForegroundColor: Colors.white70,
          elevation: 0,
          shape: const RoundedRectangleBorder(
            borderRadius: AppBorderRadius.button,
          ),
        ),
        child: isLoading
            ? const SizedBox(
                width: 24,
                height: 24,
                child: CircularProgressIndicator(
                  strokeWidth: 2.5,
                  valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                ),
              )
            : Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  if (icon != null) ...[
                    Icon(icon, size: 20),
                    const SizedBox(width: 8),
                  ],
                  Text(
                    label,
                    style: AppTextStyles.buttonText(color: Colors.white),
                  ),
                ],
              ),
      ),
    );
  }
}

/// 9. Standardized Secondary Action Button
class SecondaryActionButton extends StatelessWidget {
  const SecondaryActionButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.enabled = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      height: 50,
      child: OutlinedButton(
        onPressed: enabled ? onPressed : null,
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.primary,
          side: const BorderSide(color: AppColors.primary, width: 1.5),
          shape: const RoundedRectangleBorder(
            borderRadius: AppBorderRadius.button,
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (icon != null) ...[
              Icon(icon, size: 20),
              const SizedBox(width: 8),
            ],
            Text(
              label,
              style: AppTextStyles.buttonText(color: AppColors.primary),
            ),
          ],
        ),
      ),
    );
  }
}

/// 10. Reusable Empty State Widget
class EmptyStateWidget extends StatelessWidget {
  const EmptyStateWidget({
    super.key,
    required this.title,
    required this.message,
    this.icon = Icons.inbox_outlined,
  });

  final String title;
  final String message;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(AppSpacing.xxl),
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 48, color: AppColors.textSecondary.withValues(alpha: 0.5)),
            const SizedBox(height: AppSpacing.md),
            Text(title, style: AppTextStyles.sectionTitle().copyWith(fontSize: 16)),
            const SizedBox(height: 6),
            Text(
              message,
              style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}

/// 11. Offline Status Banner
class OfflineStatusBanner extends StatelessWidget {
  const OfflineStatusBanner({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: 8),
      color: const Color(0xFFFEF3C7),
      child: Row(
        children: [
          const Icon(Icons.cloud_off_rounded, size: 16, color: Color(0xFF92400E)),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'Offline mode — results are saved securely on device and will transmit once connected.',
              style: AppTextStyles.caption(color: const Color(0xFF92400E)).copyWith(fontSize: 11),
            ),
          ),
        ],
      ),
    );
  }
}
