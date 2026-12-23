import { useDispatch } from 'react-redux';
import type { AppDispatch } from './store';

/**
 * The store's dispatch, typed: for api.util actions such as invalidateTags. A function, not
 * useDispatch.withTypes(): this module also loads in the server bundle, where react-redux has no hooks.
 */
export function useAppDispatch(): AppDispatch {
  return useDispatch<AppDispatch>();
}
