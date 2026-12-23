// Dependencies the stories reach only through our own modules (the RTK Query store and the
// browser repositories). When Vite's cache was built before a story imported them, Vite found them
// in the middle of a run, optimized them again and reloaded the page: the tests running at that
// moment failed ("Failed to fetch dynamically imported module", or two copies of React). Listed
// here, they are bundled before the first test, and changing the list invalidates the cache.
export const PREBUNDLED_DEPENDENCIES = [
  'react-redux',
  '@reduxjs/toolkit',
  '@reduxjs/toolkit/query/react',
  '@supabase/ssr',
  '@supabase/supabase-js',
  'uqr',
];
