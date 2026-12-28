// Test-only fixture: one page of the test runs without Realtime, the app unchanged.
//
// Why: a test of a version conflict needs a tab that still holds the version it read. With the
// channel on, the change made in the other tab may reach this one before the click (Realtime reads
// the list again), and then there is no conflict to show: the test passed or failed by timing. The
// Realtime socket of this page only is answered by Playwright and never reaches Supabase, so the
// channel never joins and nothing arrives; every other page, and the app's code, keep Realtime.
import type { Page } from '@playwright/test';

/** The Supabase Realtime socket (supabase-js opens /realtime/v1/websocket). */
const REALTIME_SOCKET = /\/realtime\/v1\/websocket/;

/** Call before page.goto: the page's Realtime socket opens, but no message comes or goes. */
export async function withoutRealtime(page: Page) {
  // Not connecting to the server: Playwright plays the server, and this one says nothing.
  await page.routeWebSocket(REALTIME_SOCKET, () => {});
}
