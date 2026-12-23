import { useRouter } from 'expo-router';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { EntryScreen } from '@/features/entry/components/screen';
import { messages } from '@/messages/pt-BR';

const text = messages.disconnected;

/** /disconnected: the phone had a session that no profile uses any more. The session is already erased. */
export function DisconnectedScreen() {
  const router = useRouter();
  return (
    <EntryScreen>
      <Text variant="title-xl" accessibilityRole="header">
        {text.title}
      </Text>
      <Text variant="body-lg">{text.description}</Text>
      <Button size="lg" block onPress={() => router.replace('/pair')}>
        {text.haveCode}
      </Button>
    </EntryScreen>
  );
}
