import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** The rules of WCAG 2.2, levels A and AA (axe tags each rule with the version that added it). */
export const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

/**
 * Runs axe on the page as it is now and fails with one line per violation: the rule, its impact and
 * where. Routes visited before stay mounted but hidden (Cache Components); axe skips hidden content.
 */
export async function expectAccessible(page: Page, screen: string) {
  // A color in the middle of a transition (a button that just changed variant) is not the color the
  // person reads: wait for the animations and transitions to finish before measuring the contrast.
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'));
  const results = await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze();
  const violations = results.violations.map(
    (violation) => `${violation.id} (${violation.impact}): ${violation.nodes.map((node) => node.target.join(' ')).join(' | ')}`,
  );
  expect(violations, `axe on ${screen}`).toEqual([]);
}
