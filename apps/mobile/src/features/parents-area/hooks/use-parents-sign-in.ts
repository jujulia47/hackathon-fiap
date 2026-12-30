import { parentsAreaAccess, signInFailure, type MyContext } from '@hackathon/core';

import { useParentsArea } from '@/features/parents-area/components/parents-area-provider';
import { errorMessage } from '@/lib/errors/error-message';
import { useRepositories } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

/**
 * The parents' area sign-in (B5-0): email and password on a new memory-only client. Only a guardian
 * of the phone's child's family stays signed in; any other account is signed out at once, with a
 * clear sentence. The child's session is never touched. Returns null when it worked, else what to say.
 */
export function useParentsSignIn(child: MyContext) {
  const repositories = useRepositories();
  const { open } = useParentsArea();
  const firstName = child.profile.displayName.split(' ')[0] ?? child.profile.displayName;

  return async (input: { email: string; password: string }): Promise<string | null> => {
    const signIn = await repositories().parentsArea.signIn(input);
    if (!signIn.ok) return messages.guardianLogin.failures[signInFailure(signIn.code)];
    const { session } = signIn;
    const context = await session.repositories.family.getMyContext();
    if (!context.ok) {
      await session.end();
      return errorMessage(context.error);
    }
    const access = parentsAreaAccess(child, context.value);
    if (access !== 'allowed' || !context.value) {
      await session.end();
      return access === 'other_family' ? messages.parentsArea.otherFamily(firstName) : messages.guardianLogin.failures.no_family;
    }
    open({ guardian: context.value, child, repositories: session.repositories, end: session.end });
    return null;
  };
}
