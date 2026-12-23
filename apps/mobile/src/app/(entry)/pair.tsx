import { useLocalSearchParams } from 'expo-router';

import { codeFromParam, PairScreen } from '@/features/pairing/components/pair-screen';

/** /pair, also opened by the link hackathonfiap://pair?code=123456 (the QR's, or from another app). */
export default function PairRoute() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const initialCode = codeFromParam(code);
  // A new link while the screen is open brings a new code: a new key starts the screen with it.
  return <PairScreen key={initialCode} initialCode={initialCode} />;
}
