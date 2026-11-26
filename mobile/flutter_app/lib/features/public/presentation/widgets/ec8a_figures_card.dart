// mobile/flutter_app/lib/features/public/presentation/widgets/ec8a_figures_card.dart
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_text_styles.dart';

class EC8AFiguresCard extends StatelessWidget {
  const EC8AFiguresCard({
    super.key,
    required this.registeredVoters,
    required this.accreditedVoters,
    required this.ballotsIssued,
    required this.ballotsUnused,
    required this.spoiledBallots,
    required this.rejectedBallots,
    required this.totalValidVotes,
    required this.totalVotesCast,
    this.confirmationCode,
    this.serverTimestamp,
    this.revision = 1,
  });

  final int registeredVoters;
  final int accreditedVoters;
  final int ballotsIssued;
  final int ballotsUnused;
  final int spoiledBallots;
  final int rejectedBallots;
  final int totalValidVotes;
  final int totalVotesCast;
  final String? confirmationCode;
  final String? serverTimestamp;
  final int revision;

  @override
  Widget build(BuildContext context) {
    return Container(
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
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: const BoxDecoration(
              color: AppColors.primaryLight,
              borderRadius: BorderRadius.vertical(top: Radius.circular(9)),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    const Icon(Icons.description_outlined, color: AppColors.primary, size: 20),
                    const SizedBox(width: 8),
                    Semantics(
                      header: true,
                      label: 'Official Form EC8A Figures',
                      child: Text(
                        'Official Form EC8A Figures',
                        style: AppTextStyles.bodyMedium(color: AppColors.primaryDark).copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                  ],
                ),
                if (revision > 1)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(
                      color: AppColors.warning,
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text(
                      'Revision $revision',
                      style: AppTextStyles.caption(color: Colors.white).copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
              ],
            ),
          ),

          // Confirmation Code & Integrity Reference
          if (confirmationCode != null && confirmationCode!.isNotEmpty)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              color: const Color(0xFFF9FBF9),
              child: Row(
                children: [
                  const Icon(Icons.verified, color: AppColors.primary, size: 16),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'EC8A Code: $confirmationCode',
                      style: AppTextStyles.caption(color: AppColors.textPrimary).copyWith(
                        fontWeight: FontWeight.w600,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.copy, size: 16, color: AppColors.textSecondary),
                    tooltip: 'Copy Confirmation Code',
                    constraints: const BoxConstraints(),
                    padding: EdgeInsets.zero,
                    onPressed: () {
                      Clipboard.setData(ClipboardData(text: confirmationCode!));
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('EC8A Confirmation Code copied to clipboard.'),
                          duration: Duration(seconds: 2),
                        ),
                      );
                    },
                  ),
                ],
              ),
            ),
          const Divider(height: 1, color: AppColors.border),

          // Ballot Figures Grid
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                _buildRow('Registered Voters', registeredVoters, isMuted: true),
                const Divider(height: 16, color: AppColors.border),
                _buildRow('Accredited Voters', accreditedVoters, isHighlight: true),
                const Divider(height: 16, color: AppColors.border),
                _buildRow('Ballots Issued to Station', ballotsIssued),
                const Divider(height: 16, color: AppColors.border),
                _buildRow('Unused Ballots', ballotsUnused),
                const Divider(height: 16, color: AppColors.border),
                _buildRow('Spoiled Ballots', spoiledBallots),
                const Divider(height: 16, color: AppColors.border),
                _buildRow('Rejected Ballots', rejectedBallots, isWarning: rejectedBallots > 0),
                const Divider(height: 16, color: AppColors.border),
                _buildRow('Total Valid Votes', totalValidVotes, isHighlight: true, isPrimary: true),
                const Divider(height: 16, color: AppColors.border),
                _buildRow('Total Votes Cast', totalVotesCast, isBold: true),
              ],
            ),
          ),

          if (serverTimestamp != null && serverTimestamp!.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(left: 16, right: 16, bottom: 12),
              child: Text(
                'Submission Server Timestamp: $serverTimestamp',
                style: AppTextStyles.caption(color: AppColors.textPlaceholder),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildRow(String label, int value, {
    bool isHighlight = false,
    bool isPrimary = false,
    bool isBold = false,
    bool isWarning = false,
    bool isMuted = false,
  }) {
    Color textColor = AppColors.textPrimary;
    if (isPrimary) textColor = AppColors.primary;
    if (isWarning) textColor = AppColors.error;
    if (isMuted) textColor = AppColors.textSecondary;

    return Semantics(
      label: '$label: ${_format(value)}',
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: AppTextStyles.bodySmall(color: textColor).copyWith(
              fontWeight: (isHighlight || isBold || isPrimary) ? FontWeight.bold : FontWeight.normal,
            ),
          ),
          Text(
            _format(value),
            style: AppTextStyles.bodyMedium(color: textColor).copyWith(
              fontWeight: (isHighlight || isBold || isPrimary) ? FontWeight.w800 : FontWeight.w600,
            ),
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
