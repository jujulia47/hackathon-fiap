// A stand-in for next/navigation in the browser tests, where there is no App Router: the URL
// lives here, push and replace change it, and useSearchParams re-renders with the new one.
//   vi.mock('next/navigation', async () => (await import('@/testing/fake-navigation')).fakeNavigation);
import { useSyncExternalStore } from 'react';

let url = new URL('http://localhost/');
let searchParams = new URLSearchParams();
const listeners = new Set<() => void>();
/** Every href given to push, in order. */
export const pushedUrls: string[] = [];
/** Every href given to replace, in order. */
export const replacedUrls: string[] = [];

/** Sets the current URL (path and query), as if the page had been opened there. */
export function setFakeUrl(href: string) {
  url = new URL(href, url);
  searchParams = new URLSearchParams(url.search);
  for (const listener of listeners) listener();
}

export function resetFakeNavigation(href = '/') {
  pushedUrls.length = 0;
  replacedUrls.length = 0;
  setFakeUrl(href);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const router = {
  push: (href: string) => {
    pushedUrls.push(href);
    setFakeUrl(href);
  },
  replace: (href: string) => {
    replacedUrls.push(href);
    setFakeUrl(href);
  },
  back: () => {},
  forward: () => {},
  refresh: () => {},
  prefetch: () => {},
};

export const fakeNavigation = {
  useRouter: () => router,
  useSearchParams: () => useSyncExternalStore(subscribe, () => searchParams),
  usePathname: () => useSyncExternalStore(subscribe, () => url.pathname),
};
