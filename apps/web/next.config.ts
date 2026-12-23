import type { NextConfig } from 'next';

import { assertSupabaseEnv } from './src/lib/auth/env';

// Next loads the .env files before this config, so this stops next dev, next build and next start
// with a clear message instead of building pages that answer 500 at runtime.
// Storybook also loads this config (to mirror Next's settings) but never reaches Supabase: its CLI,
// and vitest.config.ts for the story tests, set STORYBOOK=true.
if (process.env.STORYBOOK !== 'true') assertSupabaseEnv();

// ADR-012. The Content-Security-Policy comes later, in its own change.
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  // Browsers only honor it over HTTPS. No preload: that is a commitment to make on purpose.
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

const nextConfig: NextConfig = {
  // Do not announce the framework in an X-Powered-By header.
  poweredByHeader: false,
  transpilePackages: ['@hackathon/core', '@hackathon/icons', '@hackathon/infrastructure', '@hackathon/tokens'],
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
