import { isPairingCodeFormat, normalizePairingCode, PAIRING_CODE_LENGTH, type RepositoryError } from '@hackathon/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { CodeField, normalizeCode } from '@/components/ui/code-field';
import { Text } from '@/components/ui/text';
import { EntryScreen } from '@/features/entry/components/screen';
import { QrScanner } from '@/features/pairing/components/qr-scanner';
import { devicePlatform } from '@/features/pairing/lib/device-platform';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, usePairDeviceMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.pair;

/** The code of the link that opened the screen (hackathonfiap://pair?code=…), when it has 6 digits. */
export function codeFromParam(param: string | string[] | undefined): string {
  const value = normalizePairingCode(Array.isArray(param) ? (param[0] ?? '') : (param ?? ''));
  return isPairingCodeFormat(value) ? value : '';
}

function pairErrorMessage(error: RepositoryError): string {
  // The phone already belongs to a child (a link opened again on a paired phone).
  if (error.kind === 'rule' && error.code === 'invalid_transition') return text.alreadyPaired;
  // A guardian's phone (B4-8): pair_device refuses a session that is not anonymous.
  if (error.kind === 'rule' && error.code === 'not_allowed_for_actor') return text.guardianPhone;
  return errorMessage(error);
}

export type PairScreenProps = {
  /** Filled by the link that opened the screen. */
  initialCode?: string;
};

/**
 * /pair: the child types the 6 digits (or pastes them, or reads the QR) and connects. Success opens the
 * child's area; an error shows in the banner, which takes the screen reader's focus.
 */
export function PairScreen({ initialCode = '' }: PairScreenProps) {
  const theme = useTheme();
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [scanning, setScanning] = useState(false);
  // attempt: a new key per answer, so the same error moves the focus again.
  const [problem, setProblem] = useState<{ message: string; attempt: number } | null>(null);
  const [pair, { isLoading }] = usePairDeviceMutation();

  const showProblem = (message: string) => setProblem((last) => ({ message, attempt: (last?.attempt ?? 0) + 1 }));

  const connect = async (value: string) => {
    if (isLoading) return;
    if (!isPairingCodeFormat(value)) {
      showProblem(text.incomplete(PAIRING_CODE_LENGTH));
      return;
    }
    try {
      await pair({ code: value, platform: devicePlatform() }).unwrap();
      router.replace('/home');
    } catch (error) {
      showProblem(pairErrorMessage(asRepositoryError(error)));
    }
  };

  return (
    <EntryScreen>
      <Text variant="title-lg" accessibilityRole="header">
        {text.title}
      </Text>
      <Text variant="body">{text.description}</Text>
      {problem ? <AlertBanner key={problem.attempt} tone="error" message={problem.message} focusOnMount /> : null}
      {scanning ? (
        <QrScanner
          onCancel={() => setScanning(false)}
          onCode={(scanned) => {
            setScanning(false);
            setCode(scanned);
            void connect(scanned);
          }}
        />
      ) : (
        <View style={{ gap: theme.spacing['space-4'] }}>
          <CodeField
            label={text.code}
            value={code}
            length={PAIRING_CODE_LENGTH}
            onChangeCode={(typed) => setCode(normalizeCode(typed, PAIRING_CODE_LENGTH))}
            testID="pair-code"
          />
          <Button size="lg" block loading={isLoading} loadingText={text.submitting} onPress={() => void connect(code)}>
            {text.submit}
          </Button>
          <Button variant="secondary" block icon="qr-code" onPress={() => setScanning(true)}>
            {text.readQr}
          </Button>
        </View>
      )}
    </EntryScreen>
  );
}
