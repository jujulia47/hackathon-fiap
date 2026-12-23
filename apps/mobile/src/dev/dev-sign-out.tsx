import { useRouter } from 'expo-router';

import { Button } from '@/components/ui/button';
import { useSignOutMutation } from '@/lib/store';
import { devMessages } from '@/messages/dev.pt-BR';

/** Development only: forgets the session on this phone, to test the pairing again. */
export function DevSignOutButton() {
  const router = useRouter();
  const [signOut, { isLoading }] = useSignOutMutation();
  return (
    <Button
      variant="ghost"
      loading={isLoading}
      loadingText={devMessages.signOut}
      onPress={async () => {
        await signOut().unwrap();
        router.replace('/welcome');
      }}
    >
      {devMessages.signOut}
    </Button>
  );
}
