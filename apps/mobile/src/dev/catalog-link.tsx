import { Link } from 'expo-router';
import { Pressable } from 'react-native';

import { Text } from '@/components/ui/text';
import { devMessages } from '@/messages/dev.pt-BR';
import { useTheme } from '@/theme/theme-provider';

/**
 * Link to the components catalog (/components), shown on the welcome screen in development only.
 * Loaded by a require inside `if (__DEV__)`: in a production bundle the branch is removed at build
 * time and this module, with its texts, never reaches the APK.
 */
export function CatalogLink() {
  const theme = useTheme();
  return (
    <Link href="/components" asChild>
      <Pressable
        accessibilityRole="link"
        style={{ minHeight: theme.size['tap-target'], justifyContent: 'center', alignSelf: 'flex-start' }}
      >
        <Text variant="label" color="primary-ink" decoration="underline">
          {devMessages.catalogLink}
        </Text>
      </Pressable>
    </Link>
  );
}
