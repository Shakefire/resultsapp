// lib/features/result_submission/presentation/screens/result_figures_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_spacing.dart';
import '../../../parties/models/political_party.dart';
import '../../../parties/services/party_service.dart';
import '../../controllers/result_submission_controller.dart';
import '../../models/result_figures.dart';
import '../../services/ec8a_math_validation_engine.dart';

/// Step 1: Digital Form EC8A Result Entry Screen.
/// Data-driven: Dynamically retrieves centrally managed political parties from the backend.
/// Strictly neutral: Zero candidate names, zero candidate photos, zero party branding.
/// Real-time tally display with mathematical validation displayed upon submission attempt.
class ResultFiguresScreen extends StatefulWidget {
  const ResultFiguresScreen({
    super.key,
    required this.controller,
    required this.onNextStep,
    this.partyService,
  });

  final ResultSubmissionController controller;
  final VoidCallback onNextStep;
  final PartyService? partyService;

  @override
  State<ResultFiguresScreen> createState() => _ResultFiguresScreenState();
}

class _ResultFiguresScreenState extends State<ResultFiguresScreen> {
  final _formKey = GlobalKey<FormState>();

  late final PartyService _partyService;
  late TextEditingController _registeredVotersCtrl;
  late TextEditingController _accreditedVotersCtrl;
  late TextEditingController _rejectedVotesCtrl;

  List<PoliticalParty> _parties = [];
  final Map<String, TextEditingController> _partyControllers = {};
  bool _isLoadingParties = true;
  String? _partyLoadError;

  bool _hasAttemptedSubmit = false;
  String? _submissionErrorMessage;

  @override
  void initState() {
    super.initState();
    _partyService = widget.partyService ?? PartyService();

    final figures = widget.controller.isInitialized
        ? widget.controller.figures
        : const ResultFigures();

    _registeredVotersCtrl = TextEditingController(
      text: figures.registeredVoters > 0 ? figures.registeredVoters.toString() : '',
    );
    _accreditedVotersCtrl = TextEditingController(
      text: figures.accreditedVoters > 0 ? figures.accreditedVoters.toString() : '',
    );
    _rejectedVotesCtrl = TextEditingController(
      text: figures.rejectedVotes > 0 ? figures.rejectedVotes.toString() : '',
    );

    _registeredVotersCtrl.addListener(_onFieldChanged);
    _accreditedVotersCtrl.addListener(_onFieldChanged);
    _rejectedVotesCtrl.addListener(_onFieldChanged);

    _loadDynamicParties();
  }

  Future<void> _loadDynamicParties() async {
    setState(() {
      _isLoadingParties = true;
      _partyLoadError = null;
    });

    try {
      final parties = await _partyService.getPartiesForElection(widget.controller.electionId);
      if (!mounted) return;

      final existingVotes = widget.controller.figures.partyVotes;

      for (final party in parties) {
        if (!_partyControllers.containsKey(party.id)) {
          final initialVote = existingVotes[party.id] ?? existingVotes[party.code];
          final ctrl = TextEditingController(
            text: (initialVote != null && initialVote >= 0) ? initialVote.toString() : '',
          );
          ctrl.addListener(_onFieldChanged);
          _partyControllers[party.id] = ctrl;
        }
      }

      setState(() {
        _parties = parties;
        _isLoadingParties = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoadingParties = false;
        _partyLoadError = 'Unable to load eligible political parties. Check your connection.';
      });
    }
  }

  void _onFieldChanged() {
    if (mounted) {
      setState(() {
        if (_hasAttemptedSubmit) {
          final report = _evaluateValidation();
          if (report.isValid) {
            _submissionErrorMessage = null;
          }
        }
      });
      _autoSaveDraft();
    }
  }

  void _autoSaveDraft() {
    final figures = _buildCurrentFigures();
    widget.controller.saveFigures(figures);
  }

  @override
  void dispose() {
    _registeredVotersCtrl.dispose();
    _accreditedVotersCtrl.dispose();
    _rejectedVotesCtrl.dispose();
    for (final c in _partyControllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  int _getInt(TextEditingController ctrl) {
    return int.tryParse(ctrl.text.trim()) ?? 0;
  }

  int? _getNullableInt(TextEditingController ctrl) {
    final t = ctrl.text.trim();
    if (t.isEmpty) return null;
    return int.tryParse(t);
  }

  int _calculateTotalValidVotes() {
    int sum = 0;
    for (final ctrl in _partyControllers.values) {
      sum += _getInt(ctrl);
    }
    return sum;
  }

  EC8AValidationReport _evaluateValidation() {
    final Map<String, int?> partyVotesMap = {};
    for (final party in _parties) {
      final ctrl = _partyControllers[party.id];
      partyVotesMap[party.id] = ctrl != null ? _getNullableInt(ctrl) : null;
    }

    final registered = _getInt(_registeredVotersCtrl);
    final accredited = _getInt(_accreditedVotersCtrl);
    final rejected = _getNullableInt(_rejectedVotesCtrl);

    return EC8AMathValidationEngine.validate(
      registeredVoters: registered,
      accreditedVoters: accredited,
      partyVotes: partyVotesMap,
      rejectedBallots: rejected,
    );
  }

  ResultFigures _buildCurrentFigures() {
    final Map<String, int> partyMap = {};
    for (final party in _parties) {
      final ctrl = _partyControllers[party.id];
      if (ctrl != null) {
        partyMap[party.id] = _getInt(ctrl);
      }
    }
    final registered = _getInt(_registeredVotersCtrl);
    final accredited = _getInt(_accreditedVotersCtrl);
    final rejected = _getInt(_rejectedVotesCtrl);

    return ResultFigures(
      registeredVoters: registered > 0 ? registered : accredited,
      accreditedVoters: accredited,
      partyVotes: partyMap,
      rejectedVotes: rejected,
    );
  }

  Future<void> _onSaveAndContinue() async {
    setState(() {
      _hasAttemptedSubmit = true;
    });

    if (!_formKey.currentState!.validate()) {
      setState(() {
        _submissionErrorMessage = 'Please complete all required fields with valid figures.';
      });
      return;
    }

    final report = _evaluateValidation();
    if (!report.isValid) {
      setState(() {
        if (report.isOverVoting) {
          _submissionErrorMessage =
              'Over-voting detected: Total votes cast (${report.totalVotesCast}) exceed accredited voters (${report.accreditedVoters}) by ${report.overVotingDiscrepancy}. Please balance figures before continuing.';
        } else if (_getInt(_accreditedVotersCtrl) <= 0) {
          _submissionErrorMessage = 'Accredited voter count is required and must be greater than 0.';
        } else if (_getInt(_registeredVotersCtrl) > 0 &&
            _getInt(_accreditedVotersCtrl) > _getInt(_registeredVotersCtrl)) {
          _submissionErrorMessage =
              'Accredited voters (${_getInt(_accreditedVotersCtrl)}) cannot exceed registered voters (${_getInt(_registeredVotersCtrl)}).';
        } else {
          final errorMsg = report.messages.firstWhere(
            (m) => m.severity == EC8AValidationSeverity.error,
            orElse: () => report.messages.firstWhere(
              (m) => m.severity == EC8AValidationSeverity.incomplete,
              orElse: () => report.messages.first,
            ),
          );
          _submissionErrorMessage = errorMsg.description;
        }
      });
      return;
    }

    setState(() {
      _submissionErrorMessage = null;
    });

    final figures = _buildCurrentFigures();
    await widget.controller.saveFigures(figures);
    widget.onNextStep();
  }

  @override
  Widget build(BuildContext context) {
    final totalValidVotes = _calculateTotalValidVotes();
    final rejectedBallots = _getInt(_rejectedVotesCtrl);
    final totalVotesCast = totalValidVotes + rejectedBallots;

    return PopScope(
      canPop: true,
      onPopInvokedWithResult: (didPop, result) {
        if (didPop) {
          _autoSaveDraft();
        }
      },
      child: Scaffold(
        backgroundColor: const Color(0xFFF9FAFB),
        appBar: AppBar(
          title: const Text(
            'Result Figures',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w600,
              color: Color(0xFF111827),
            ),
          ),
          backgroundColor: Colors.white,
          elevation: 0,
          surfaceTintColor: Colors.transparent,
          leading: IconButton(
            icon: const Icon(Icons.arrow_back, color: Color(0xFF111827)),
            onPressed: () {
              _autoSaveDraft();
              Navigator.of(context).pop();
            },
          ),
          actions: [
            TextButton.icon(
              icon: const Icon(Icons.save_outlined, size: 16, color: Color(0xFF006837)),
              label: const Text(
                'Save Draft',
                style: TextStyle(
                  color: Color(0xFF006837),
                  fontWeight: FontWeight.w600,
                  fontSize: 13,
                ),
              ),
              onPressed: () async {
                _autoSaveDraft();
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Draft saved on this device.'),
                    duration: Duration(seconds: 2),
                  ),
                );
              },
            ),
            IconButton(
              icon: const Icon(Icons.refresh_rounded, color: Color(0xFF4B5563)),
              tooltip: 'Refresh party list',
              onPressed: () => _loadDynamicParties(),
            ),
          ],
        ),
      body: SafeArea(
        child: Column(
          children: [
            // Step 1 Header
            Container(
              width: double.infinity,
              color: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'STEP 1 OF 5',
                        style: TextStyle(
                          color: Color(0xFF006837),
                          fontWeight: FontWeight.bold,
                          fontSize: 12,
                          letterSpacing: 0.5,
                        ),
                      ),
                      Row(
                        children: const [
                          Icon(Icons.lock_outline_rounded, size: 13, color: Color(0xFF6B7280)),
                          SizedBox(width: 4),
                          Text(
                            'Draft Auto-Saved',
                            style: TextStyle(
                              color: Color(0xFF6B7280),
                              fontSize: 11,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Enter Result Figures (Form EC8A)',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF111827),
                    ),
                  ),
                  const SizedBox(height: 10),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(2),
                    child: LinearProgressIndicator(
                      value: 1 / 5,
                      minHeight: 3.5,
                      backgroundColor: const Color(0xFFE5E7EB),
                      valueColor: const AlwaysStoppedAnimation<Color>(Color(0xFF006837)),
                    ),
                  ),
                ],
              ),
            ),

            Expanded(
              child: _isLoadingParties
                  ? const Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          CircularProgressIndicator(color: Color(0xFF006837)),
                          SizedBox(height: AppSpacing.md),
                          Text('Retrieving eligible political parties...'),
                        ],
                      ),
                    )
                  : _partyLoadError != null
                      ? Center(
                          child: Padding(
                            padding: const EdgeInsets.all(AppSpacing.xl),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.cloud_off_rounded, size: 48, color: AppColors.error),
                                const SizedBox(height: AppSpacing.md),
                                Text(_partyLoadError!, textAlign: TextAlign.center),
                                const SizedBox(height: AppSpacing.lg),
                                ElevatedButton(
                                  onPressed: _loadDynamicParties,
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: const Color(0xFF006837),
                                  ),
                                  child: const Text('RETRY'),
                                ),
                              ],
                            ),
                          ),
                        )
                      : Form(
                          key: _formKey,
                          autovalidateMode: _hasAttemptedSubmit
                              ? AutovalidateMode.onUserInteraction
                              : AutovalidateMode.disabled,
                          child: ListView(
                            padding: const EdgeInsets.all(16),
                            children: [
                              const Text(
                                'Transcribe exact numbers recorded on the certified polling unit result sheet.',
                                style: TextStyle(
                                  fontSize: 13.5,
                                  color: Color(0xFF4B5563),
                                  height: 1.35,
                                ),
                              ),
                              const SizedBox(height: 16),

                              // Card 1: VOTER STATISTICS
                              Container(
                                padding: const EdgeInsets.all(16),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(color: const Color(0xFFE5E7EB)),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Text(
                                      'VOTER STATISTICS',
                                      style: TextStyle(
                                        color: Color(0xFF006837),
                                        fontWeight: FontWeight.bold,
                                        fontSize: 12.5,
                                        letterSpacing: 0.5,
                                      ),
                                    ),
                                    const SizedBox(height: 16),
                                    _buildEC8AInputField(
                                      label: 'REGISTERED VOTERS',
                                      controller: _registeredVotersCtrl,
                                      hint: 'e.g. 800',
                                      validator: (v) {
                                        if (v != null && v.trim().isNotEmpty) {
                                          final num = int.tryParse(v.trim());
                                          if (num == null || num < 0) {
                                            return 'Cannot be negative';
                                          }
                                        }
                                        return null;
                                      },
                                    ),
                                    const SizedBox(height: 16),
                                    _buildEC8AInputField(
                                      label: 'ACCREDITED VOTERS',
                                      controller: _accreditedVotersCtrl,
                                      hint: 'e.g. 750',
                                      validator: (v) {
                                        if (v == null || v.trim().isEmpty) {
                                          return 'Accredited voter count is required';
                                        }
                                        final num = int.tryParse(v.trim());
                                        if (num == null || num <= 0) {
                                          return 'Must be greater than 0';
                                        }
                                        return null;
                                      },
                                    ),
                                  ],
                                ),
                              ),

                              const SizedBox(height: 16),

                              // Card 2: PARTY SCORES
                              Container(
                                padding: const EdgeInsets.all(16),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(color: const Color(0xFFE5E7EB)),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        const Text(
                                          'PARTY SCORES',
                                          style: TextStyle(
                                            color: Color(0xFF006837),
                                            fontWeight: FontWeight.bold,
                                            fontSize: 12.5,
                                            letterSpacing: 0.5,
                                          ),
                                        ),
                                        Text(
                                          'VALID VOTES: $totalValidVotes',
                                          style: const TextStyle(
                                            color: Color(0xFF006837),
                                            fontWeight: FontWeight.bold,
                                            fontSize: 12.5,
                                            letterSpacing: 0.5,
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 16),

                                    // Dynamic Party Entries
                                    for (final party in _parties) ...[
                                      if (_partyControllers.containsKey(party.id)) ...[
                                        _buildEC8AInputField(
                                          label: '${party.code} VOTES',
                                          controller: _partyControllers[party.id]!,
                                          hint: '0',
                                          validator: (v) {
                                            if (v != null && v.trim().isNotEmpty) {
                                              final num = int.tryParse(v.trim());
                                              if (num == null || num < 0) {
                                                return 'Cannot be negative';
                                              }
                                            }
                                            return null;
                                          },
                                        ),
                                        const SizedBox(height: 16),
                                      ],
                                    ],

                                    const Divider(color: Color(0xFFE5E7EB), height: 16),
                                    const SizedBox(height: 8),

                                    // REJECTED / INVALID BALLOTS
                                    _buildEC8AInputField(
                                      label: 'REJECTED / INVALID BALLOTS',
                                      controller: _rejectedVotesCtrl,
                                      hint: '0',
                                      validator: (v) {
                                        if (v != null && v.trim().isNotEmpty) {
                                          final num = int.tryParse(v.trim());
                                          if (num == null || num < 0) {
                                            return 'Cannot be negative';
                                          }
                                        }
                                        return null;
                                      },
                                    ),
                                  ],
                                ),
                              ),

                              const SizedBox(height: 16),

                              // Card 3: Summary Card (Mint green)
                              Container(
                                padding: const EdgeInsets.all(16),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFEBF5EE),
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(color: const Color(0xFFC8E6C9)),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        const Text(
                                          'Total Valid Votes',
                                          style: TextStyle(
                                            fontSize: 14,
                                            color: Color(0xFF2E3E34),
                                            fontWeight: FontWeight.w500,
                                          ),
                                        ),
                                        Text(
                                          '$totalValidVotes',
                                          style: const TextStyle(
                                            fontSize: 15,
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFF111827),
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 8),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        const Text(
                                          'Rejected Ballots',
                                          style: TextStyle(
                                            fontSize: 14,
                                            color: Color(0xFF2E3E34),
                                            fontWeight: FontWeight.w500,
                                          ),
                                        ),
                                        Text(
                                          '$rejectedBallots',
                                          style: const TextStyle(
                                            fontSize: 15,
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFF111827),
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 12),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        const Text(
                                          'TOTAL VOTES CAST',
                                          style: TextStyle(
                                            fontSize: 14.5,
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFF111827),
                                            letterSpacing: 0.3,
                                          ),
                                        ),
                                        Text(
                                          '$totalVotesCast',
                                          style: const TextStyle(
                                            fontSize: 16,
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFF006837),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),

                              // Calculation / Mathematical error banner only shown when user attempts to submit
                              if (_hasAttemptedSubmit && _submissionErrorMessage != null) ...[
                                Container(
                                  margin: const EdgeInsets.only(top: 16),
                                  padding: const EdgeInsets.all(14),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFFDE8E8),
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(color: const Color(0xFFF8B4B4)),
                                  ),
                                  child: Row(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      const Icon(
                                        Icons.error_outline_rounded,
                                        color: Color(0xFFC81E1E),
                                        size: 22,
                                      ),
                                      const SizedBox(width: 10),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            const Text(
                                              'Calculation Discrepancy',
                                              style: TextStyle(
                                                fontWeight: FontWeight.bold,
                                                color: Color(0xFF9B1C1C),
                                                fontSize: 14,
                                              ),
                                            ),
                                            const SizedBox(height: 4),
                                            Text(
                                              _submissionErrorMessage!,
                                              style: const TextStyle(
                                                color: Color(0xFF771D1D),
                                                fontSize: 13,
                                                height: 1.35,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],

                              const SizedBox(height: 20),

                              // Submit Button
                              SizedBox(
                                width: double.infinity,
                                height: 52,
                                child: ElevatedButton(
                                  onPressed: _onSaveAndContinue,
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: const Color(0xFF006837),
                                    foregroundColor: Colors.white,
                                    elevation: 0,
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                  ),
                                  child: const Text(
                                    'SAVE & CONTINUE TO PHOTO',
                                    style: TextStyle(
                                      fontSize: 15,
                                      fontWeight: FontWeight.bold,
                                      letterSpacing: 0.5,
                                    ),
                                  ),
                                ),
                              ),

                              const SizedBox(height: 32),
                            ],
                          ),
                        ),
            ),
          ],
        ),
      ),
    ),
  );
}

  Widget _buildEC8AInputField({
    required String label,
    required TextEditingController controller,
    String hint = '',
    String? Function(String?)? validator,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.bold,
            color: Color(0xFF1F2937),
            letterSpacing: 0.3,
          ),
        ),
        const SizedBox(height: 8),
        TextFormField(
          controller: controller,
          keyboardType: TextInputType.number,
          inputFormatters: [
            FilteringTextInputFormatter.digitsOnly,
            LengthLimitingTextInputFormatter(7),
          ],
          style: const TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w600,
            color: Color(0xFF111827),
          ),
          decoration: InputDecoration(
            hintText: hint,
            hintStyle: TextStyle(
              fontSize: 16,
              color: Colors.grey.shade400,
              fontWeight: FontWeight.normal,
            ),
            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            filled: true,
            fillColor: Colors.white,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: const BorderSide(color: Color(0xFFE5E7EB)),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: const BorderSide(color: Color(0xFFE5E7EB)),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: const BorderSide(color: Color(0xFF006837), width: 2),
            ),
            errorBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: const BorderSide(color: Color(0xFFE53935)),
            ),
            focusedErrorBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: const BorderSide(color: Color(0xFFE53935), width: 2),
            ),
          ),
          validator: validator,
        ),
      ],
    );
  }
}
