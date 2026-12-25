import type { ReactNode } from 'react';

import { useGetStartStateQuery } from '@/lib/store';
import { AppThemeProvider } from '@/theme/app-theme-provider';

/**
 * The preferences of whoever uses the phone: once the child's session is known, the period of the
 * day (the auto theme, the tone of "Meu dia") follows the family's time zone and the child's mode;
 * before that, the device's time zone.
 */
export function SessionThemeProvider({ children }: { children: ReactNode }) {
  const start = useGetStartStateQuery();
  const context = start.data?.status === 'child' ? start.data.context : null;
  return (
    <AppThemeProvider timeZone={context?.family.timezone} mode={context?.mode ?? 'child'}>
      {children}
    </AppThemeProvider>
  );
}
