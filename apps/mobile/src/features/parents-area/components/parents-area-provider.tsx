import { PARENTS_AREA_LIMITS, type MyContext, type ParentsAreaTimeout } from '@hackathon/core';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';

import type { Repositories } from '@/lib/repositories/repositories';
import { messages } from '@/messages/pt-BR';

const text = messages.parentsArea;

/** A guardian's session in the parents' area: who, on whose phone, and its own repositories. */
export interface OpenParentsArea {
  /** A new one per sign-in: the area's store is created again for it. */
  id: number;
  guardian: MyContext;
  /** The phone's child (her session is the phone's, untouched). */
  child: MyContext;
  repositories: Repositories;
  end(): Promise<void>;
}

interface ParentsAreaValue {
  session: OpenParentsArea | null;
  /** A session ended here (its end navigated back by itself): no redirect needed. */
  ended: boolean;
  open(session: Omit<OpenParentsArea, 'id'>): void;
  /** Ends the guardian's session (once, whoever asks first); with a reason, says why on the screen reader. */
  close(reason?: ParentsAreaTimeout): Promise<void>;
}

const ParentsAreaContext = createContext<ParentsAreaValue | null>(null);

/**
 * "Área dos pais" on the child's paired phone (B5-0, ADR-019): holds the guardian's session while it
 * lasts, in memory only. Lives in the child's area, so the child's area (her reminders, her session)
 * stays mounted under the parents' area the whole time.
 */
export function ParentsAreaProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<OpenParentsArea | null>(null);
  const [ended, setEnded] = useState(false);
  const current = useRef<OpenParentsArea | null>(null);
  const count = useRef(0);

  const open = useCallback((next: Omit<OpenParentsArea, 'id'>) => {
    count.current += 1;
    const opened = { ...next, id: count.current };
    current.current = opened;
    setSession(opened);
    setEnded(false);
  }, []);

  const close = useCallback(async (reason?: ParentsAreaTimeout) => {
    const closing = current.current;
    if (!closing) return;
    current.current = null;
    setSession(null);
    setEnded(true);
    await closing.end();
    if (reason) {
      AccessibilityInfo.announceForAccessibility(
        reason === 'idle' ? text.ended.idle(PARENTS_AREA_LIMITS.idleMs / 60_000) : text.ended.background,
      );
    }
  }, []);

  const value = useMemo(() => ({ session, ended, open, close }), [session, ended, open, close]);
  return <ParentsAreaContext.Provider value={value}>{children}</ParentsAreaContext.Provider>;
}

export function useParentsArea(): ParentsAreaValue {
  const value = useContext(ParentsAreaContext);
  if (!value) throw new Error('useParentsArea outside ParentsAreaProvider');
  return value;
}
