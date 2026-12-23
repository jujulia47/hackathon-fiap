import type { ComponentType } from 'react';

import { Text } from '@/components/ui/text';
import { EntryScreen } from '@/features/entry/components/screen';
import { useGetStartStateQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.child;

/**
 * The button that forgets the pairing, in development only: __DEV__ is false in a production bundle,
 * so the branch, the require and the dev texts never reach the APK.
 */
function DevSignOut() {
  if (__DEV__) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only in development, see above.
    const { DevSignOutButton } = require('@/dev/dev-sign-out') as { DevSignOutButton: ComponentType };
    return <DevSignOutButton />;
  }
  return null;
}

/** /home: for now the greeting. "Meu dia" comes in B3-6. */
export function ChildHome() {
  const start = useGetStartStateQuery();
  const name = start.data?.status === 'child' ? start.data.context.profile.displayName : '';
  return (
    <EntryScreen>
      <Text variant="title-xl" accessibilityRole="header">
        {text.greeting(name)}
      </Text>
      <Text variant="body-lg">{text.soon}</Text>
      <DevSignOut />
    </EntryScreen>
  );
}
