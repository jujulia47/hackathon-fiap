import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { colors } from '@hackathon/tokens';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ComponentsCatalog } from '@/dev/components-catalog';
import { devMessages } from '@/messages/dev.pt-BR';
import { fabricStyleProblems } from '@/testing/fabric-styles';
import { notificationsMock } from '@/testing/notifications';

/** Explicit time zone and "now", so the auto theme never depends on the machine's zone or clock. */
const SAO_PAULO = 'America/Sao_Paulo';
const AFTERNOON_IN_SAO_PAULO = new Date('2026-12-22T18:00:00Z');

afterEach(() => {
  jest.restoreAllMocks();
});

async function renderCatalog() {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <ComponentsCatalog timeZone={SAO_PAULO} now={AFTERNOON_IN_SAO_PAULO} />
    </SafeAreaProvider>,
  );
}

describe('ComponentsCatalog', () => {
  it('shows every section and switches theme and text size', async () => {
    await renderCatalog();
    for (const title of Object.values(devMessages.sections)) {
      expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    }

    await fireEvent.press(screen.getByRole('button', { name: devMessages.themeNames['contrast-dark'] }));
    const title = screen.getByRole('header', { name: devMessages.catalogTitle });
    expect(StyleSheet.flatten(title.props.style).color).toBe(colors['contrast-dark'].ink);

    await fireEvent.press(screen.getByRole('button', { name: devMessages.fontScaleLevel(4) }));
    expect(StyleSheet.flatten(screen.getByRole('header', { name: devMessages.catalogTitle }).props.style).fontSize).toBe(60);
  });

  // B3-9b: the TaskCard had transform: undefined when released; Fabric (Android, new architecture)
  // turned it into null and processTransform threw. Every Pressable is read released and pressed.
  it('renders no style Fabric refuses: every TaskCard state, StatusMark, ProgressRing, TabBar, CategorySquare, Button', async () => {
    await renderCatalog();
    expect(screen.getAllByTestId('status-mark', { includeHiddenElements: true }).length).toBeGreaterThanOrEqual(6);
    expect(screen.getAllByTestId('progress-ring', { includeHiddenElements: true }).length).toBeGreaterThanOrEqual(3);
    expect(fabricStyleProblems(screen.container)).toEqual([]);
  });

  it('"Testar lembrete em 10 s": one reminder in 10 s, outside the app\'s ids (the sync never cancels it); denied says so', async () => {
    const notifications = notificationsMock();
    notifications.reset('undetermined', 'granted');
    await renderCatalog();
    await fireEvent.press(screen.getByRole('button', { name: devMessages.testReminder.button }));
    expect(await screen.findByText(devMessages.testReminder.scheduled)).toBeOnTheScreen();
    expect(notifications.scheduled()).toEqual([
      expect.objectContaining({
        identifier: 'dev-test-reminder',
        content: expect.objectContaining({ title: devMessages.testReminder.title }),
        trigger: expect.objectContaining({ type: 'timeInterval', seconds: 10 }),
      }),
    ]);

    notifications.reset('denied');
    await fireEvent.press(screen.getByRole('button', { name: devMessages.testReminder.button }));
    expect(await screen.findByText(devMessages.testReminder.denied)).toBeOnTheScreen();
    expect(notifications.scheduled()).toEqual([]);
  });
});
