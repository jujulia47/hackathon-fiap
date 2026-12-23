import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import { Animated } from 'react-native';

import { Toggle } from '@/components/ui/toggle';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Toggle', () => {
  it('is a switch named by the label, with the description as hint', async () => {
    await renderWithTheme(
      <Toggle label="Sons" description="Efeitos curtos ao concluir" value={false} onValueChange={() => {}} />,
    );
    const toggle = screen.getByRole('switch', { name: 'Sons' });
    expect(toggle).not.toBeChecked();
    expect(toggle.props.accessibilityHint).toBe('Efeitos curtos ao concluir');
  });

  it('pressing the label or the description toggles it (one target)', async () => {
    const onValueChange = jest.fn();
    await renderWithTheme(<Toggle label="Sons" description="Efeitos curtos" value onValueChange={onValueChange} />);
    expect(screen.getByRole('switch', { name: 'Sons' })).toBeChecked();
    await fireEvent.press(screen.getByText('Efeitos curtos'));
    expect(onValueChange).toHaveBeenCalledWith(false);
  });

  it('on shows a check on the thumb (not only color or position); off has none', async () => {
    await renderWithTheme(<Toggle label="Sons" value onValueChange={() => {}} />);
    expect(screen.getByTestId('toggle-check', { includeHiddenElements: true })).toBeOnTheScreen();
    await renderWithTheme(<Toggle label="Sons" value={false} onValueChange={() => {}} />);
    expect(screen.queryByTestId('toggle-check', { includeHiddenElements: true })).toBeNull();
  });

  it('disabled ignores presses', async () => {
    const onValueChange = jest.fn();
    await renderWithTheme(<Toggle label="Sons" value={false} disabled onValueChange={onValueChange} />);
    expect(screen.getByRole('switch', { name: 'Sons' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('switch', { name: 'Sons' }));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('under reduced motion the thumb moves with no duration', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await renderWithTheme(<Toggle label="Sons" value onValueChange={() => {}} />, { reducedMotion: true });
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ duration: 0 }));
  });
});
