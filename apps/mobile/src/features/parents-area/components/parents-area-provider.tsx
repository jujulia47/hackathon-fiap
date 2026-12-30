import { PARENTS_AREA_LIMITS, type MyContext, type ParentsAreaTimeout } from '@hackathon/core';
import { usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
  /** False (and the session ended at once) when the navigation already left the area meanwhile. */
  open(session: Omit<OpenParentsArea, 'id'>): Promise<boolean>;
  /** Ends the guardian's session (once, whoever asks first); with a reason, says why on the screen reader. */
  close(reason?: ParentsAreaTimeout): Promise<void>;
}

/** The area's addresses: the login and the tabs. Any other one is outside of it. */
export function isParentsAreaPath(pathname: string): boolean {
  return /^\/parent(-login)?(\/|$)/.test(pathname);
}

const ParentsAreaContext = createContext<ParentsAreaValue | null>(null);

/**
 * "Área dos pais" on the child's paired phone (B5-0, ADR-019): holds the guardian's session while it
 * lasts, in memory only. Lives in the child's area, so the child's area (her reminders, her session)
 * stays mounted under the parents' area the whole time.
 *
 * B5-0b: it watches the address. As soon as the navigation is anywhere but /parent-login and /parent/*,
 * by whatever way (a reminder's tap, a link, a programmatic change of route, the back button), the
 * guardian's session ends here: signed out on its own client, its channels and its store gone.
 */
export function ParentsAreaProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<OpenParentsArea | null>(null);
  const [ended, setEnded] = useState(false);
  const current = useRef<OpenParentsArea | null>(null);
  const count = useRef(0);
  const pathname = usePathname();
  const inArea = isParentsAreaPath(pathname);
  const inAreaNow = useRef(inArea);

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

  // A sign-in that finishes after the navigation left the login (a reminder tapped while it ran) does
  // not open anything.
  const open = useCallback(async (next: Omit<OpenParentsArea, 'id'>) => {
    if (!inAreaNow.current) {
      await next.end();
      return false;
    }
    count.current += 1;
    const opened = { ...next, id: count.current };
    current.current = opened;
    setSession(opened);
    setEnded(false);
    return true;
  }, []);

  useEffect(() => {
    inAreaNow.current = inArea;
    if (!inArea) void close();
  }, [inArea, close]);

  const value = useMemo(() => ({ session, ended, open, close }), [session, ended, open, close]);
  return <ParentsAreaContext.Provider value={value}>{children}</ParentsAreaContext.Provider>;
}

export function useParentsArea(): ParentsAreaValue {
  const value = useContext(ParentsAreaContext);
  if (!value) throw new Error('useParentsArea outside ParentsAreaProvider');
  return value;
}
