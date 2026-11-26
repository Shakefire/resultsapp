export type GapRecord = {
  id: string
  kind: 'not-implemented' | 'mismatch' | 'blocked' | 'ui-only' | 'api-only'
  detail: string
}

export const knownGaps: GapRecord[] = [
  {
    id: 'forensics',
    kind: 'not-implemented',
    detail:
      'backend/src/app.ts answers every /api/v2/forensics/* request with HTTP 501 PHASE_BOUNDARY_RESTRICTION.',
  },
  {
    id: 'result-decision',
    kind: 'not-implemented',
    detail:
      'AdminReviewService posts /api/v2/results/:id/decision and ignores failures. The results router has no decision route.',
  },
  {
    id: 'constituencies',
    kind: 'api-only',
    detail:
      'The constituencies table is created in drizzle/0000 and mapped in schema/elections.ts. No HTTP write routes are registered.',
  },
  {
    id: 'results-tab-screen',
    kind: 'ui-only',
    detail:
      'results_tab_screen.dart is not referenced by AppRouter or the live polling-unit dashboard. Live tabs are Home, Collection, Submissions, and Profile.',
  },
  {
    id: 'location-verification-screen',
    kind: 'ui-only',
    detail:
      'location_verification_screen.dart is not imported by ResultSubmissionFlowScreen. The live steps are figures, photo, video, and review.',
  },
  {
    id: 'notifications',
    kind: 'api-only',
    detail:
      'admin_notifications rows are written from result submission and the queue consumer. There is no notifications HTTP route and no notifications screen in AppRouter.',
  },
  {
    id: 'hardcoded-publication-contest',
    kind: 'mismatch',
    detail:
      'AdminReviewService posts /api/v2/admin/publications/CONT-PRES-2027/publish instead of the contest the operator selected. The harness does not call publish.',
  },
  {
    id: 'hardcoded-report-election',
    kind: 'mismatch',
    detail:
      'When the elections request fails, AdminReviewService falls back to a hardcoded ELEC-GEN-2027 report target.',
  },
  {
    id: 'officer-name-fallback',
    kind: 'mismatch',
    detail:
      'Polling-unit home substitutes a hardcoded personal name when the signed-in user has no fullName.',
  },
  {
    id: 'collection-card-title',
    kind: 'mismatch',
    detail: 'The collection tab card title is hardcoded to Presidential Election 2027.',
  },
  {
    id: 'web-route-addressability',
    kind: 'blocked',
    detail:
      'MaterialApp does not use a path URL strategy. Access denied and the unknown-route screen exist in AppRouter, and Chrome cannot open them by URL.',
  },
]
