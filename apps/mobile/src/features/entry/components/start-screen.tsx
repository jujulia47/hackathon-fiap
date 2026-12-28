import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { EntryScreen } from '@/features/entry/components/screen';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useGetStartStateQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.start;

/**
 * "/": waits for the session check, then opens the child's area (also in "Usar como"), the guardian's
 * area, the "disconnected" notice or the welcome. Offline with a saved session, it offers to try again (the session may still be good).
 */
export function StartScreen() {
  const start = useGetStartStateQuery();

  if (start.data) {
    if (start.data.status === 'child') return <Redirect href="/home" />;
    if (start.data.status === 'guardian') return <Redirect href="/alerts" />;
    if (start.data.status === 'disconnected') return <Redirect href="/disconnected" />;
    return <Redirect href="/welcome" />;
  }

  return (
    <EntryScreen>
      <View>
        {start.isError ? (
          <ErrorState
            title={text.error}
            description={errorMessage(asRepositoryError(start.error))}
            onRetry={() => void start.refetch()}
          />
        ) : (
          <LoadingState variant="indicator" label={text.checking} />
        )}
      </View>
    </EntryScreen>
  );
}
