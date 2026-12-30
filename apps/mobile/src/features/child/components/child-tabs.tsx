import { router, usePathname } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabBar } from '@/components/ui/tab-bar';
import { markStart, MAP_TAB_MARK } from '@/lib/perf/marks';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const CHILD_TABS = [
  { key: 'today', label: messages.tabBar.tabs.today, icon: 'house', path: '/home' },
  { key: 'map', label: messages.tabBar.tabs.map, icon: 'map', path: '/map' },
] as const;

type ChildTab = (typeof CHILD_TABS)[number]['key'];

/** The paths that are tabs: the bar shows only on them (a task, the crystals, the list have none). */
export function isChildTabPath(pathname: string): boolean {
  return CHILD_TABS.some((tab) => tab.path === pathname);
}

/**
 * The child's tabs (B3-9's TabBar, B5-3): Hoje and Mapa; Loja and Diário join when they exist. Hoje
 * is the stack's first screen: Mapa goes on top of it, so the Android back button goes to Hoje, and
 * Hoje goes back down to it. The tap on Mapa starts the time mark of ADR-011 (map-tab).
 */
export function ChildTabs() {
  const theme = useTheme();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const active: ChildTab = pathname === '/map' ? 'map' : 'today';
  const change = (tab: ChildTab) => {
    if (tab === active) return;
    if (tab === 'map') {
      markStart(MAP_TAB_MARK);
      router.push('/map');
    } else {
      router.dismissTo('/home');
    }
  };
  return (
    <View
      style={{
        paddingHorizontal: theme.spacing['space-4'],
        paddingTop: theme.spacing['space-2'],
        paddingBottom: insets.bottom + theme.spacing['space-2'],
        backgroundColor: theme.colors[theme.ambient.page],
      }}
    >
      <TabBar tabs={CHILD_TABS} active={active} onChange={change} />
    </View>
  );
}
