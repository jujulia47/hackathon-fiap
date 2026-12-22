'use client';

import { useMemo } from 'react';
import { todayIn } from '@/lib/dates/today-in';

/** Today in the family's timezone, for the age checks of the forms. */
export function useFamilyToday(timeZone: string) {
  return useMemo(() => todayIn(timeZone), [timeZone]);
}
