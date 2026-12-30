import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ComponentsCatalog } from '@/dev/components-catalog';
import { loadMapImage } from '@/features/map/lib/map-images';
import { devMessages } from '@/messages/dev.pt-BR';

// Each load waits until the test answers it, in any order.
const mockPending = new Map<string, (image: string) => void>();
jest.mock('@/features/map/lib/map-images', () => ({
  loadMapImage: jest.fn(
    (mode: string, period: string) => new Promise<string>((resolve) => mockPending.set(`${mode}-${period}`, resolve)),
  ),
}));
const loadImage = jest.mocked(loadMapImage);

const HIDDEN = { includeHiddenElements: true };
/** The map section is the catalog's last: its button, when another section has one of the same name (the theme "Noite"). */
const mapButton = (name: string) => screen.getAllByRole('button', { name }).at(-1)!;
const periods = devMessages.map.periods;

async function renderCatalog() {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <ComponentsCatalog timeZone="America/Sao_Paulo" now={new Date('2026-12-22T13:00:00Z')} />
    </SafeAreaProvider>,
  );
}

const answer = (key: string) =>
  act(async () => {
    mockPending.get(key)?.(key);
  });
const shownMap = () => screen.queryAllByTestId(/^map-image-/, HIDDEN).map((image) => image.props.testID);

afterEach(() => {
  jest.restoreAllMocks();
  mockPending.clear();
  loadImage.mockClear();
});

describe('switching the period quickly (ADR-011)', () => {
  it('a load that answers late never takes the place of the newer period', async () => {
    await renderCatalog();
    await answer('child-morning');
    expect(shownMap()).toEqual(['map-image-child-morning']);

    await fireEvent.press(mapButton(periods.afternoon));
    await fireEvent.press(mapButton(periods.night));
    // The night answers first; the afternoon, asked before, answers after it.
    await answer('child-night');
    expect(shownMap()).toEqual(['map-image-child-night']);
    await answer('child-afternoon');
    expect(shownMap()).toEqual(['map-image-child-night']);
  });

  it('while the new period loads, the previous map stays (no empty flash); then the new one shows', async () => {
    await renderCatalog();
    await answer('child-morning');
    await fireEvent.press(mapButton(periods.evening));
    expect(shownMap()).toEqual(['map-image-child-morning']);
    await answer('child-evening');
    expect(shownMap()).toEqual(['map-image-child-evening']);
    await fireEvent.press(mapButton(devMessages.map.modes.teen));
    await answer('teen-evening');
    expect(shownMap()).toEqual(['map-image-teen-evening']);
    expect(loadImage.mock.calls.map(([mode, period]) => `${mode}-${period}`)).toEqual(['child-morning', 'child-evening', 'teen-evening']);
  });
});
