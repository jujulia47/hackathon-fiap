import { childModeExits, type ChildModeExit } from '@hackathon/core';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { EntryScreen } from '@/features/entry/components/screen';
import { biometricsState, confirmWithBiometrics } from '@/lib/auth/biometrics';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useGetStartStateQuery, useLeaveChildModeMutation, useRepositories } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.childMode;

/**
 * /child-mode-exit (B4-8, ADR-019): back to the guardian's area. Only the guardian: the phone's
 * biometrics (when someone registered them) or the account's password, checked again on Supabase
 * Auth without touching the phone's session. "Continuar no modo criança" goes back to the child.
 */
export function ChildModeExitScreen() {
  const theme = useTheme();
  const router = useRouter();
  const start = useGetStartStateQuery();
  const getRepositories = useRepositories();
  const [leave] = useLeaveChildModeMutation();
  const [exits, setExits] = useState<ChildModeExit[] | null>(null);
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ message: string; attempt: number } | null>(null);
  const [busy, setBusy] = useState<ChildModeExit | null>(null);

  useEffect(() => {
    let current = true;
    void biometricsState().then((state) => {
      if (current) setExits(childModeExits(state));
    });
    return () => {
      current = false;
    };
  }, []);

  const guardian = start.data?.status === 'child' ? start.data.actingGuardian : undefined;
  if (!guardian) return null;
  const guardianName = guardian.displayName.split(' ')[0] ?? guardian.displayName;
  const showProblem = (message: string) => setProblem((last) => ({ message, attempt: (last?.attempt ?? 0) + 1 }));

  const leaveNow = async () => {
    try {
      await leave().unwrap();
      router.replace('/alerts');
    } catch (error) {
      showProblem(errorMessage(asRepositoryError(error)));
    }
  };

  const withBiometrics = async () => {
    if (busy) return;
    setBusy('biometrics');
    try {
      if (await confirmWithBiometrics(text.biometricsPrompt, messages.ui.cancel)) await leaveNow();
      else showProblem(text.biometricsFailed);
    } finally {
      setBusy(null);
    }
  };

  const withPassword = async () => {
    if (busy) return;
    if (!password) {
      setFieldError(text.failures.password_required);
      return;
    }
    setFieldError(null);
    setBusy('password');
    try {
      const code = await getRepositories().session.checkPassword(password);
      if (code === null) {
        await leaveNow();
        return;
      }
      setPassword('');
      showProblem(text.failures[code === 'rate_limited' || code === 'unknown' ? code : 'invalid_credentials']);
    } finally {
      setBusy(null);
    }
  };

  const biometrics = exits?.includes('biometrics') ?? false;
  return (
    <EntryScreen>
      <Text variant="title-lg" accessibilityRole="header">
        {text.exitTitle}
      </Text>
      <Text variant="body">{biometrics ? text.exitDescription(guardianName) : text.exitDescriptionPassword(guardianName)}</Text>
      {problem ? <AlertBanner key={problem.attempt} tone="error" message={problem.message} focusOnMount /> : null}
      {biometrics ? (
        <Button
          size="lg"
          block
          icon="lock"
          loading={busy === 'biometrics'}
          loadingText={text.checking}
          disabled={busy === 'password'}
          onPress={() => void withBiometrics()}
        >
          {text.biometrics}
        </Button>
      ) : null}
      <View style={{ gap: theme.spacing['space-4'] }}>
        <TextField
          testID="child-mode-password"
          label={text.password}
          value={password}
          onChangeText={setPassword}
          error={fieldError ?? undefined}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={() => void withPassword()}
        />
        <Button
          block
          variant={biometrics ? 'secondary' : 'primary'}
          loading={busy === 'password'}
          loadingText={text.checking}
          disabled={busy === 'biometrics'}
          onPress={() => void withPassword()}
        >
          {text.submit}
        </Button>
      </View>
      <Button variant="ghost" block onPress={() => router.back()}>
        {text.stay}
      </Button>
    </EntryScreen>
  );
}
