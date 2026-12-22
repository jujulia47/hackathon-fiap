'use client';

import { useState, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import { makeStore, type AppStore } from './store';

/** The store of the guardians' area, created once per mount (never shared between requests). */
export function StoreProvider({ children, store }: { children: ReactNode; store?: AppStore }) {
  const [current] = useState(() => store ?? makeStore());
  return <Provider store={current}>{children}</Provider>;
}
