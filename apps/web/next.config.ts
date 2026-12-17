import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@hackathon/core', '@hackathon/tokens'],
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
