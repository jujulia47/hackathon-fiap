import { createContext, useContext, useState, type ReactNode } from 'react';
import { Provider } from 'react-redux';

import type { GetRepositories, Repositories } from '@/lib/repositories/repositories';
import { makeStore } from './store';

const RepositoriesContext = createContext<GetRepositories | null>(null);

/**
 * The store and the repositories. The app passes the Supabase composition; tests pass fakes. The
 * repositories are created on first use, so a screen that never calls one never needs the settings.
 */
export function AppProviders({ getRepositories, children }: { getRepositories: GetRepositories; children: ReactNode }) {
  const [store] = useState(() => makeStore(getRepositories));
  return (
    <RepositoriesContext.Provider value={getRepositories}>
      <Provider store={store}>{children}</Provider>
    </RepositoriesContext.Provider>
  );
}

/** The repositories, for what is not a store endpoint (the session's auto refresh). */
export function useRepositories(): () => Repositories {
  const get = useContext(RepositoriesContext);
  if (!get) throw new Error('useRepositories outside AppProviders');
  return get;
}
