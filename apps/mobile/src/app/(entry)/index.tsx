import type { ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

/**
 * The link to the components catalog, in development only. In a production bundle __DEV__ is false:
 * the branch is removed at build time and the require with it, so neither the link nor its texts reach
 * the APK (the same as the catalog's route).
 */
function DevCatalogLink() {
  if (__DEV__) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only in development, see above.
    const { CatalogLink } = require('@/dev/catalog-link') as { CatalogLink: ComponentType };
    return <CatalogLink />;
  }
  return null;
}

export default function WelcomeScreen() {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors['surface-page'] }]}>
      <View style={{ gap: theme.spacing['space-4'], padding: theme.spacing['space-8'] }}>
        <Text variant="title-xl">{messages.welcome.title}</Text>
        <Text variant="body-lg">{messages.welcome.description}</Text>
        <DevCatalogLink />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
