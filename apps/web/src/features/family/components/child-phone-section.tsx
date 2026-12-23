'use client';

import type { ChildMember, PairedDevice } from '@hackathon/core';
import { useRef, useState } from 'react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cardSurface } from '@/components/ui/card';
import { cx } from '@/components/ui/class-names';
import { Dialog } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/error-state';
import { Heading } from '@/components/ui/heading';
import { LoadingState } from '@/components/ui/loading-state';
import { useToast } from '@/components/ui/toast';
import { PairingDialog } from '@/features/family/components/pairing-dialog';
import { usePairingCode } from '@/features/family/hooks/use-pairing-code';
import { dateIn, timeIn } from '@/lib/dates/today-in';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useGetPairingStatusQuery, useRevokeDeviceMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.children.phone;
const TITLE_ID = 'child-phone-title';

export interface ChildPhoneSectionProps {
  child: ChildMember;
  /** The family's timezone: the dates show in it. */
  timeZone: string;
}

/** "Celular" in the child's profile: the connected phone, connect (a code and its QR) and disconnect. */
export function ChildPhoneSection({ child, timeZone }: ChildPhoneSectionProps) {
  const status = useGetPairingStatusQuery(child.id);
  const { pairing, start, reset } = usePairingCode(child.id);
  const [pairingOpen, setPairingOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [revokeDevice, { isLoading: revoking }] = useRevokeDeviceMutation();
  const toast = useToast();
  // After a disconnect, the button that opened the confirmation is gone: focus goes to the title.
  const revoked = useRef(false);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const openPairing = () => {
    void start();
    setPairingOpen(true);
  };

  const closePairing = () => {
    reset();
    setPairingOpen(false);
  };

  const confirmRevoke = async () => {
    if (revoking) return;
    try {
      await revokeDevice(child.id).unwrap();
      revoked.current = true;
      setConfirming(false);
      toast.show({ variant: 'success', message: text.disconnected });
    } catch (error) {
      setRevokeError(errorMessage(asRepositoryError(error)));
    }
  };

  const device = status.data?.device ?? null;
  let content;
  if (status.isLoading) {
    content = <LoadingState label={text.loading} lines={2} />;
  } else if (status.isError) {
    content = (
      <ErrorState
        headingLevel={3}
        title={text.loadError}
        description={messages.errors.infrastructure}
        onRetry={() => void status.refetch()}
      />
    );
  } else if (device) {
    content = (
      <div className={cx(cardSurface, 'flex flex-col gap-4')}>
        <Badge variant="success" icon="check" className="self-start">
          {text.connected}
        </Badge>
        <DeviceDetails device={device} timeZone={timeZone} />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="danger"
            onClick={() => {
              setRevokeError(null);
              setConfirming(true);
            }}
          >
            {text.disconnect}
          </Button>
          <Button variant="secondary" onClick={openPairing}>
            {text.connectAnother}
          </Button>
        </div>
      </div>
    );
  } else {
    content = (
      <div className={cx(cardSurface, 'flex flex-col items-start gap-4')}>
        <Badge variant="muted" icon="close">
          {text.none}
        </Badge>
        <Button variant="primary" onClick={openPairing}>
          {text.connect}
        </Button>
      </div>
    );
  }

  return (
    <section aria-labelledby={TITLE_ID} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Heading ref={titleRef} id={TITLE_ID} level={2} tabIndex={-1} className="font-display text-title-md outline-none">
          {text.title}
        </Heading>
        <p className="text-caption text-ink-muted">{text.onePhone}</p>
      </div>
      {content}
      <PairingDialog
        open={pairingOpen}
        onClose={closePairing}
        childName={child.displayName}
        pairing={pairing}
        onNewCode={() => void start()}
      />
      <Dialog
        variant="confirm"
        destructive
        open={confirming}
        onClose={() => setConfirming(false)}
        title={text.disconnectTitle(child.displayName)}
        description={text.disconnectDescription(child.displayName)}
        confirmLabel={text.disconnect}
        cancelLabel={text.keep}
        confirmLoading={revoking}
        onConfirm={() => void confirmRevoke()}
        finalFocus={() => {
          const focusTitle = revoked.current;
          revoked.current = false;
          return focusTitle ? titleRef.current : null;
        }}
      >
        {revokeError ? <AlertBanner tone="error">{revokeError}</AlertBanner> : null}
      </Dialog>
    </section>
  );
}

function DeviceDetails({ device, timeZone }: { device: PairedDevice; timeZone: string }) {
  const at = (instant: string) => text.dateTime(dateIn(instant, timeZone), timeIn(instant, timeZone));
  const rows = [
    { term: text.platform, value: text.platforms[device.platform] },
    { term: text.pairedAt, value: at(device.pairedAt) },
    { term: text.lastSeen, value: at(device.lastSeenAt) },
  ];
  return (
    <dl className="flex flex-col gap-1 text-body">
      {rows.map((row) => (
        <div key={row.term} className="flex flex-wrap gap-x-2">
          <dt className="text-ink-muted">{row.term}:</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
