// Turns an uncaught server error into a log line that is safe to keep: error codes, the Supabase
// message, the HTTP status and the route. Never the email, a token or anything from the cookies:
// request headers are not read, the query string is dropped and the message is scrubbed.

export interface ServerErrorLog {
  digest: string | null;
  route: string;
  routePath: string;
  routeType: string;
  method: string;
  error: string;
  authCode: string | null;
  supabaseCode: string | null;
  status: number | null;
  message: string | null;
}

interface RequestInfo {
  path: string;
  method: string;
}

interface ContextInfo {
  routePath: string;
  routeType: string;
}

const MAX_MESSAGE_LENGTH = 300;
const EMAIL = /[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+/g;
// JWTs (access tokens) and long opaque strings such as refresh tokens or cookie values.
const TOKEN = /\beyJ[\w-]+\.[\w-]+\.[\w-]*|\b[\w-]{32,}\b/g;

export function scrub(message: string): string {
  return message
    .replace(EMAIL, '[email]')
    .replace(TOKEN, '[token]')
    .slice(0, MAX_MESSAGE_LENGTH);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const readString = (value: unknown, key: string) =>
  isRecord(value) && typeof value[key] === 'string' ? (value[key] as string) : null;

const readNumber = (value: unknown, key: string) =>
  isRecord(value) && typeof value[key] === 'number' ? (value[key] as number) : null;

// Recognized by shape, not with instanceof: instrumentation is a separate bundle with its own copy of
// @hackathon/core, so the AuthError class there is not the one the page threw.
function readAuthError(error: unknown): { code: string; cause: unknown } | null {
  if (readString(error, 'name') !== 'AuthError') return null;
  const code = readString(error, 'code');
  return code === null ? null : { code, cause: isRecord(error) ? error.cause : undefined };
}

export function describeServerError(
  error: unknown,
  request: RequestInfo,
  context: ContextInfo,
): ServerErrorLog {
  // AuthError keeps the Supabase error (code, status, message) as its cause.
  const authError = readAuthError(error);
  const source: unknown = authError ? authError.cause : error;
  const message = readString(source, 'message');

  return {
    digest: readString(error, 'digest'),
    route: request.path.split('?')[0] ?? request.path,
    routePath: context.routePath,
    routeType: context.routeType,
    method: request.method,
    error: readString(error, 'name') ?? typeof error,
    authCode: authError?.code ?? null,
    supabaseCode: authError ? readString(source, 'code') : null,
    status: readNumber(source, 'status'),
    message: message === null ? null : scrub(message),
  };
}
