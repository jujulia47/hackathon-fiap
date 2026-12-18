import type { Instrumentation } from 'next';

// Every uncaught server error (Server Components, Server Actions, the proxy) becomes one line in the
// server log, which is the Vercel Runtime Log in production. The digest is the code the error screens
// show, so a user's report leads straight to its line.
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const { describeServerError } = await import('@/lib/observability/server-error');
  console.error('[server-error]', JSON.stringify(describeServerError(error, request, context)));
};
