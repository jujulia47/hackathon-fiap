// Note a guardian writes when asking for a revision or correcting an occurrence.
// Required, trimmed, and at most config.revisionNoteMaxLength characters.
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';

export type RevisionNoteResult = { ok: true; note: string } | { ok: false; error: 'invalid_input' };

export function normalizeRevisionNote(
  note: string | null | undefined,
  config: RulesConfig = DEFAULT_RULES_CONFIG,
): RevisionNoteResult {
  const trimmed = (note ?? '').trim();
  // Counted in Unicode characters, as char_length in the database.
  const length = [...trimmed].length;
  if (length === 0 || length > config.revisionNoteMaxLength) return { ok: false, error: 'invalid_input' };
  return { ok: true, note: trimmed };
}
