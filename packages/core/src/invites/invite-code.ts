// The invite code as people see it and as the link carries it. The database normalizes the same
// way (normalize_invite_code): case, hyphens and spaces do not matter.

/** Length of a code, without the hyphen. */
export const INVITE_CODE_LENGTH = 8;

/** The path of the public page that receives the link (the code goes after #). */
export const INVITE_PATH = '/invite';

/** Uppercase, without hyphens and spaces: "abcd-2345", "ABCD 2345" and "abcd2345" are one code. */
export function normalizeInviteCode(code: string): string {
  return code.replace(/[\s-]/g, '').toUpperCase();
}

/** XXXX-XXXX, for reading aloud and typing. A code of another length is only normalized. */
export function formatInviteCode(code: string): string {
  const normalized = normalizeInviteCode(code);
  if (normalized.length !== INVITE_CODE_LENGTH) return normalized;
  return `${normalized.slice(0, 4)}-${normalized.slice(4)}`;
}

/**
 * The link the guardian sends: {origin}/invite#code=XXXXXXXX. After #, the code never reaches the
 * server (ADR-017): the browser keeps the fragment to itself.
 */
export function inviteLink(origin: string, code: string): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}${INVITE_PATH}#code=${encodeURIComponent(normalizeInviteCode(code))}`;
}

/** The code in a URL fragment ("#code=ABCD2345"), normalized; null when there is none. */
export function readInviteCodeFromFragment(fragment: string): string | null {
  const params = new URLSearchParams(fragment.startsWith('#') ? fragment.slice(1) : fragment);
  const code = normalizeInviteCode(params.get('code') ?? '');
  return code ? code : null;
}
