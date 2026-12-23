'use client';

import { DEFAULT_RULES_CONFIG, type PairedDevice } from '@hackathon/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useCountdown } from '@/features/family/hooks/use-countdown';
import { errorMessage } from '@/lib/errors/error-message';
import { api, asRepositoryError, useAppDispatch, useCreatePairingCodeMutation, useGetPairingStatusQuery } from '@/lib/store';

/** How often the open dialog asks whether the phone connected (realtime comes later). */
export const PAIRING_POLL_MS = 3000;

const CODE_MS = DEFAULT_RULES_CONFIG.pairingCodeMinutes * 60_000;

type PairingState =
  | { step: 'idle' }
  | { step: 'creating' }
  | { step: 'failed'; message: string }
  /**
   * deadline: when the countdown ends, in the browser's clock (the moment the answer arrived plus
   * the code's minutes), so a browser clock that is off does not shorten or stretch it.
   * createdAt: when the database created the code, in the database's clock, to compare with the
   * phone's pairedAt (also the database's).
   */
  | { step: 'open'; code: string; deadline: number; createdAt: number };

export type PairingCode =
  | { step: 'idle' }
  | { step: 'creating' }
  | { step: 'failed'; message: string }
  | { step: 'open'; code: string; secondsLeft: number }
  | { step: 'expired' }
  | { step: 'connected'; device: PairedDevice };

/**
 * A pairing code's life in the guardian's screen: start() creates it, then the status is read every
 * PAIRING_POLL_MS until the phone connects or the code expires; reset() forgets the code and stops
 * the reads. The code lives only in this hook's state: never in the store.
 */
export function usePairingCode(childId: string) {
  const [state, setState] = useState<PairingState>({ step: 'idle' });
  // Each start or reset is a new attempt: a late answer of an older one is ignored.
  const attempt = useRef(0);
  const [createCode, { reset: forgetMutation }] = useCreatePairingCodeMutation();
  const dispatch = useAppDispatch();

  const secondsLeft = useCountdown(state.step === 'open' ? state.deadline : null);
  const open = state.step === 'open';
  const expired = open && secondsLeft === 0;

  // The cached status says whether the phone already connected, so polling can stop.
  const cached = api.endpoints.getPairingStatus.useQueryState(childId, { skip: !open });
  const device = cached.currentData?.device ?? null;
  const connected = open && device !== null && Date.parse(device.pairedAt) >= state.createdAt;

  // Only the open dialog subscribes with polling: reset() (closing) unsubscribes and the reads stop.
  useGetPairingStatusQuery(childId, { skip: !open, pollingInterval: connected || expired ? 0 : PAIRING_POLL_MS });

  // The list of children shows whether each child has a phone.
  useEffect(() => {
    if (connected) dispatch(api.util.invalidateTags(['Members']));
  }, [connected, dispatch]);

  const start = useCallback(async () => {
    attempt.current += 1;
    const mine = attempt.current;
    setState({ step: 'creating' });
    const result = await createCode(childId);
    // The answer goes to this hook's state; the store forgets it at once.
    forgetMutation();
    if (attempt.current !== mine) return;
    if ('error' in result) {
      setState({ step: 'failed', message: errorMessage(asRepositoryError(result.error)) });
      return;
    }
    const { code, expiresAt } = result.data;
    setState({ step: 'open', code, deadline: Date.now() + CODE_MS, createdAt: Date.parse(expiresAt) - CODE_MS });
  }, [childId, createCode, forgetMutation]);

  const reset = useCallback(() => {
    attempt.current += 1;
    forgetMutation();
    setState({ step: 'idle' });
  }, [forgetMutation]);

  let pairing: PairingCode;
  if (state.step !== 'open') pairing = state;
  else if (connected && device) pairing = { step: 'connected', device };
  else if (expired) pairing = { step: 'expired' };
  else pairing = { step: 'open', code: state.code, secondsLeft: secondsLeft ?? Math.ceil(CODE_MS / 1000) };

  return { pairing, start, reset };
}
