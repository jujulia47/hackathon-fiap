import { checkSignIn, type SignInFieldProblem } from '@hackathon/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { EntryScreen } from '@/features/entry/components/screen';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useGuardianSignInMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.guardianLogin;

type FieldErrors = { email?: SignInFieldProblem[]; password?: SignInFieldProblem[] };

/**
 * /guardian-login (B4-8): "Sou responsável". Email and password of the web's account; the same
 * checks and messages as the web's login (only presence; one message for every credential problem;
 * Supabase's limit of attempts says "muitas tentativas"). Success opens the guardian's area. A problem
 * shows in a banner that takes the screen reader's focus; the fields say their own.
 */
export function GuardianLoginScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // attempt: a new key per answer, so the same error moves the focus again.
  const [problem, setProblem] = useState<{ message: string; attempt: number } | null>(null);
  const [signIn, { isLoading }] = useGuardianSignInMutation();

  const showProblem = (message: string) => setProblem((last) => ({ message, attempt: (last?.attempt ?? 0) + 1 }));

  const submit = async () => {
    if (isLoading) return;
    const check = checkSignIn({ email, password });
    setFieldErrors(check.fieldErrors);
    if (!check.valid) {
      setProblem(null);
      return;
    }
    try {
      const result = await signIn({ email: check.email, password }).unwrap();
      if (result.status === 'signed_in') {
        router.replace('/alerts');
        return;
      }
      setPassword('');
      showProblem(text.failures[result.reason]);
    } catch (error) {
      showProblem(errorMessage(asRepositoryError(error)));
    }
  };

  return (
    <EntryScreen>
      <Text variant="title-lg" accessibilityRole="header">
        {text.title}
      </Text>
      <Text variant="body">{text.description}</Text>
      {problem ? <AlertBanner key={problem.attempt} tone="error" title={text.errorTitle} message={problem.message} focusOnMount /> : null}
      <View style={{ gap: theme.spacing['space-4'] }}>
        <TextField
          testID="guardian-login-email"
          label={text.email}
          value={email}
          onChangeText={setEmail}
          error={fieldErrors.email?.map((code) => text.fields[code])}
          autoComplete="email"
          textContentType="emailAddress"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
        />
        <TextField
          testID="guardian-login-password"
          label={text.password}
          value={password}
          onChangeText={setPassword}
          error={fieldErrors.password?.map((code) => text.fields[code])}
          secureTextEntry={!showPassword}
          autoComplete="current-password"
          textContentType="password"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        <TextLink onPress={() => setShowPassword((shown) => !shown)} accessibilityState={{ checked: showPassword }}>
          {showPassword ? text.hidePassword : text.showPassword}
        </TextLink>
      </View>
      <Button size="lg" block loading={isLoading} loadingText={text.submitting} onPress={() => void submit()}>
        {text.submit}
      </Button>
      <Button variant="ghost" block onPress={() => router.back()}>
        {text.back}
      </Button>
    </EntryScreen>
  );
}
