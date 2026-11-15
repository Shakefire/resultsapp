// test/public_portal_test.dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:smart_electoral_results_app/features/public/models/public_result_models.dart';
import 'package:smart_electoral_results_app/features/public/services/public_results_remote_service.dart';
import 'package:smart_electoral_results_app/features/public/presentation/screens/public_results_portal_screen.dart';

void main() {
  group('Phase 7 Public Results Models Tests', () {
    test('PublicElection fromJson deserializes properly', () {
      final json = {
        'id': 'elec-2027',
        'title': '2027 Nigerian General Election',
        'electionType': 'general',
        'date': '2027-02-27',
        'publishedContestsCount': 2,
      };

      final election = PublicElection.fromJson(json);
      expect(election.id, 'elec-2027');
      expect(election.title, '2027 Nigerian General Election');
      expect(election.electionType, 'general');
      expect(election.date, '2027-02-27');
      expect(election.publishedContestsCount, 2);
    });

    test('PublicContestSummary fromJson deserializes properly', () {
      final json = {
        'id': 'cont-pres-2027',
        'electionId': 'elec-2027',
        'name': 'Presidential Election',
        'code': 'PRES-2027',
        'level': 'national',
        'publishedAt': '2027-02-28T12:00:00Z',
        'hasCorrections': true,
        'correctionCount': 1,
        'totalPollingUnits': 176846,
        'submittedPollingUnits': 150000,
        'coveragePercentage': 84.82,
        'totalValidVotes': 24000000,
        'totalVotesCast': 24500000,
      };

      final contest = PublicContestSummary.fromJson(json);
      expect(contest.id, 'cont-pres-2027');
      expect(contest.hasCorrections, true);
      expect(contest.totalPollingUnits, 176846);
      expect(contest.coveragePercentage, 84.82);
    });

    test('PublicContestDetail fromJson parses complex hierarchy', () {
      final json = {
        'contest': {
          'id': 'cont-pres',
          'name': 'Presidential Election',
          'code': 'PRES-2027',
          'level': 'national',
          'hasCorrections': true,
          'correctionCount': 2,
          'publishedAt': '2027-02-28T12:00:00Z',
        },
        'aggregate': {
          'entityName': 'Federation of Nigeria',
          'entityCode': 'NATIONAL',
          'registeredVoters': 93469008,
          'accreditedVoters': 25000000,
          'totalValidVotes': 24000000,
          'totalVotesCast': 24500000,
          'rejectedBallots': 500000,
          'turnoutPercentage': 26.75,
          'reportingCoverage': {
            'totalPollingUnits': 176846,
            'submittedPollingUnits': 160000,
            'outstandingPollingUnits': 16846,
            'coveragePercentage': 90.47,
          },
          'partyVotes': [
            {
              'partyCode': 'APC',
              'partyName': 'All Progressives Congress',
              'candidateName': 'Candidate Alpha',
              'voteCount': 12000000,
              'percentage': 50.0,
            },
            {
              'partyCode': 'PDP',
              'partyName': 'Peoples Democratic Party',
              'candidateName': 'Candidate Beta',
              'voteCount': 12000000,
              'percentage': 50.0,
            },
          ],
        },
      };

      final detail = PublicContestDetail.fromJson(json);
      expect(detail.contestId, 'cont-pres');
      expect(detail.hasCorrections, true);
      expect(detail.partyVotes.length, 2);
      expect(detail.partyVotes.first.partyCode, 'APC');
      expect(detail.partyVotes.first.voteCount, 12000000);
      expect(detail.coveragePercentage, 90.47);
    });

    test('PublicRevisionHistoryItem deserializes properly', () {
      final json = {
        'id': 'hist-1',
        'previousRevision': 1,
        'newRevision': 2,
        'summaryDiff': 'Valid votes 500 -> 520',
        'reason': 'Audit reconciliation',
        'correctedBy': 'admin.super',
        'correctedAt': '2027-02-28T15:00:00Z',
      };

      final hist = PublicRevisionHistoryItem.fromJson(json);
      expect(hist.previousRevision, 1);
      expect(hist.newRevision, 2);
      expect(hist.reason, 'Audit reconciliation');
      expect(hist.correctedBy, 'admin.super');
    });
  });

  group('Phase 7 Remote Service Tests', () {
    final service = PublicResultsRemoteService(enableNetwork: false);

    test('getPublishedElections returns fallback data when offline', () async {
      final elections = await service.getPublishedElections();
      expect(elections.isNotEmpty, true);
      expect(elections.first.title, contains('General Election'));
    });

    test('getPublishedContests returns fallback contests', () async {
      final contests = await service.getPublishedContests();
      expect(contests.isNotEmpty, true);
      expect(contests.first.code, 'PRES-2027');
    });

    test('getContestResults returns fallback contest details', () async {
      final detail = await service.getContestResults('cont-pres-2027');
      expect(detail, isNotNull);
      expect(detail!.contestName, contains('Presidential Election'));
      expect(detail.partyVotes.length, 3);
    });

    test('getContestBreakdown returns state rollups', () async {
      final breakdown = await service.getContestBreakdown('cont-pres-2027');
      expect(breakdown.length, 3);
      expect(breakdown.any((b) => b.entityCode == 'FC'), true);
    });

    test('exportContestCsv returns valid CSV format', () async {
      final csv = await service.exportContestCsv('cont-pres-2027');
      expect(csv.contains('Level,Entity Code,Entity Name'), true);
      expect(csv.contains('Federal Capital Territory'), true);
    });
  });

  group('Phase 7 Public Results Screen Tests', () {
    testWidgets('PublicResultsPortalScreen renders correctly with official transparency UI', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: PublicResultsPortalScreen(),
        ),
      );

      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));

      expect(find.text('Public Results Portal'), findsOneWidget);
      expect(find.text('INEC Official Transparency'), findsOneWidget);
      expect(find.text('OFFICIAL PUBLISHED'), findsOneWidget);
      expect(find.text('Candidate & Party Results'), findsOneWidget);
      expect(find.text('Territorial Breakdown'), findsOneWidget);
    });
  });
}
