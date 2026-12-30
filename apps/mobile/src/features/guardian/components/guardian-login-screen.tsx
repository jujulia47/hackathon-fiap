import { useRouter } from 'expo-router';

import { GuardianLoginForm } from '@/features/guardian/components/guardian-login-form';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useGuardianSignInMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.guardianLogin;

/**
 * /guardian-login (B4-8): "Sou responsável" on a phone with nothing on it. Email and password of the
 * web's account; success makes the phone the guardian's and opens the guardian's area. (On a child's
 * paired phone the parents' area has its own login, B5-0.)
 */
export function GuardianLoginScreen() {
  const router = useRouter();
  const [signIn] = useGuardianSignInMutation();

  const onSignIn = async (input: { email: string; password: string }) => {
    try {
      const result = await signIn(input).unwrap();
      if (result.status === 'signed_in') {
        router.replace('/alerts');
        return null;
      }
      return text.failures[result.reason];
    } catch (error) {
      return errorMessage(asRepositoryError(error));
    }
  };

  return <GuardianLoginForm title={text.title} description={text.description} onSignIn={onSignIn} onBack={() => router.back()} />;
}
