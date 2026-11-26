import { test } from '../helpers/fixtures'
import { notImplemented, tag } from '../helpers/guard'

test('results tab screen is outside live navigation', async ({}, testInfo) => {
  tag(testInfo, 'navigation', 'anonymous')
  notImplemented(
    'results_tab_screen.dart is not mounted by AppRouter or the polling-unit tab switch.',
  )
})

test('location verification screen is outside the live submission flow', async ({}, testInfo) => {
  tag(testInfo, 'navigation', 'anonymous')
  notImplemented(
    'location_verification_screen.dart is not a step in ResultSubmissionFlowScreen. Live steps are figures, photo, video, and review.',
  )
})
