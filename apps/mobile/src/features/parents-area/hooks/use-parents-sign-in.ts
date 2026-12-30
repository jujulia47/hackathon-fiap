import { parentsAreaAccess, signInFailure, type MyContext } from '@hackathon/core';

import { useParentsArea } from '@/features/parents-area/components/parents-area-provider';
import { errorMessage } from '@/lib/errors/error-message';
import { useRepositories } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

/**
 * The parents' area sign-in (B5-0): email and password on a new memory-only client. Only a guardian
 * of the phone's child's family stays signed in; any other account is signed out at once, with a
 * clear sentence. The child's session is never touched. Says what to show when it did not work;
 * else whether the area opened (not when the navigation left the login while it ran, B5-0b).
 */
export function useParentsSignIn(child: MyContext) {
  const repositories = useRepositories();
  const { open } = useParentsArea();
  const firstName = child.profile.displayName.split(' ')[0] ?? child.profile.displayName;

  return async (input: { email: string; password: string }): Promise<{ problem: string } | { opened: boolean }> => {
    const signIn = await repositories().parentsArea.signIn(input);
    if (!signIn.ok) return { problem: messages.guardianLogin.failures[signInFailure(signIn.code)] };
    const { session } = signIn;
    const context = await session.repositories.family.getMyContext();
    if (!context.ok) {
      await session.end();
      return { problem: errorMessage(context.error) };
    }
    const access = parentsAreaAccess(child, context.value);
    if (access !== 'allowed' || !context.value) {
      await session.end();
      return {
        problem: access === 'other_family' ? messages.parentsArea.otherFamily(firstName) : messages.guardianLogin.failures.no_family,
      };
    }
    // Left meanwhile: the session already ended, and the login is no longer on the screen.
    return { opened: await open({ guardian: context.value, child, repositories: session.repositories, end: session.end }) };
  };
}
