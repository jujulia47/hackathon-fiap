import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

export type TabBarItem<K extends string> = {
  key: K;
  label: string;
  icon: IconName;
};

export type TabBarProps<K extends string> = {
  tabs: readonly TabBarItem<K>[];
  active: K;
  onChange: (key: K) => void;
};

/**
 * The bottom menu of the child's app (docs/design-system/components/TabBar, colored layer): a
 * floating rounded card with one tab per area. The active tab is a pill in the period's band with
 * its ink; the label is always visible (never an icon alone); every tab is at least 48dp. The app
 * shows it only when there are two real areas (Mapa, Loja and Diário come in blocks 4 and 5).
 */
export function TabBar<K extends string>({ tabs, active, onChange }: TabBarProps<K>) {
  const theme = useTheme();
  return (
    <View
      testID="tab-bar"
      accessibilityRole="tablist"
      accessibilityLabel={messages.tabBar.label}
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
        return (
          <Pressable
            key={tab.key}
            testID={`tab-${tab.key}`}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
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
            <Icon name={tab.icon} size="icon-md" color={ink} />
            <Text variant="caption" bold={selected} color={ink} align="center">
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
