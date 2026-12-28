import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

export type TabBarItem<K extends string> = {
  key: K;
  label: string;
  icon: IconName;
  /** A counter next to the icon (the guardian's area: alerts and confirmations); none at 0. */
  count?: number;
  /** How the counter is read with the label ("3 novos"): the tab is "Alertas, 3 novos". */
  countLabel?: (count: number) => string;
};

export type TabBarProps<K extends string> = {
  tabs: readonly TabBarItem<K>[];
  active: K;
  onChange: (key: K) => void;
  /** The tab list's name for the screen reader; "Menu" unless told otherwise. */
  accessibilityLabel?: string;
};

/**
 * The bottom menu of the child's app (docs/design-system/components/TabBar, colored layer): a
 * floating rounded card with one tab per area. The active tab is a pill in the period's band with
 * its ink; the label is always visible (never an icon alone); every tab is at least 48dp. The app
 * shows it only when there are two real areas (Mapa, Loja and Diário come in blocks 4 and 5).
 */
export function TabBar<K extends string>({ tabs, active, onChange, accessibilityLabel = messages.tabBar.label }: TabBarProps<K>) {
  const theme = useTheme();
  return (
    <View
      testID="tab-bar"
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={{
        flexDirection: 'row',
        gap: theme.spacing['space-1'],
        padding: theme.spacing['space-2'],
        borderRadius: theme.radius['radius-lg'],
        backgroundColor: theme.colors['surface-card'],
        borderWidth: theme.borderWidth['border-thin'],
        borderColor: theme.colors[theme.ambient.line],
      }}
    >
      {tabs.map((tab) => {
        const selected = tab.key === active;
        const ink = selected ? theme.ambient.bandInk : 'ink-muted';
        const count = tab.count ?? 0;
        const label = count > 0 && tab.countLabel ? `${tab.label}, ${tab.countLabel(count)}` : tab.label;
        return (
          <Pressable
            key={tab.key}
            testID={`tab-${tab.key}`}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => onChange(tab.key)}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: theme.size['tap-target'],
              alignItems: 'center',
              justifyContent: 'center',
              gap: theme.spacing['space-1'],
              paddingVertical: theme.spacing['space-1'],
              paddingHorizontal: theme.spacing['space-2'],
              borderRadius: theme.radius['radius-pill'],
              backgroundColor: selected ? theme.colors[theme.ambient.band] : 'transparent',
              transform: [{ translateY: pressed ? theme.borderWidth['border-thin'] : 0 }],
            })}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-1'] }}>
              <Icon name={tab.icon} size="icon-md" color={ink} />
              {count > 0 ? (
                // Text, never a dot alone: the number is the information.
                <View
                  testID={`tab-${tab.key}-count`}
                  style={{
                    minWidth: theme.size['icon-md'],
                    paddingHorizontal: theme.spacing['space-1'],
                    borderRadius: theme.radius['radius-pill'],
                    backgroundColor: theme.colors.primary,
                    alignItems: 'center',
                  }}
                >
                  <Text variant="caption" bold color="on-primary">
                    {String(count)}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text variant="caption" bold={selected} color={ink} align="center">
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
