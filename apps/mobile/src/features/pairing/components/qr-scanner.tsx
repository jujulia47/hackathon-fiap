import { pairingCodeFromLink } from '@hackathon/core';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useRef, useState } from 'react';
import { Linking, View } from 'react-native';

import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.pair;
const QR_ONLY = { barcodeTypes: ['qr' as const] };

export type QrScannerProps = {
  /** A pairing QR was read: its 6 digits. */
  onCode: (code: string) => void;
  /** Back to typing the code. */
  onCancel: () => void;
};

/**
 * Reads the pairing QR with the camera. Before the system's question, a sentence says what the camera
 * is for. Denied: typing stays, with how to allow the camera in the phone's settings. A QR that is not
 * ours keeps the camera open with a notice. Mounted only while it reads: one camera preview at a time.
 */
export function QrScanner({ onCode, onCancel }: QrScannerProps) {
  const theme = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [notOurs, setNotOurs] = useState(false);
  // The camera reports the same QR many times a second: only the first good one counts.
  const done = useRef(false);

  const typeInstead = (
    <Button variant="secondary" block onPress={onCancel}>
      {text.typeInstead}
    </Button>
  );

  if (!permission) return <LoadingState variant="indicator" />;

  if (!permission.granted) {
    const denied = permission.status === 'denied';
    return (
      <View style={{ gap: theme.spacing['space-4'] }}>
        <Text variant="body">{denied ? text.cameraDenied : text.cameraWhy}</Text>
        {denied ? (
          <Button block onPress={() => void Linking.openSettings()}>
            {text.openSettings}
          </Button>
        ) : (
          <Button block onPress={() => void requestPermission()}>
            {text.cameraAllow}
          </Button>
        )}
        {typeInstead}
      </View>
    );
  }

  const onScanned = ({ data }: BarcodeScanningResult) => {
    if (done.current) return;
    const code = pairingCodeFromLink(data);
    if (code) {
      done.current = true;
      onCode(code);
    } else {
      setNotOurs(true);
    }
  };

  return (
    <View style={{ gap: theme.spacing['space-4'] }}>
      <View
        style={{
          aspectRatio: 1,
          width: '100%',
          overflow: 'hidden',
          borderRadius: theme.radius['radius-md'],
          backgroundColor: theme.colors['surface-sunken'],
        }}
      >
        <CameraView
          testID="qr-camera"
          accessibilityLabel={text.cameraLabel}
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={QR_ONLY}
          onBarcodeScanned={onScanned}
        />
      </View>
      {notOurs ? <AlertBanner tone="pending" message={text.notOurQr} /> : null}
      {typeInstead}
    </View>
  );
}
