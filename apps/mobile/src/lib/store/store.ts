import { configureStore } from '@reduxjs/toolkit';

import type { GetRepositories } from '@/lib/repositories/repositories';
import { api } from './api';

/** One store for the app. Tests pass fake repositories. */
export function makeStore(getRepositories: GetRepositories) {
  return configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ thunk: { extraArgument: getRepositories } }).concat(api.middleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
