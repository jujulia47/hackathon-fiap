// The pairing code as the guardian reads it and the child types it. The database normalizes the
// same way (normalize_pairing_code): spaces and hyphens do not matter.

/** Digits in a pairing code. */
export const PAIRING_CODE_LENGTH = 6;

/** Without spaces and hyphens: "123 456", "123-456" and "123456" are one code. */
export function normalizePairingCode(code: string): string {
  return code.replace(/[\s-]/g, '');
}

/** Whether the code, once normalized, has the shape of a pairing code (6 digits). */
export function isPairingCodeFormat(code: string): boolean {
  return new RegExp(`^[0-9]{${PAIRING_CODE_LENGTH}}$`).test(normalizePairingCode(code));
}

/** 123 456, for reading aloud and typing. A code of another shape is only normalized. */
export function formatPairingCode(code: string): string {
  const normalized = normalizePairingCode(code);
  if (!isPairingCodeFormat(normalized)) return normalized;
  return `${normalized.slice(0, 3)} ${normalized.slice(3)}`;
}

/** The app's URL scheme: "scheme" in apps/mobile/app.json (a test of the mobile app compares them). */
export const APP_LINK_SCHEME = 'hackathonfiap';

/**
 * The link of the QR code the guardian shows: hackathonfiap://pair?code=123456. The phone's camera
 * opens the app on it, with the code filled. Only the normalized digits go in the link.
 */
export function pairingLink(code: string): string {
  return `${APP_LINK_SCHEME}://pair?code=${encodeURIComponent(normalizePairingCode(code))}`;
}
