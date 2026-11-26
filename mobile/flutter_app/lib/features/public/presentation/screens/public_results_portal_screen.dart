// mobile/flutter_app/lib/features/public/presentation/screens/public_results_portal_screen.dart
// INEC IReV-Style Results Portal Screen for Smart Electoral Results V2
// Clean, fast, mobile-first results browsing experience modeled on the Nigerian INEC IReV portal.
// Navigation Hierarchy:
// Election Selection -> Election Overview -> Zone / State -> LGA -> Ward -> Polling Unit -> Form EC8A Figures & Evidence -> Full-Screen Viewer

import 'package:flutter/material.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_text_styles.dart';
import '../../models/public_result_models.dart';
import '../../services/public_results_remote_service.dart';
import '../widgets/irev_app_bar.dart';
import '../widgets/irev_breadcrumbs.dart';
import '../widgets/summary_stat_card.dart';
import '../widgets/submission_progress_bar.dart';
import '../widgets/party_votes_table.dart';
import '../widgets/ec8a_figures_card.dart';
import '../widgets/evidence_preview_card.dart';

enum IReVNavLevel {
  electionSelection,
  nationalOverview,
  zoneOverview,
  stateOverview,
  lgaOverview,
  wardOverview,
  pollingUnitDetail,
}

class PublicResultsPortalScreen extends StatefulWidget {
  const PublicResultsPortalScreen({
    super.key,
    this.service,
  });

  final PublicResultsRemoteService? service;

  @override
  State<PublicResultsPortalScreen> createState() => _PublicResultsPortalScreenState();
}

class _PublicResultsPortalScreenState extends State<PublicResultsPortalScreen> {
  late final PublicResultsRemoteService _service = widget.service ?? PublicResultsRemoteService();

  // Navigation state
  IReVNavLevel _currentLevel = IReVNavLevel.electionSelection;

  // Selected entities along drilldown path
  PublicElection? _selectedElection;
  PublicContestSummary? _selectedContest;
  GeopoliticalZone? _selectedZone;
  PublicGeographyItem? _selectedState;
  PublicGeographyItem? _selectedLga;
  PublicGeographyItem? _selectedWard;
  PublicPollingUnitItem? _selectedPollingUnit;

  // Data cache
  bool _isLoading = true;
  String? _errorMessage;

  List<PublicElection> _elections = [];
  List<PublicContestSummary> _contests = [];
  PublicContestDetail? _contestDetail;
  List<PublicBreakdownItem> _breakdown = [];
  List<PublicRevisionHistoryItem> _history = [];

  // Geographic drilldown lists
  List<PublicGeographyItem> _states = [];
  List<PublicGeographyItem> _lgas = [];
  List<PublicGeographyItem> _wards = [];
  List<PublicPollingUnitItem> _pollingUnits = [];

  // Search & Filter state
  String _searchQuery = '';
  String _puFilter = 'all'; // 'all', 'received', 'pending'
  int _nationalTab = 0; // 0: States, 1: Geopolitical Zones, 2: Candidate Standings
  int _stateTab = 0; // 0: LGAs, 1: Candidate Standings

  @override
  void initState() {
    super.initState();
    _loadInitialData();
  }

  Future<void> _loadInitialData() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final elections = await _service.getPublishedElections();
      _elections = elections;

      if (elections.isNotEmpty) {
        _selectedElection = elections.first;
        final contests = await _service.getPublishedContests(electionId: elections.first.id);
        _contests = contests;

        if (contests.isNotEmpty) {
          _selectedContest = contests.first;
          await _loadContestData(contests.first.id);
          _currentLevel = IReVNavLevel.nationalOverview;
        } else {
          _currentLevel = IReVNavLevel.electionSelection;
        }
      } else {
        _currentLevel = IReVNavLevel.electionSelection;
      }
    } catch (e) {
      _errorMessage = 'Failed to load official published elections: $e';
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _loadContestData(String contestId) async {
    final detail = await _service.getContestResults(contestId);
    final breakdown = await _service.getContestBreakdown(contestId);
    final history = await _service.getContestHistory(contestId);
    final states = await _service.getGeography(contestId: contestId);

    if (mounted) {
      setState(() {
        _contestDetail = detail;
        _breakdown = breakdown;
        _history = history;
        _states = states;
      });
    }
  }

  Future<void> _selectElection(PublicElection election) async {
    setState(() {
      _selectedElection = election;
      _isLoading = true;
    });

    try {
      final contests = await _service.getPublishedContests(electionId: election.id);
      _contests = contests;
      if (contests.isNotEmpty) {
        _selectedContest = contests.first;
        await _loadContestData(contests.first.id);
        _currentLevel = IReVNavLevel.nationalOverview;
      } else {
        _currentLevel = IReVNavLevel.electionSelection;
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _selectContest(PublicContestSummary contest) async {
    setState(() {
      _selectedContest = contest;
      _isLoading = true;
    });

    try {
      await _loadContestData(contest.id);
      _currentLevel = IReVNavLevel.nationalOverview;
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  void _selectZone(GeopoliticalZone zone) {
    setState(() {
      _selectedZone = zone;
      _searchQuery = '';
      _currentLevel = IReVNavLevel.zoneOverview;
    });
  }

  Future<void> _selectState(PublicGeographyItem state) async {
    setState(() {
      _selectedState = state;
      _isLoading = true;
      _searchQuery = '';
    });

    try {
      final lgas = await _service.getGeography(
        contestId: _selectedContest?.id,
        stateCode: state.code,
      );
      _lgas = lgas;
      _currentLevel = IReVNavLevel.stateOverview;
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _selectLga(PublicGeographyItem lga) async {
    setState(() {
      _selectedLga = lga;
      _isLoading = true;
      _searchQuery = '';
    });

    try {
      final wards = await _service.getGeography(
        contestId: _selectedContest?.id,
        stateCode: _selectedState!.code,
        lgaCode: lga.code,
      );
      _wards = wards;
      _currentLevel = IReVNavLevel.lgaOverview;
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _selectWard(PublicGeographyItem ward) async {
    setState(() {
      _selectedWard = ward;
      _isLoading = true;
      _searchQuery = '';
      _puFilter = 'all';
    });

    try {
      final pus = await _service.getWardCombinedPollingUnits(
        _selectedContest!.id,
        _selectedState!.code,
        _selectedLga!.code,
        ward.code,
      );
      _pollingUnits = pus;
      _currentLevel = IReVNavLevel.wardOverview;
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  void _selectPollingUnit(PublicPollingUnitItem pu) {
    setState(() {
      _selectedPollingUnit = pu;
      _currentLevel = IReVNavLevel.pollingUnitDetail;
    });
  }

  void _goBack() {
    setState(() {
      _searchQuery = '';
      switch (_currentLevel) {
        case IReVNavLevel.electionSelection:
          Navigator.of(context).maybePop();
          break;
        case IReVNavLevel.nationalOverview:
          _currentLevel = IReVNavLevel.electionSelection;
          break;
        case IReVNavLevel.zoneOverview:
          _currentLevel = IReVNavLevel.nationalOverview;
          break;
        case IReVNavLevel.stateOverview:
          _currentLevel = _selectedZone != null ? IReVNavLevel.zoneOverview : IReVNavLevel.nationalOverview;
          break;
        case IReVNavLevel.lgaOverview:
          _currentLevel = IReVNavLevel.stateOverview;
          break;
        case IReVNavLevel.wardOverview:
          _currentLevel = IReVNavLevel.lgaOverview;
          break;
        case IReVNavLevel.pollingUnitDetail:
          _currentLevel = IReVNavLevel.wardOverview;
          break;
      }
    });
  }

  void _navigateToLevel(IReVNavLevel level) {
    setState(() {
      _searchQuery = '';
      _currentLevel = level;
    });
  }

  void _showHistoryModal() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) {
        return DraggableScrollableSheet(
          initialChildSize: 0.65,
          maxChildSize: 0.9,
          minChildSize: 0.4,
          expand: false,
          builder: (context, scrollController) {
            return Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          const Icon(Icons.history_edu, color: AppColors.warning, size: 22),
                          const SizedBox(width: 8),
                          Text(
                            'Rule A Revision History',
                            style: AppTextStyles.h3(color: AppColors.textPrimary).copyWith(
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
                      IconButton(
                        icon: const Icon(Icons.close),
                        onPressed: () => Navigator.of(ctx).pop(),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Transparent log of official clerical and mathematical corrections applied to published returns.',
                    style: AppTextStyles.caption(color: AppColors.textSecondary),
                  ),
                  const Divider(height: 24, color: AppColors.border),
                  Expanded(
                    child: _history.isEmpty
                        ? Center(
                            child: Text(
                              'No corrections applied to this published contest.',
                              style: AppTextStyles.bodySmall(color: AppColors.textPlaceholder),
                            ),
                          )
                        : ListView.separated(
                            controller: scrollController,
                            itemCount: _history.length,
                            separatorBuilder: (_, __) => const Divider(height: 16, color: AppColors.border),
                            itemBuilder: (ctx, idx) {
                              final item = _history[idx];
                              return Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                        decoration: BoxDecoration(
                                          color: AppColors.warning.withValues(alpha: 0.15),
                                          borderRadius: BorderRadius.circular(4),
                                        ),
                                        child: Text(
                                          'Rev ${item.previousRevision} → Rev ${item.newRevision}',
                                          style: AppTextStyles.caption(color: AppColors.warning).copyWith(
                                            fontWeight: FontWeight.bold,
                                          ),
                                        ),
                                      ),
                                      Text(
                                        item.correctedAt.split('T').first,
                                        style: AppTextStyles.caption(color: AppColors.textPlaceholder),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    item.summaryDiff,
                                    style: AppTextStyles.bodySmall(color: AppColors.textPrimary).copyWith(
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'Reason: ${item.reason}',
                                    style: AppTextStyles.caption(color: AppColors.textSecondary),
                                  ),
                                ],
                              );
                            },
                          ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  List<BreadcrumbItem> _buildBreadcrumbs() {
    final list = <BreadcrumbItem>[
      BreadcrumbItem(
        label: 'Home',
        onTap: () => _navigateToLevel(IReVNavLevel.electionSelection),
      ),
    ];

    if (_selectedContest != null && _currentLevel != IReVNavLevel.electionSelection) {
      list.add(
        BreadcrumbItem(
          label: _selectedContest!.name,
          onTap: () => _navigateToLevel(IReVNavLevel.nationalOverview),
        ),
      );
    }

    if (_selectedZone != null && _currentLevel.index >= IReVNavLevel.zoneOverview.index) {
      list.add(
        BreadcrumbItem(
          label: _selectedZone!.name,
          onTap: () => _navigateToLevel(IReVNavLevel.zoneOverview),
        ),
      );
    }

    if (_selectedState != null && _currentLevel.index >= IReVNavLevel.stateOverview.index) {
      list.add(
        BreadcrumbItem(
          label: _selectedState!.name,
          onTap: () => _navigateToLevel(IReVNavLevel.stateOverview),
        ),
      );
    }

    if (_selectedLga != null && _currentLevel.index >= IReVNavLevel.lgaOverview.index) {
      list.add(
        BreadcrumbItem(
          label: _selectedLga!.name,
          onTap: () => _navigateToLevel(IReVNavLevel.lgaOverview),
        ),
      );
    }

    if (_selectedWard != null && _currentLevel.index >= IReVNavLevel.wardOverview.index) {
      list.add(
        BreadcrumbItem(
          label: _selectedWard!.name,
          onTap: () => _navigateToLevel(IReVNavLevel.wardOverview),
        ),
      );
    }

    if (_selectedPollingUnit != null && _currentLevel == IReVNavLevel.pollingUnitDetail) {
      list.add(
        BreadcrumbItem(
          label: 'PU ${_selectedPollingUnit!.pollingUnitCode}',
          onTap: null,
        ),
      );
    }

    return list;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: IReVAppBar(
        canGoBack: _currentLevel != IReVNavLevel.electionSelection,
        onBack: _goBack,
        onRefresh: _loadInitialData,
        onOpenHistory: _history.isNotEmpty ? _showHistoryModal : null,
        hasCorrections: _history.isNotEmpty,
        correctionCount: _history.length,
      ),
      body: Column(
        children: [
          // Breadcrumbs Bar
          if (_currentLevel != IReVNavLevel.electionSelection)
            IReVBreadcrumbs(items: _buildBreadcrumbs()),

          // Main Body Content
          Expanded(
            child: _isLoading
                ? const Center(
                    child: CircularProgressIndicator(color: AppColors.primary),
                  )
                : _errorMessage != null
                    ? _buildErrorView()
                    : _buildCurrentLevelView(),
          ),
        ],
      ),
    );
  }

  Widget _buildErrorView() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, size: 48, color: AppColors.error),
            const SizedBox(height: 12),
            Text(
              'Unable to Load Election Results',
              style: AppTextStyles.h3(color: AppColors.textPrimary).copyWith(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            Text(
              _errorMessage ?? 'Network communication error',
              style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 20),
            ElevatedButton.icon(
              onPressed: _loadInitialData,
              icon: const Icon(Icons.refresh),
              label: const Text('Try Again'),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCurrentLevelView() {
    switch (_currentLevel) {
      case IReVNavLevel.electionSelection:
        return _buildElectionSelectionView();
      case IReVNavLevel.nationalOverview:
        return _buildNationalOverviewView();
      case IReVNavLevel.zoneOverview:
        return _buildZoneOverviewView();
      case IReVNavLevel.stateOverview:
        return _buildStateOverviewView();
      case IReVNavLevel.lgaOverview:
        return _buildLgaOverviewView();
      case IReVNavLevel.wardOverview:
        return _buildWardOverviewView();
      case IReVNavLevel.pollingUnitDetail:
        return _buildPollingUnitDetailView();
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // LEVEL 1: ELECTION SELECTION
  // ─────────────────────────────────────────────────────────────────────────────
  Widget _buildElectionSelectionView() {
    if (_elections.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.inbox_outlined, size: 54, color: AppColors.textPlaceholder),
              const SizedBox(height: 12),
              Text(
                'No published results available for this selection.',
                style: AppTextStyles.h3(color: AppColors.textPrimary).copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 6),
              Text(
                'Official election results will appear here as soon as they are published by the electoral commission.',
                textAlign: TextAlign.center,
                style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
              ),
            ],
          ),
        ),
      );
    }

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          'Select an Election',
          style: AppTextStyles.h2(color: AppColors.textPrimary).copyWith(fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 4),
        Text(
          'Browse officially published election results and Form EC8A returns.',
          style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
        ),
        const SizedBox(height: 16),
        for (final election in _elections) ...[
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.border, width: 1),
            ),
            child: InkWell(
              onTap: () => _selectElection(election),
              borderRadius: BorderRadius.circular(10),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: AppColors.primaryLight,
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: Text(
                            election.electionType.toUpperCase(),
                            style: AppTextStyles.caption(color: AppColors.primaryDark).copyWith(
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                        Text(
                          election.date,
                          style: AppTextStyles.caption(color: AppColors.textPlaceholder),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Text(
                      election.title,
                      style: AppTextStyles.h3(color: AppColors.textPrimary).copyWith(fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        const Icon(Icons.check_circle_outline, color: AppColors.primary, size: 16),
                        const SizedBox(width: 6),
                        Text(
                          '${election.publishedContestsCount} published contests',
                          style: AppTextStyles.bodySmall(color: AppColors.textSecondary),
                        ),
                        const Spacer(),
                        const Text(
                          'View Results →',
                          style: TextStyle(
                            color: AppColors.primary,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
        ],
      ],
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // LEVEL 2: NATIONAL DASHBOARD / ELECTION OVERVIEW
  // ─────────────────────────────────────────────────────────────────────────────
  Widget _buildNationalOverviewView() {
    final contest = _selectedContest;
    final detail = _contestDetail;

    final totalPUs = detail?.totalPollingUnits ?? contest?.totalPollingUnits ?? 0;
    final submittedPUs = detail?.submittedPollingUnits ?? contest?.submittedPollingUnits ?? 0;
    final coveragePct = detail?.coveragePercentage ?? contest?.coveragePercentage ?? 0.0;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // Election & Contest Header Card
        Container(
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
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _selectedElection?.title ?? 'Nigeria General Election',
                          style: AppTextStyles.caption(color: AppColors.textSecondary),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          contest?.name ?? 'Presidential Election',
                          style: AppTextStyles.h2(color: AppColors.textPrimary).copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppColors.primaryLight,
                      borderRadius: BorderRadius.circular(6),
                      border: Border.all(color: AppColors.primary.withValues(alpha: 0.3)),
                    ),
                    child: Text(
                      'OFFICIAL',
                      style: AppTextStyles.caption(color: AppColors.primaryDark).copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ],
              ),
              if (_contests.length > 1) ...[
                const SizedBox(height: 12),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: _contests.map((c) {
                      final isSelected = c.id == contest?.id;
                      return Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text(c.name),
                          selected: isSelected,
                          selectedColor: AppColors.primaryLight,
                          labelStyle: TextStyle(
                            color: isSelected ? AppColors.primaryDark : AppColors.textSecondary,
                            fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                          ),
                          onSelected: (_) => _selectContest(c),
                        ),
                      );
                    }).toList(),
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 14),

        // Summary Metric Grid (4 cards)
        IReVSummaryGrid(
          totalPollingUnits: totalPUs,
          submittedPollingUnits: submittedPUs,
          coveragePercentage: coveragePct,
          isPublished: true,
          hasCorrections: _history.isNotEmpty,
        ),
        const SizedBox(height: 14),

        // Results Upload Progress Bar
        SubmissionProgressBar(
          submitted: submittedPUs,
          total: totalPUs,
          percentage: coveragePct,
        ),
        const SizedBox(height: 14),

        // Navigation Tabs (States, Geopolitical Zones, Candidate Standings)
        Container(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.border, width: 1),
          ),
          padding: const EdgeInsets.all(4),
          child: Row(
            children: [
              Expanded(
                child: _buildTabButton(
                  label: 'States (${_states.length})',
                  icon: Icons.map_outlined,
                  isSelected: _nationalTab == 0,
                  onTap: () => setState(() {
                    _nationalTab = 0;
                    _searchQuery = '';
                  }),
                ),
              ),
              Expanded(
                child: _buildTabButton(
                  label: 'Zones (6)',
                  icon: Icons.public_outlined,
                  isSelected: _nationalTab == 1,
                  onTap: () => setState(() {
                    _nationalTab = 1;
                    _searchQuery = '';
                  }),
                ),
              ),
              Expanded(
                child: _buildTabButton(
                  label: 'Standings',
                  icon: Icons.leaderboard_outlined,
                  isSelected: _nationalTab == 2,
                  onTap: () => setState(() => _nationalTab = 2),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        if (_nationalTab == 0) ...[
          // Search Bar for States
          TextField(
            decoration: InputDecoration(
              hintText: 'Search states (e.g. Lagos, Kano, FCT)...',
              prefixIcon: const Icon(Icons.search, size: 20, color: AppColors.textSecondary),
              filled: true,
              fillColor: Colors.white,
              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(8),
                borderSide: const BorderSide(color: AppColors.border),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(8),
                borderSide: const BorderSide(color: AppColors.border),
              ),
            ),
            onChanged: (val) => setState(() => _searchQuery = val.trim().toLowerCase()),
          ),
          const SizedBox(height: 12),
          _buildStatesList(),
        ] else if (_nationalTab == 1) ...[
          Text(
            'Browse by Geopolitical Zone',
            style: AppTextStyles.bodyMedium(color: AppColors.textPrimary).copyWith(
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 8),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 2.2,
            children: GeopoliticalZone.zones.map((zone) {
              return InkWell(
                onTap: () => _selectZone(zone),
                borderRadius: BorderRadius.circular(8),
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: AppColors.border, width: 1),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        zone.name,
                        style: AppTextStyles.bodySmall(color: AppColors.textPrimary).copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '${zone.stateCodes.length} States / FCT',
                        style: AppTextStyles.caption(color: AppColors.textSecondary),
                      ),
                    ],
                  ),
                ),
              );
            }).toList(),
          ),
        ] else if (_nationalTab == 2) ...[
          if (detail != null && detail.partyVotes.isNotEmpty)
            PartyVotesTable(
              partyVotes: detail.partyVotes,
              totalValidVotes: detail.totalValidVotes,
            )
          else
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppColors.border),
              ),
              child: Center(
                child: Text(
                  'No candidate standings recorded yet.',
                  style: AppTextStyles.bodySmall(color: AppColors.textPlaceholder),
                ),
              ),
            ),
        ],
      ],
    );
  }

  Widget _buildTabButton({
    required String label,
    required IconData icon,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
        decoration: BoxDecoration(
          color: isSelected ? AppColors.primary : Colors.transparent,
          borderRadius: BorderRadius.circular(8),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 15,
              color: isSelected ? Colors.white : AppColors.textSecondary,
            ),
            const SizedBox(width: 5),
            Flexible(
              child: Text(
                label,
                style: AppTextStyles.caption(
                  color: isSelected ? Colors.white : AppColors.textPrimary,
                ).copyWith(
                  fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
                  fontSize: 12,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatesList() {
    final filtered = _states.where((s) {
      if (_searchQuery.isEmpty) return true;
      return s.name.toLowerCase().contains(_searchQuery) ||
          s.code.toLowerCase().contains(_searchQuery);
    }).toList();

    // Prioritize states with submitted results (e.g. FCT), then alphabetical
    filtered.sort((a, b) {
      if (a.submittedPollingUnits > 0 && b.submittedPollingUnits == 0) return -1;
      if (a.submittedPollingUnits == 0 && b.submittedPollingUnits > 0) return 1;
      return a.name.compareTo(b.name);
    });

    if (filtered.isEmpty) {
      return Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: AppColors.border),
        ),
        child: Center(
          child: Text(
            'No matching states found.',
            style: AppTextStyles.bodySmall(color: AppColors.textPlaceholder),
          ),
        ),
      );
    }

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.border, width: 1),
      ),
      child: ListView.separated(
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        itemCount: filtered.length,
        separatorBuilder: (_, __) => const Divider(height: 1, color: AppColors.border),
        itemBuilder: (context, idx) {
          final state = filtered[idx];
          return ListTile(
            title: Text(
              state.name,
              style: AppTextStyles.bodyMedium(color: AppColors.textPrimary).copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            subtitle: Text(
              '${state.submittedPollingUnits} / ${state.totalPollingUnits} PUs uploaded (${state.coveragePercentage.toStringAsFixed(1)}%)',
              style: AppTextStyles.caption(color: AppColors.textSecondary),
            ),
            trailing: const Icon(Icons.chevron_right, color: AppColors.textPlaceholder),
            onTap: () => _selectState(state),
          );
        },
      ),
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // LEVEL 3: ZONE OVERVIEW
  // ─────────────────────────────────────────────────────────────────────────────
  Widget _buildZoneOverviewView() {
    final zone = _selectedZone!;
    final statesInZone = _states.where((s) => zone.stateCodes.contains(s.code.toUpperCase())).toList();

    int totalZonePUs = 0;
    int submittedZonePUs = 0;
    for (final s in statesInZone) {
      totalZonePUs += s.totalPollingUnits;
      submittedZonePUs += s.submittedPollingUnits;
    }
    final zonePct = totalZonePUs > 0 ? (submittedZonePUs / totalZonePUs * 100) : 0.0;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // Zone Header Card
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.border, width: 1),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Geopolitical Zone',
                style: AppTextStyles.caption(color: AppColors.textSecondary),
              ),
              Text(
                zone.name,
                style: AppTextStyles.h2(color: AppColors.textPrimary).copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 12),
              SubmissionProgressBar(
                submitted: submittedZonePUs,
                total: totalZonePUs,
                percentage: zonePct,
                title: '${zone.name} Reporting Progress',
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        Text(
          'States in ${zone.name}',
          style: AppTextStyles.bodyMedium(color: AppColors.textPrimary).copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        const SizedBox(height: 10),

        Container(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.border, width: 1),
          ),
          child: ListView.separated(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: statesInZone.length,
            separatorBuilder: (_, __) => const Divider(height: 1, color: AppColors.border),
            itemBuilder: (context, idx) {
              final state = statesInZone[idx];
              return ListTile(
                title: Text(
                  state.name,
                  style: AppTextStyles.bodyMedium(color: AppColors.textPrimary).copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
                subtitle: Text(
                  '${state.submittedPollingUnits} / ${state.totalPollingUnits} PUs uploaded (${state.coveragePercentage.toStringAsFixed(1)}%)',
                  style: AppTextStyles.caption(color: AppColors.textSecondary),
                ),
                trailing: const Icon(Icons.chevron_right, color: AppColors.textPlaceholder),
                onTap: () => _selectState(state),
              );
            },
          ),
        ),
      ],
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // LEVEL 4: STATE OVERVIEW
  // ─────────────────────────────────────────────────────────────────────────────
  Widget _buildStateOverviewView() {
    final state = _selectedState!;

    // Find state-level party vote breakdown if present in breakdown list
    final stateBreakdown = _breakdown.firstWhere(
      (b) => b.entityCode.toUpperCase() == state.code.toUpperCase(),
      orElse: () => PublicBreakdownItem(entityCode: state.code, entityName: state.name, level: 'state'),
    );

    final filteredLgas = _lgas.where((l) {
      if (_searchQuery.isEmpty) return true;
      return l.name.toLowerCase().contains(_searchQuery) ||
          l.code.toLowerCase().contains(_searchQuery);
    }).toList();

    // Prioritize LGAs with submitted results (e.g. MUNICIPAL), then alphabetical
    filteredLgas.sort((a, b) {
      if (a.submittedPollingUnits > 0 && b.submittedPollingUnits == 0) return -1;
      if (a.submittedPollingUnits == 0 && b.submittedPollingUnits > 0) return 1;
      return a.name.compareTo(b.name);
    });

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // State Summary Card
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.border, width: 1),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'State / Federal Capital Territory',
                style: AppTextStyles.caption(color: AppColors.textSecondary),
              ),
              Text(
                state.name,
                style: AppTextStyles.h2(color: AppColors.textPrimary).copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 12),
              SubmissionProgressBar(
                submitted: state.submittedPollingUnits,
                total: state.totalPollingUnits,
                percentage: state.coveragePercentage,
                title: '${state.name} Reporting Progress',
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // If state party votes available, offer navigation tabs
        if (stateBreakdown.partyVotes.isNotEmpty) ...[
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.border, width: 1),
            ),
            padding: const EdgeInsets.all(4),
            child: Row(
              children: [
                Expanded(
                  child: _buildTabButton(
                    label: 'LGAs (${_lgas.length})',
                    icon: Icons.location_city_outlined,
                    isSelected: _stateTab == 0,
                    onTap: () => setState(() {
                      _stateTab = 0;
                      _searchQuery = '';
                    }),
                  ),
                ),
                Expanded(
                  child: _buildTabButton(
                    label: 'State Standings',
                    icon: Icons.leaderboard_outlined,
                    isSelected: _stateTab == 1,
                    onTap: () => setState(() => _stateTab = 1),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
        ],

        if (_stateTab == 0 || stateBreakdown.partyVotes.isEmpty) ...[
          // LGA Section Header
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Local Government Areas (LGAs)',
                style: AppTextStyles.bodyMedium(color: AppColors.textPrimary).copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
              Text(
                '${_lgas.length} LGAs',
                style: AppTextStyles.caption(color: AppColors.textSecondary),
              ),
            ],
          ),
          const SizedBox(height: 10),

          // Search Bar for LGAs
          TextField(
            decoration: InputDecoration(
              hintText: 'Search LGAs in ${state.name}...',
              prefixIcon: const Icon(Icons.search, size: 20, color: AppColors.textSecondary),
              filled: true,
              fillColor: Colors.white,
              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(8),
                borderSide: const BorderSide(color: AppColors.border),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(8),
                borderSide: const BorderSide(color: AppColors.border),
              ),
            ),
            onChanged: (val) => setState(() => _searchQuery = val.trim().toLowerCase()),
          ),
          const SizedBox(height: 12),

          // LGA List
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.border, width: 1),
            ),
            child: filteredLgas.isEmpty
                ? Padding(
                    padding: const EdgeInsets.all(24),
                    child: Center(
                      child: Text(
                        'No matching LGAs found.',
                        style: AppTextStyles.bodySmall(color: AppColors.textPlaceholder),
                      ),
                    ),
                  )
                : ListView.separated(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    itemCount: filteredLgas.length,
                    separatorBuilder: (_, __) => const Divider(height: 1, color: AppColors.border),
                    itemBuilder: (context, idx) {
                      final lga = filteredLgas[idx];
                      return ListTile(
                        title: Text(
                          lga.name,
                          style: AppTextStyles.bodyMedium(color: AppColors.textPrimary).copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        subtitle: Text(
                          '${lga.submittedPollingUnits} / ${lga.totalPollingUnits} PUs uploaded (${lga.coveragePercentage.toStringAsFixed(1)}%)',
                          style: AppTextStyles.caption(color: AppColors.textSecondary),
                        ),
                        trailing: const Icon(Icons.chevron_right, color: AppColors.textPlaceholder),
                        onTap: () => _selectLga(lga),
                      );
                    },
                  ),
          ),
        ] else ...[
          // State-level party votes
          PartyVotesTable(
            partyVotes: stateBreakdown.partyVotes,
            totalValidVotes: stateBreakdown.totalValidVotes,
            title: '${state.name} Candidate Standings',
          ),
        ],
      ],
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // LEVEL 5: LGA OVERVIEW
  // ─────────────────────────────────────────────────────────────────────────────
  Widget _buildLgaOverviewView() {
    final lga = _selectedLga!;

    final filteredWards = _wards.where((w) {
      if (_searchQuery.isEmpty) return true;
      return w.name.toLowerCase().contains(_searchQuery) ||
          w.code.toLowerCase().contains(_searchQuery);
    }).toList();

    // Prioritize wards with submitted results (e.g. CITY CENTRE), then alphabetical
    filteredWards.sort((a, b) {
      if (a.submittedPollingUnits > 0 && b.submittedPollingUnits == 0) return -1;
      if (a.submittedPollingUnits == 0 && b.submittedPollingUnits > 0) return 1;
      return a.name.compareTo(b.name);
    });

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // LGA Summary Card
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.border, width: 1),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${_selectedState?.name ?? ''} • Local Government Area',
                style: AppTextStyles.caption(color: AppColors.textSecondary),
              ),
              Text(
                lga.name,
                style: AppTextStyles.h2(color: AppColors.textPrimary).copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 12),
              SubmissionProgressBar(
                submitted: lga.submittedPollingUnits,
                total: lga.totalPollingUnits,
                percentage: lga.coveragePercentage,
                title: '${lga.name} Reporting Progress',
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // Wards Section Header
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'Registration Areas / Wards',
              style: AppTextStyles.bodyMedium(color: AppColors.textPrimary).copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            Text(
              '${_wards.length} Wards',
              style: AppTextStyles.caption(color: AppColors.textSecondary),
            ),
          ],
        ),
        const SizedBox(height: 10),

        // Search Bar for Wards
        TextField(
          decoration: InputDecoration(
            hintText: 'Search wards in ${lga.name}...',
            prefixIcon: const Icon(Icons.search, size: 20, color: AppColors.textSecondary),
            filled: true,
            fillColor: Colors.white,
            contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(8),
              borderSide: const BorderSide(color: AppColors.border),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(8),
              borderSide: const BorderSide(color: AppColors.border),
            ),
          ),
          onChanged: (val) => setState(() => _searchQuery = val.trim().toLowerCase()),
        ),
        const SizedBox(height: 12),

        // Wards List
        Container(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.border, width: 1),
          ),
          child: filteredWards.isEmpty
              ? Padding(
                  padding: const EdgeInsets.all(24),
                  child: Center(
                    child: Text(
                      'No matching wards found.',
                      style: AppTextStyles.bodySmall(color: AppColors.textPlaceholder),
                    ),
                  ),
                )
              : ListView.separated(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: filteredWards.length,
                  separatorBuilder: (_, __) => const Divider(height: 1, color: AppColors.border),
                  itemBuilder: (context, idx) {
                    final ward = filteredWards[idx];
                    return ListTile(
                      title: Text(
                        ward.name,
                        style: AppTextStyles.bodyMedium(color: AppColors.textPrimary).copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      subtitle: Text(
                        '${ward.submittedPollingUnits} / ${ward.totalPollingUnits} PUs uploaded (${ward.coveragePercentage.toStringAsFixed(1)}%)',
                        style: AppTextStyles.caption(color: AppColors.textSecondary),
                      ),
                      trailing: const Icon(Icons.chevron_right, color: AppColors.textPlaceholder),
                      onTap: () => _selectWard(ward),
                    );
                  },
                ),
        ),
      ],
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // LEVEL 6: WARD OVERVIEW & POLLING UNIT LIST
  // ─────────────────────────────────────────────────────────────────────────────
  Widget _buildWardOverviewView() {
    final ward = _selectedWard!;

    final receivedCount = _pollingUnits.where((p) => p.isSubmitted).length;
    final pendingCount = (_pollingUnits.length - receivedCount).clamp(0, _pollingUnits.length);
    final pct = _pollingUnits.isNotEmpty ? (receivedCount / _pollingUnits.length * 100) : 0.0;

    final filteredPUs = _pollingUnits.where((p) {
      if (_puFilter == 'received' && !p.isSubmitted) return false;
      if (_puFilter == 'pending' && p.isSubmitted) return false;

      if (_searchQuery.isNotEmpty) {
        return p.pollingUnitName.toLowerCase().contains(_searchQuery) ||
            p.pollingUnitCode.toLowerCase().contains(_searchQuery) ||
            p.delimitationCode.toLowerCase().contains(_searchQuery);
      }
      return true;
    }).toList();

    // Prioritize received PUs first, then by PU code
    filteredPUs.sort((a, b) {
      if (a.isSubmitted && !b.isSubmitted) return -1;
      if (!a.isSubmitted && b.isSubmitted) return 1;
      return a.pollingUnitCode.compareTo(b.pollingUnitCode);
    });

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // Ward Summary Card
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.border, width: 1),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${_selectedState?.name ?? ''} • ${_selectedLga?.name ?? ''} • Ward',
                style: AppTextStyles.caption(color: AppColors.textSecondary),
              ),
              Text(
                ward.name,
                style: AppTextStyles.h2(color: AppColors.textPrimary).copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 12),
              SubmissionProgressBar(
                submitted: receivedCount,
                total: _pollingUnits.length,
                percentage: pct,
                title: '${ward.name} Results Progress',
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // Filter Chips (All, Received, Pending)
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              ChoiceChip(
                label: Text('All (${_pollingUnits.length})'),
                selected: _puFilter == 'all',
                selectedColor: AppColors.primaryLight,
                labelStyle: TextStyle(
                  color: _puFilter == 'all' ? AppColors.primaryDark : AppColors.textSecondary,
                  fontWeight: _puFilter == 'all' ? FontWeight.bold : FontWeight.normal,
                ),
                onSelected: (_) => setState(() => _puFilter = 'all'),
              ),
              const SizedBox(width: 8),
              ChoiceChip(
                label: Text('Received ($receivedCount)'),
                selected: _puFilter == 'received',
                selectedColor: AppColors.primaryLight,
                labelStyle: TextStyle(
                  color: _puFilter == 'received' ? AppColors.primaryDark : AppColors.textSecondary,
                  fontWeight: _puFilter == 'received' ? FontWeight.bold : FontWeight.normal,
                ),
                onSelected: (_) => setState(() => _puFilter = 'received'),
              ),
              const SizedBox(width: 8),
              ChoiceChip(
                label: Text('Pending ($pendingCount)'),
                selected: _puFilter == 'pending',
                selectedColor: AppColors.warningLight,
                labelStyle: TextStyle(
                  color: _puFilter == 'pending' ? AppColors.warning : AppColors.textSecondary,
                  fontWeight: _puFilter == 'pending' ? FontWeight.bold : FontWeight.normal,
                ),
                onSelected: (_) => setState(() => _puFilter = 'pending'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Search Bar for Polling Units
        TextField(
          decoration: InputDecoration(
            hintText: 'Search polling unit by name or code (e.g. 001)...',
            prefixIcon: const Icon(Icons.search, size: 20, color: AppColors.textSecondary),
            filled: true,
            fillColor: Colors.white,
            contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(8),
              borderSide: const BorderSide(color: AppColors.border),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(8),
              borderSide: const BorderSide(color: AppColors.border),
            ),
          ),
          onChanged: (val) => setState(() => _searchQuery = val.trim().toLowerCase()),
        ),
        const SizedBox(height: 12),

        // Polling Units Cards List
        if (filteredPUs.isEmpty)
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.border),
            ),
            child: Center(
              child: Text(
                'No polling units match your filter or search.',
                style: AppTextStyles.bodySmall(color: AppColors.textPlaceholder),
              ),
            ),
          )
        else
          ListView.separated(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: filteredPUs.length,
            separatorBuilder: (_, __) => const SizedBox(height: 10),
            itemBuilder: (context, idx) {
              final pu = filteredPUs[idx];
              final isReceived = pu.isSubmitted;

              return Container(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(
                    color: isReceived ? AppColors.primary.withValues(alpha: 0.3) : AppColors.border,
                    width: isReceived ? 1.5 : 1,
                  ),
                ),
                child: InkWell(
                  onTap: isReceived ? () => _selectPollingUnit(pu) : null,
                  borderRadius: BorderRadius.circular(10),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                              decoration: BoxDecoration(
                                color: const Color(0xFFF0F3F1),
                                borderRadius: BorderRadius.circular(4),
                              ),
                              child: Text(
                                'PU ${pu.pollingUnitCode} • ${pu.delimitationCode.isNotEmpty ? pu.delimitationCode : "${_selectedState?.code}-${_selectedLga?.code}-${_selectedWard?.code}-${pu.pollingUnitCode}"}',
                                style: AppTextStyles.caption(color: AppColors.textPrimary).copyWith(
                                  fontWeight: FontWeight.bold,
                                  fontFamily: 'monospace',
                                ),
                              ),
                            ),
                            // Status Badge
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: isReceived ? AppColors.primaryLight : AppColors.warningLight,
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    isReceived ? Icons.check_circle : Icons.schedule,
                                    size: 14,
                                    color: isReceived ? AppColors.primary : AppColors.warning,
                                  ),
                                  const SizedBox(width: 4),
                                  Text(
                                    isReceived ? 'RECEIVED' : 'PENDING',
                                    style: AppTextStyles.caption(
                                      color: isReceived ? AppColors.primaryDark : AppColors.warning,
                                    ).copyWith(fontWeight: FontWeight.w800, fontSize: 11),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        Text(
                          pu.pollingUnitName,
                          style: AppTextStyles.bodyMedium(color: AppColors.textPrimary).copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 8),
                        if (isReceived) ...[
                          Row(
                            children: [
                              Text(
                                'Valid Votes: ${pu.totalValidVotes}',
                                style: AppTextStyles.caption(color: AppColors.textSecondary).copyWith(
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              if (pu.revision > 1) ...[
                                const SizedBox(width: 8),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                                  decoration: BoxDecoration(
                                    color: AppColors.warning,
                                    borderRadius: BorderRadius.circular(3),
                                  ),
                                  child: Text(
                                    'Rev ${pu.revision}',
                                    style: AppTextStyles.caption(color: Colors.white).copyWith(
                                      fontSize: 10,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                              ],
                              const Spacer(),
                              Row(
                                mainAxisSize: MainAxisSize.min,
                                children: const [
                                  Text(
                                    'View Form EC8A',
                                    style: TextStyle(
                                      color: AppColors.primary,
                                      fontWeight: FontWeight.bold,
                                      fontSize: 13,
                                    ),
                                  ),
                                  SizedBox(width: 4),
                                  Icon(Icons.arrow_forward, size: 14, color: AppColors.primary),
                                ],
                              ),
                            ],
                          ),
                        ] else ...[
                          Text(
                            'Awaiting Presiding Officer result submission from polling unit.',
                            style: AppTextStyles.caption(color: AppColors.textPlaceholder),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
      ],
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // LEVEL 7: POLLING UNIT DETAIL (FORM EC8A FIGURES & EVIDENCE)
  // ─────────────────────────────────────────────────────────────────────────────
  Widget _buildPollingUnitDetailView() {
    final pu = _selectedPollingUnit!;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // Polling Unit Header Card
        Container(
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
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: AppColors.primaryLight,
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text(
                      'OFFICIAL POLLING UNIT RETURN',
                      style: AppTextStyles.caption(color: AppColors.primaryDark).copyWith(
                        fontWeight: FontWeight.w800,
                        fontSize: 11,
                      ),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: AppColors.primaryLight,
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.verified, color: AppColors.primary, size: 14),
                        const SizedBox(width: 4),
                        Text(
                          'PUBLISHED',
                          style: AppTextStyles.caption(color: AppColors.primaryDark).copyWith(
                            fontWeight: FontWeight.bold,
                            fontSize: 11,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                pu.pollingUnitName,
                style: AppTextStyles.h2(color: AppColors.textPrimary).copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 6),
              Text(
                'Delimitation: ${pu.delimitationCode} • State: ${_selectedState?.name ?? pu.stateCode} • LGA: ${_selectedLga?.name ?? pu.lgaCode} • Ward: ${_selectedWard?.name ?? pu.wardCode}',
                style: AppTextStyles.caption(color: AppColors.textSecondary),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // EC8A Ballot Figures Summary Card
        EC8AFiguresCard(
          registeredVoters: pu.registeredVoters,
          accreditedVoters: pu.accreditedVoters,
          ballotsIssued: pu.ballotsIssued,
          ballotsUnused: pu.ballotsUnused,
          spoiledBallots: pu.spoiledBallots,
          rejectedBallots: pu.rejectedBallots,
          totalValidVotes: pu.totalValidVotes,
          totalVotesCast: pu.totalVotesCast,
          confirmationCode: pu.confirmationCode,
          serverTimestamp: pu.serverTimestamp,
          revision: pu.revision,
        ),
        const SizedBox(height: 14),

        // Station Party Votes Table
        PartyVotesTable(
          partyVotes: pu.partyVotes,
          totalValidVotes: pu.totalValidVotes,
          title: 'Station Form EC8A Candidate Votes',
        ),
        const SizedBox(height: 14),

        // Official Scanned Evidence Card
        EvidencePreviewCard(
          evidenceList: pu.evidence,
          stationTitle: pu.pollingUnitName,
          delimitationCode: pu.delimitationCode,
          baseUrl: _service.baseUrl,
          contestId: _selectedContest?.id ?? '',
        ),
        const SizedBox(height: 24),
      ],
    );
  }
}
