import { View } from 'react-native';

import { CatalogLink } from '@/dev/catalog-link';
import { DevSignOutButton } from '@/dev/dev-sign-out';
import { useTheme } from '@/theme/theme-provider';

/**
 * Development only, at the end of "Meu dia": the link to the components catalog (where the clock can
 * be set to another period) and the button that forgets the pairing.
 */
export function DevTools() {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing['space-2'] }}>
      <CatalogLink />
      <DevSignOutButton />
    </View>
  );
}
