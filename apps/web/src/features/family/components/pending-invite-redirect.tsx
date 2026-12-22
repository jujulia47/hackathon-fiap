'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ONBOARDING_INVITE_PATH } from '@/features/family/paths';
import { readPendingInviteCode } from '@/features/family/pending-invite-code';

/**
 * On the onboarding's first question: whoever came from an invite link (the code waits in this
 * tab) goes straight to the invite form, after signing up or signing in.
 */
export function PendingInviteRedirect() {
  const router = useRouter();
  useEffect(() => {
    if (readPendingInviteCode()) router.replace(ONBOARDING_INVITE_PATH);
  }, [router]);
  return null;
}
