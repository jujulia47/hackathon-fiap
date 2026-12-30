import { useRouter } from 'expo-router';

import { GuardianLoginForm } from '@/features/guardian/components/guardian-login-form';
import { useParentsSignIn } from '@/features/parents-area/hooks/use-parents-sign-in';
import { useGetStartStateQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import type { MyContext } from '@hackathon/core';

const text = messages.parentsArea;

function ParentsLogin({ child }: { child: MyContext }) {
  const router = useRouter();
  const signIn = useParentsSignIn(child);
  const firstName = child.profile.displayName.split(' ')[0] ?? child.profile.displayName;
  return (
    <GuardianLoginForm
      title={text.title}
      description={text.description(firstName)}
      onSignIn={async (input) => {
        const result = await signIn(input);
        if ('problem' in result) return result.problem;
        if (result.opened) router.replace('/parent/alerts');
        return null;
      }}
      onBack={() => router.back()}
    />
  );
}

/**
 * /parent-login (B5-0): "Área dos pais" on the child's paired phone. Always the password (never the
 * biometrics: the fingerprint registered on the child's phone may be the child's). The phone stays
 * the child's: this sign-in lives in a second client, in memory.
 */
export function ParentsLoginScreen() {
  const start = useGetStartStateQuery();
  // Only the child's own phone (the child's mode on a guardian's phone has its own way back).
  if (start.data?.status !== 'child' || start.data.actingGuardian) return null;
  return <ParentsLogin child={start.data.context} />;
}
