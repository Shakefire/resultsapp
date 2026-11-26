// mobile/flutter_app/lib/features/public/presentation/widgets/party_votes_table.dart
import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../models/public_result_models.dart';

class PartyVotesTable extends StatelessWidget {
  const PartyVotesTable({
    super.key,
    required this.partyVotes,
    required this.totalValidVotes,
    this.title = 'Official Candidates & Party Standings',
  });

  final List<PublicPartyVote> partyVotes;
  final int totalValidVotes;
  final String title;

  Color _getPartyColor(String partyCode) {
    switch (partyCode.toUpperCase()) {
      case 'APC':
        return const Color(0xFF0D47A1); // Blue
      case 'PDP':
        return const Color(0xFFB71C1C); // Red / Green
      case 'LP':
        return const Color(0xFFE65100); // Orange
      case 'NNPP':
        return const Color(0xFF4A148C); // Purple
      case 'APGA':
        return const Color(0xFF1B5E20); // Dark Green
      default:
        return AppColors.primary;
    }
  }

  @override
  Widget build(BuildContext context) {
    if (partyVotes.isEmpty) {
      return Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: AppColors.border, width: 1),
        ),
        child: Center(
          child: Text(
            'No party returns submitted yet for this territory.',
            style: AppTextStyles.bodySmall(color: AppColors.textPlaceholder),
          ),
        ),
      );
    }

    // Sort by vote count descending
    final sorted = List<PublicPartyVote>.from(partyVotes)
      ..sort((a, b) => b.voteCount.compareTo(a.voteCount));

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.border, width: 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  title,
                  style: AppTextStyles.bodyMedium(color: AppColors.textPrimary).copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
                Text(
                  '${_format(totalValidVotes)} valid votes',
                  style: AppTextStyles.caption(color: AppColors.textSecondary).copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          const Divider(height: 1, color: AppColors.border),
          ListView.separated(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: sorted.length,
            separatorBuilder: (_, __) => const Divider(height: 1, color: AppColors.border),
            itemBuilder: (context, index) {
              final pv = sorted[index];
              final partyColor = _getPartyColor(pv.partyCode);
              final pct = totalValidVotes > 0
                  ? (pv.voteCount / totalValidVotes * 100)
                  : pv.percentage;

              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                child: Column(
                  children: [
                    Row(
                      children: [
                        // Party Code Badge
                        Container(
                          width: 44,
                          padding: const EdgeInsets.symmetric(vertical: 4),
                          decoration: BoxDecoration(
                            color: partyColor.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(6),
                            border: Border.all(color: partyColor.withValues(alpha: 0.3)),
                          ),
                          alignment: Alignment.center,
                          child: Text(
                            pv.partyCode,
                            style: AppTextStyles.caption(color: partyColor).copyWith(
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        // Party & Candidate Name
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                pv.candidateName ?? pv.partyName,
                                style: AppTextStyles.bodySmall(color: AppColors.textPrimary).copyWith(
                                  fontWeight: FontWeight.w600,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                              if (pv.candidateName != null && pv.candidateName!.isNotEmpty)
                                Text(
                                  pv.partyName,
                                  style: AppTextStyles.caption(color: AppColors.textSecondary),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        // Votes & Percentage
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              _format(pv.voteCount),
                              style: AppTextStyles.bodyMedium(color: AppColors.textPrimary).copyWith(
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            Text(
                              '${pct.toStringAsFixed(1)}%',
                              style: AppTextStyles.caption(color: AppColors.textSecondary).copyWith(
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    // Visual vote share bar
                    ClipRRect(
                      borderRadius: BorderRadius.circular(3),
                      child: LinearProgressIndicator(
                        value: (pct / 100).clamp(0.0, 1.0),
                        minHeight: 5,
                        backgroundColor: AppColors.border.withValues(alpha: 0.5),
                        valueColor: AlwaysStoppedAnimation<Color>(partyColor),
                      ),
                    ),
                  ],
                ),
              );
            },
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
