import { checkSignIn, type SignInFieldProblem } from '@hackathon/core';
import { useState } from 'react';
import { View } from 'react-native';

import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { EntryScreen } from '@/features/entry/components/screen';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.guardianLogin;

type FieldErrors = { email?: SignInFieldProblem[]; password?: SignInFieldProblem[] };

export type GuardianLoginFormProps = {
  title: string;
  description: string;
  /** Signs in with the checked email and the password: null when it worked, else what to say. */
  onSignIn: (input: { email: string; password: string }) => Promise<string | null>;
  onBack: () => void;
};

/**
 * The guardian's email and password, as the web's login: only presence is checked here; one message
 * for every credential problem. A problem shows in a banner that takes the screen reader's focus and
 * empties the password; the fields say their own. Used by "Sou responsável" (B4-8) and by the
 * parents' area on the child's phone (B5-0).
 */
export function GuardianLoginForm({ title, description, onSignIn, onBack }: GuardianLoginFormProps) {
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // attempt: a new key per answer, so the same error moves the focus again.
  const [problem, setProblem] = useState<{ message: string; attempt: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    const check = checkSignIn({ email, password });
    setFieldErrors(check.fieldErrors);
    if (!check.valid) {
      setProblem(null);
      return;
    }
    setBusy(true);
    try {
      const message = await onSignIn({ email: check.email, password });
      if (message === null) return;
      setPassword('');
      setProblem((last) => ({ message, attempt: (last?.attempt ?? 0) + 1 }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <EntryScreen>
      <Text variant="title-lg" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="body">{description}</Text>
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
      <Button size="lg" block loading={busy} loadingText={text.submitting} onPress={() => void submit()}>
        {text.submit}
      </Button>
      <Button variant="ghost" block onPress={onBack}>
        {text.back}
      </Button>
    </EntryScreen>
  );
}
