import { Redirect } from 'expo-router';
import type { ComponentType } from 'react';

/**
 * Components catalog, only in development (/components). In a production bundle __DEV__ is false,
 * the branch is removed at build time and the require with it, so the catalog's code never reaches
 * the APK; the route itself only sends to the start.
 */
export default function DevComponentsRoute() {
  if (__DEV__) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only in development, see above.
    const { ComponentsCatalog } = require('@/dev/components-catalog') as { ComponentsCatalog: ComponentType };
    return <ComponentsCatalog />;
  }
  return <Redirect href="/" />;
}
