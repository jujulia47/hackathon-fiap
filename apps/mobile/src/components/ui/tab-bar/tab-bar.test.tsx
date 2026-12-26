import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { colors, size } from '@hackathon/tokens';
import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { TabBar } from '@/components/ui/tab-bar';
import { messages } from '@/messages/pt-BR';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

const TABS = [
  { key: 'today', label: messages.tabBar.tabs.today, icon: 'house' },
  { key: 'map', label: messages.tabBar.tabs.map, icon: 'map' },
  { key: 'shop', label: messages.tabBar.tabs.shop, icon: 'gift' },
  { key: 'journal', label: messages.tabBar.tabs.journal, icon: 'journal' },
] as const;

const styleOf = (element: { props: Record<string, unknown> }, pressed = false) => {
  const style = element.props.style;
  return StyleSheet.flatten((typeof style === 'function' ? style({ pressed }) : style) as never);
};

describe('TabBar', () => {
  it('a tab list with a tab per area, the label always visible, the active one selected', async () => {
    await renderWithTheme(<TabBar tabs={TABS} active="today" onChange={() => {}} />);
    const list = screen.getByTestId('tab-bar');
    expect(list.props).toMatchObject({ accessibilityRole: 'tablist', accessibilityLabel: messages.tabBar.label });
    for (const tab of TABS) {
      const element = screen.getByRole('tab', { name: tab.label });
      expect(element.props.accessibilityState).toMatchObject({ selected: tab.key === 'today' });
      expect(screen.getByText(tab.label)).toBeOnTheScreen();
    }
  });

  it('the active tab is a pill in the period\'s band, with its ink; every tab is at least 48dp', async () => {
    await renderWithTheme(<TabBar tabs={TABS} active="map" onChange={() => {}} />);
    const active = screen.getByTestId('tab-map');
    expect(styleOf(active)).toMatchObject({
      minHeight: size['tap-target'],
      borderRadius: 999,
      backgroundColor: colors.light['period-morning-band'],
    });
    expect(screen.getByText(messages.tabBar.tabs.map)).toHaveStyle({ color: colors.light['period-morning-band-ink'] });
    expect(styleOf(screen.getByTestId('tab-today'))).toMatchObject({ minHeight: size['tap-target'], backgroundColor: 'transparent' });
    expect(screen.getByText(messages.tabBar.tabs.today)).toHaveStyle({ color: colors.light['ink-muted'] });
  });

  it('a floating rounded card: surface-card with the period\'s line', async () => {
    await renderWithTheme(<TabBar tabs={TABS} active="today" onChange={() => {}} />);
    expect(screen.getByTestId('tab-bar')).toHaveStyle({
      backgroundColor: colors.light['surface-card'],
      borderColor: colors.light['period-morning-line'],
    });
  });

  it('pressing a tab calls onChange with its key', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<TabBar tabs={TABS} active="today" onChange={onChange} />);
    await fireEvent.press(screen.getByRole('tab', { name: messages.tabBar.tabs.shop }));
    expect(onChange).toHaveBeenCalledWith('shop');
  });

  it('in the dark theme, the night\'s ambient (the same for every period)', async () => {
    await renderWithTheme(<TabBar tabs={TABS} active="today" onChange={() => {}} />, { theme: 'dark' });
    expect(styleOf(screen.getByTestId('tab-today'))).toMatchObject({ backgroundColor: colors.dark['period-morning-band'] });
  });
});
