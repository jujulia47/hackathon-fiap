import { expect, test, type Locator, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';

const style = (locator: Locator, property: string) =>
  locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

/** The press of the design system: the button moves down 1px (border-thin), with no scale. */
const PRESSED = '0px 1px';

async function pressAndRead(page: Page, button: Locator) {
  await button.hover();
  await page.mouse.down();
  // Computed styles report the in-between value while a transition runs.
  await expect.poll(() => style(button, 'translate')).toBe(PRESSED);
  const pressed = {
    translate: await style(button, 'translate'),
    scale: await style(button, 'scale'),
    transition: await style(button, 'transition-property'),
  };
  await page.mouse.up();
  return pressed;
}

test.describe('feedback on hover and press', () => {
  test('primary button, link and password toggle react to the mouse', async ({ page }) => {
    await page.goto('/login');
    const main = page.getByRole('main');
    const submit = main.getByRole('button', { name: messages.auth.signIn.submit });
    const link = main.getByRole('link', { name: messages.auth.signIn.signUpLink });
    const toggle = main.getByRole('button', { name: messages.ui.showPassword });

    expect(await style(submit, 'cursor')).toBe('pointer');
    expect(await style(link, 'cursor')).toBe('pointer');
    expect(await style(toggle, 'cursor')).toBe('pointer');

    const submitBackground = await style(submit, 'background-color');
    await submit.hover();
    await expect.poll(() => style(submit, 'background-color')).not.toBe(submitBackground);
    expect(await style(submit, 'transition-duration')).toBe('0.15s');

    const linkThickness = await style(link, 'text-decoration-thickness');
    await link.hover();
    await expect.poll(() => style(link, 'text-decoration-thickness')).not.toBe(linkThickness);

    const toggleBackground = await style(toggle, 'background-color');
    await toggle.hover();
    await expect.poll(() => style(toggle, 'background-color')).not.toBe(toggleBackground);

    expect(await pressAndRead(page, submit)).toMatchObject({ translate: PRESSED, scale: 'none' });
  });

  test('a disabled button shows the not-allowed cursor', async ({ page }) => {
    await page.goto('/login');
    const submit = page.getByRole('main').getByRole('button', { name: messages.auth.signIn.submit });
    await submit.evaluate((element) => element.setAttribute('disabled', ''));
    expect(await style(submit, 'cursor')).toBe('not-allowed');
  });

  // The 1px step is a change of place, not an animation: it stays; only the transition goes.
  test('reduced motion from the system drops the transition, the press still steps down', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/login');
    const submit = page.getByRole('main').getByRole('button', { name: messages.auth.signIn.submit });
    expect(await pressAndRead(page, submit)).toEqual({ translate: PRESSED, scale: 'none', transition: 'none' });
  });

  test('reduced motion from data-motion drops the transition, the press still steps down', async ({ page }) => {
    await page.goto('/login');
    await page.evaluate(() => document.documentElement.setAttribute('data-motion', 'reduced'));
    const submit = page.getByRole('main').getByRole('button', { name: messages.auth.signIn.submit });
    expect(await pressAndRead(page, submit)).toEqual({ translate: PRESSED, scale: 'none', transition: 'none' });
    expect(await style(submit, 'transition-duration')).toBe('0s');
  });
});
