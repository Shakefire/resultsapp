// mobile/flutter_app/lib/features/public/presentation/widgets/evidence_preview_card.dart
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../models/public_result_models.dart';
import 'full_screen_evidence_viewer.dart';

class EvidencePreviewCard extends StatelessWidget {
  const EvidencePreviewCard({
    super.key,
    required this.evidenceList,
    required this.stationTitle,
    required this.delimitationCode,
    required this.baseUrl,
    required this.contestId,
  });

  final List<PublicEvidenceItem> evidenceList;
  final String stationTitle;
  final String delimitationCode;
  final String baseUrl;
  final String contestId;

  String _formatBytes(int bytes) {
    if (bytes < 1024) return '$bytes B';
    if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(1)} KB';
    return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }

  @override
  Widget build(BuildContext context) {
    if (evidenceList.isEmpty) {
      return Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: AppColors.border, width: 1),
        ),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.image_not_supported_outlined, size: 40, color: AppColors.textPlaceholder),
              const SizedBox(height: 8),
              Text(
                'No uploaded EC8A document attached to this return.',
                style: AppTextStyles.bodySmall(color: AppColors.textPlaceholder),
              ),
            ],
          ),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: evidenceList.map((ev) {
        final downloadUrl = ev.downloadUrl.startsWith('http')
            ? ev.downloadUrl
            : '$baseUrl${ev.downloadUrl.startsWith('/') ? ev.downloadUrl : '/${ev.downloadUrl}'}';

        final isPhoto = ev.evidenceType == 'result_photo' || ev.mimeType.startsWith('image/');

        return Container(
          margin: const EdgeInsets.only(bottom: 12),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.border, width: 1),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Header
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                decoration: const BoxDecoration(
                  color: AppColors.primaryLight,
                  borderRadius: BorderRadius.vertical(top: Radius.circular(9)),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: [
                        Icon(
                          isPhoto ? Icons.photo_library_outlined : Icons.videocam_outlined,
                          color: AppColors.primary,
                          size: 18,
                        ),
                        const SizedBox(width: 8),
                        Text(
                          isPhoto ? 'Official Scanned EC8A Sheet' : 'Presiding Officer Video Declaration',
                          style: AppTextStyles.bodySmall(color: AppColors.primaryDark).copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(
                        color: AppColors.primary,
                        borderRadius: BorderRadius.circular(4),
                      ),
                      child: Text(
                        'OFFICIAL EVIDENCE',
                        style: AppTextStyles.caption(color: Colors.white).copyWith(
                          fontWeight: FontWeight.bold,
                          fontSize: 10,
                        ),
                      ),
                    ),
                  ],
                ),
              ),

              // Thumbnail & Details
              Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    if (isPhoto) ...[
                      Semantics(
                        button: true,
                        label: 'Tap to Inspect Full Document',
                        child: InkWell(
                          onTap: () {
                            FullScreenEvidenceViewer.show(
                              context,
                              imageUrl: downloadUrl,
                              stationTitle: stationTitle,
                              delimitationCode: delimitationCode,
                              sha256: ev.sha256,
                            );
                          },
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: Stack(
                              alignment: Alignment.center,
                              children: [
                                Container(
                                  height: 220,
                                  width: double.infinity,
                                  color: const Color(0xFFF0F3F1),
                                  child: Image.network(
                                    downloadUrl,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) => Center(
                                      child: Column(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          const Icon(Icons.document_scanner, size: 48, color: AppColors.primary),
                                          const SizedBox(height: 8),
                                          Text(
                                            'Form EC8A Scanned Document',
                                            style: AppTextStyles.bodySmall(color: AppColors.textPrimary).copyWith(
                                              fontWeight: FontWeight.bold,
                                            ),
                                          ),
                                          Text(
                                            'Tap to open full-screen inspector',
                                            style: AppTextStyles.caption(color: AppColors.textSecondary),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                                  decoration: BoxDecoration(
                                    color: Colors.black.withValues(alpha: 0.65),
                                    borderRadius: BorderRadius.circular(20),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(Icons.fullscreen, color: Colors.white, size: 18),
                                      const SizedBox(width: 6),
                                      Text(
                                        'Tap to Inspect Full Document',
                                        style: AppTextStyles.caption(color: Colors.white).copyWith(
                                          fontWeight: FontWeight.bold,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                    ],

                    // Evidence Metadata Table
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('File Format', style: AppTextStyles.caption(color: AppColors.textSecondary)),
                        Text(ev.mimeType, style: AppTextStyles.caption(color: AppColors.textPrimary).copyWith(fontWeight: FontWeight.w600)),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('File Size', style: AppTextStyles.caption(color: AppColors.textSecondary)),
                        Text(_formatBytes(ev.fileSizeBytes), style: AppTextStyles.caption(color: AppColors.textPrimary).copyWith(fontWeight: FontWeight.w600)),
                      ],
                    ),
                    if (ev.sha256 != null && ev.sha256!.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          Text('SHA-256 Digest', style: AppTextStyles.caption(color: AppColors.textSecondary)),
                          const Spacer(),
                          Expanded(
                            flex: 3,
                            child: Text(
                              ev.sha256!,
                              style: AppTextStyles.caption(color: AppColors.textPlaceholder).copyWith(
                                fontFamily: 'monospace',
                                fontSize: 10,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              textAlign: TextAlign.end,
                            ),
                          ),
                          IconButton(
                            icon: const Icon(Icons.copy, size: 14, color: AppColors.textSecondary),
                            tooltip: 'Copy SHA-256 Hash',
                            constraints: const BoxConstraints(),
                            padding: const EdgeInsets.only(left: 4),
                            onPressed: () {
                              Clipboard.setData(ClipboardData(text: ev.sha256!));
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(content: Text('SHA-256 Digest copied to clipboard.')),
                              );
                            },
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        );
      }).toList(),
    );
  }
}
