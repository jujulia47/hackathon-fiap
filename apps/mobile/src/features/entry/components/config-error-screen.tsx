import { View } from 'react-native';

import { ErrorState } from '@/components/ui/error-state';
import { EntryScreen } from '@/features/entry/components/screen';
import { messages } from '@/messages/pt-BR';

const text = messages.start;

/** Shown by the root when the build lacks the Supabase settings: no retry, since a new build is the fix. */
export function ConfigErrorScreen() {
  return (
    <EntryScreen>
      <View>
        <ErrorState title={text.configError} description={text.configErrorDescription} />
      </View>
    </EntryScreen>
  );
}
