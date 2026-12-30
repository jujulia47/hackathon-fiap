import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { View } from 'react-native';
import { useDispatch } from 'react-redux';

import { Button } from '@/components/ui/button';
import { GuardianShell } from '@/features/guardian/components/guardian-area';
import { useParentsArea, type OpenParentsArea } from '@/features/parents-area/components/parents-area-provider';
import { useParentsAreaTimeout } from '@/features/parents-area/hooks/use-parents-area-timeout';
import { api, AppProviders } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.parentsArea;

/**
 * The guardian's tabs (the guardian's area, B4-8) on the guardian's session. "Voltar para [nome]" asks
 * for nothing. Leaving in any way (the button, the back button, the time limits, any other route: the
 * provider watches the address) ends the session.
 */
function ParentsShell({ session }: { session: OpenParentsArea }) {
  const router = useRouter();
  const { close } = useParentsArea();
  // The area's own store (the AppProviders below the provider of the child's).
  const dispatch = useDispatch();
  const firstName = session.child.profile.displayName.split(' ')[0] ?? session.child.profile.displayName;

  // The session is marked closed and the navigation starts in the same step: the area must still be
  // on the screen when it asks to go back.
  const leave = async (reason?: Parameters<typeof close>[0]) => {
    const closing = close(reason);
    if (router.canDismiss()) router.dismissTo('/home');
    else router.replace('/home');
    await closing;
  };
  const touch = useParentsAreaTimeout((reason) => void leave(reason));

  // Leaving in any way: the area's cache is emptied (its channels close) and the session ends, even
  // without the button (the back button).
  useEffect(
    () => () => {
      dispatch(api.util.resetApiState());
      void close();
    },
    [close, dispatch],
  );

  return (
    <View style={{ flex: 1 }} onTouchStart={touch} testID="parents-area">
      <GuardianShell
        context={session.guardian}
        basePath="/parent"
        headerAction={
          <Button variant="ghost" icon="child" accessibilityHint={text.backHint} onPress={() => void leave()}>
            {text.back(firstName)}
          </Button>
        }
      />
    </View>
  );
}

/**
 * What stays of the area once its session ended while it was under another screen (a link opened over
 * it, B5-0b): coming back to it (the back button) goes on down to "Meu dia", never to the area again.
 */
function EndedArea() {
  const router = useRouter();
  useFocusEffect(
    useCallback(() => {
      if (router.canDismiss()) router.dismissTo('/home');
      else router.replace('/home');
    }, [router]),
  );
  return null;
}

/**
 * The /parent group (B5-0): the parents' area on the child's paired phone. Its screens run on a store
 * of their own, on the guardian's repositories (the memory-only client): nothing they read stays in
 * the child's store, and the store goes away with the session. Without a session, back to "Meu dia".
 */
export function ParentsArea() {
  const { session, ended } = useParentsArea();
  // A session that ended: back down to "Meu dia" whenever the area is on the screen again; an address
  // opened without a session (the app restarted) goes back to "Meu dia" too.
  if (!session) return ended ? <EndedArea /> : <Redirect href="/home" />;
  return (
    <AppProviders key={session.id} getRepositories={() => session.repositories}>
      <ParentsShell session={session} />
    </AppProviders>
  );
}
