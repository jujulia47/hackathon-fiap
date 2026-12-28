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

/**
 * /welcome: a phone with no session. "Quem vai usar este celular?": the child connects with the code
 * (or the QR); the guardian signs in with email and password (B4-8). A phone is one or the other.
 */
export function WelcomeScreen() {
  const router = useRouter();
  return (
    <EntryScreen>
      <Text variant="title-xl" accessibilityRole="header">
        {text.title}
      </Text>
      <Text variant="body-lg">{text.description}</Text>
      <Text variant="title-md" accessibilityRole="header">
        {text.who}
      </Text>
      <Button size="lg" block icon="child" onPress={() => router.push('/pair')}>
        {text.child}
      </Button>
      <Button size="lg" block variant="secondary" icon="person" onPress={() => router.push('/guardian-login')}>
        {text.guardian}
      </Button>
      <DevCatalogLink />
    </EntryScreen>
  );
}
