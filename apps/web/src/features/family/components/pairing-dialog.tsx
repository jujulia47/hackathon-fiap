'use client';

import { DEFAULT_RULES_CONFIG, formatPairingCode, pairingLink } from '@hackathon/core';
import { Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { QrCode } from '@/features/family/components/qr-code';
import type { PairingCode } from '@/features/family/hooks/use-pairing-code';
import { countdownMilestone, formatCountdown } from '@/features/family/lib/pairing-countdown';
import { messages } from '@/messages/pt-BR';

const text = messages.pairingDialog;
const platforms = messages.children.phone.platforms;

export interface PairingDialogProps {
  open: boolean;
  /** Every way out (Esc, X, backdrop, "Pronto"): the caller forgets the code and stops the reads. */
  onClose: () => void;
  childName: string;
  pairing: PairingCode;
  /** Creates a code again: after a failure or once the code expired. */
  onNewCode: () => void;
}

/** What the screen reader hears: the countdown's milestones and the connection, nothing else. */
function announcement(pairing: PairingCode): string {
  if (pairing.step === 'connected') return text.announcements.connected;
  if (pairing.step === 'expired') return text.announcements.expired;
  if (pairing.step !== 'open') return '';
  const milestone = countdownMilestone(pairing.secondsLeft);
  return milestone ? text.announcements[milestone] : '';
}

/**
 * "Conectar celular": the code (big, monospaced) and its QR side by side, the steps for the child's
 * phone and the countdown; then "Celular conectado!" when the phone pairs.
 */
export function PairingDialog({ open, onClose, childName, pairing, onNewCode }: PairingDialogProps) {
  let body;
  if (pairing.step === 'creating' || pairing.step === 'idle') {
    body = <LoadingState variant="indicator" label={text.creating} />;
  } else if (pairing.step === 'failed') {
    body = <ErrorState headingLevel={3} title={text.createError} description={pairing.message} onRetry={onNewCode} />;
  } else if (pairing.step === 'expired') {
    body = (
      <div className="flex flex-col items-start gap-3">
        <h3 className="text-label text-ink">{text.expiredTitle}</h3>
        <p className="text-body text-ink-muted">{text.expiredDescription(DEFAULT_RULES_CONFIG.pairingCodeMinutes)}</p>
        <Button variant="primary" onClick={onNewCode}>
          {text.newCode}
        </Button>
      </div>
    );
  } else if (pairing.step === 'connected') {
    body = (
      <div className="flex items-center gap-3">
        <span className="flex size-icon-lg shrink-0 items-center justify-center rounded-pill bg-forest-surface text-forest">
          <Icon name="check" />
        </span>
        <div className="flex flex-col gap-1">
          <h3 className="font-display text-title-md">{text.connectedTitle}</h3>
          <p className="text-body text-ink-muted">{text.connectedPlatform(platforms[pairing.device.platform])}</p>
        </div>
      </div>
    );
  } else {
    const code = formatPairingCode(pairing.code);
    body = (
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 items-center gap-4">
          <div className="flex flex-col gap-2">
            <p className="text-label text-ink">{text.code}</p>
            <p className="font-code text-title-xl whitespace-nowrap select-all">{code}</p>
            <p className="text-caption text-ink-muted">{text.validFor(formatCountdown(pairing.secondsLeft))}</p>
          </div>
          <QrCode value={pairingLink(pairing.code)} label={text.qrLabel(childName, code)} className="rounded-md surface-edge" />
        </div>
        <p className="text-body">{text.steps(childName)}</p>
      </div>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={text.title}
      actions={
        pairing.step === 'connected' ? (
          <Button variant="primary" onClick={onClose}>
            {text.done}
          </Button>
        ) : undefined
      }
    >
      {body}
      {/* Always in the DOM, so a change is spoken; its text changes only at the milestones. */}
      <p role="status" className="sr-only">
        {announcement(pairing)}
      </p>
    </Dialog>
  );
}
