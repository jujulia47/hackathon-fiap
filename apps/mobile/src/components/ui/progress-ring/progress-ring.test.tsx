import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { colors } from '@hackathon/tokens';
import { screen } from '@testing-library/react-native';
import { processColor } from 'react-native';

import { ProgressRing } from '@/components/ui/progress-ring';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ProgressRing', () => {
  it('one progress bar with its value; the drawing and the number are hidden', async () => {
    await renderWithTheme(<ProgressRing done={2} total={6} valueText="2 de 6 feitas hoje" />);
    const ring = screen.getByRole('progressbar', { name: '2 de 6 feitas hoje' });
    expect(ring.props.accessibilityValue).toEqual({ min: 0, max: 6, now: 2, text: '2 de 6 feitas hoje' });
    expect(screen.queryByText('2/6')).toBeNull();
    expect(screen.getByText('2/6', { includeHiddenElements: true })).toBeTruthy();
  });

  it('the arc is forest and covers the done part, from the top', async () => {
    await renderWithTheme(<ProgressRing done={3} total={6} valueText="3 de 6" />);
    const arc = screen.getByTestId('progress-ring-arc', { includeHiddenElements: true });
    // react-native-svg keeps the color processed.
    expect(arc.props.stroke).toEqual({ type: 0, payload: processColor(colors.light.forest) });
    // The dash array: the drawn part, then the whole circumference (a list once react-native-svg reads it).
    const dashes: unknown = arc.props.strokeDasharray;
    const [drawn, whole] = (Array.isArray(dashes) ? dashes : String(dashes).split(/[ ,]+/)).map(Number) as [number, number];
    expect(drawn / whole).toBeCloseTo(0.5);
  });

  it('nothing done: no arc', async () => {
    await renderWithTheme(<ProgressRing done={0} total={6} valueText="0 de 6" />);
    expect(screen.queryByTestId('progress-ring-arc', { includeHiddenElements: true })).toBeNull();
  });
});
