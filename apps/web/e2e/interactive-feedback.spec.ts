import { expect, test, type Locator, type Page } from '@playwright/test';
import { messages } from '@/messages/pt-BR';

const style = (locator: Locator, property: string) =>
  locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

async function pressAndRead(page: Page, button: Locator, settledScale?: string) {
  await button.hover();
  await page.mouse.down();
  // Computed styles report the in-between value while a transition runs.
  if (settledScale) await expect.poll(() => style(button, 'scale')).toBe(settledScale);
  const pressed = {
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
    const toggle = main.getByRole('button', { name: messages.auth.showPassword });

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

    expect((await pressAndRead(page, submit, '0.98')).scale).toBe('0.98');
  });

  test('a disabled button shows the not-allowed cursor', async ({ page }) => {
    await page.goto('/login');
    const submit = page.getByRole('main').getByRole('button', { name: messages.auth.signIn.submit });
    await submit.evaluate((element) => element.setAttribute('disabled', ''));
    expect(await style(submit, 'cursor')).toBe('not-allowed');
  });

  test('reduced motion from the system drops the press scale and the transition', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/login');
    const submit = page.getByRole('main').getByRole('button', { name: messages.auth.signIn.submit });
    expect(await pressAndRead(page, submit)).toEqual({ scale: 'none', transition: 'none' });
  });

  test('reduced motion from data-motion drops the press scale and the transition', async ({ page }) => {
    await page.goto('/login');
    await page.evaluate(() => document.documentElement.setAttribute('data-motion', 'reduced'));
    const submit = page.getByRole('main').getByRole('button', { name: messages.auth.signIn.submit });
    expect(await pressAndRead(page, submit)).toEqual({ scale: 'none', transition: 'none' });
    expect(await style(submit, 'transition-duration')).toBe('0s');
  });
});
