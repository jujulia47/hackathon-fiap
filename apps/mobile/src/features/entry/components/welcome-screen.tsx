import { useRouter } from 'expo-router';
import type { ComponentType } from 'react';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { EntryScreen } from '@/features/entry/components/screen';
import { messages } from '@/messages/pt-BR';

const text = messages.welcome;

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

/** /welcome: a phone with no session. The guardian's way in on the phone comes in block 4. */
export function WelcomeScreen() {
  const router = useRouter();
  return (
    <EntryScreen>
      <Text variant="title-xl" accessibilityRole="header">
        {text.title}
      </Text>
      <Text variant="body-lg">{text.description}</Text>
      <Button size="lg" block onPress={() => router.push('/pair')}>
        {text.haveCode}
      </Button>
      <DevCatalogLink />
    </EntryScreen>
  );
}
