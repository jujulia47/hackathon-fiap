import { configureStore } from '@reduxjs/toolkit';
import { getBrowserRepositories } from '@/lib/repositories/browser';
import { api, type GetRepositories } from './api';

/** One store per browser tab (StoreProvider). Tests pass fake repositories. */
export function makeStore(getRepositories: GetRepositories = getBrowserRepositories) {
  return configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ thunk: { extraArgument: getRepositories } }).concat(api.middleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
