import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES_CONFIG } from '../rules-config';
import { normalizeRevisionNote } from './revision-note';

describe('normalizeRevisionNote', () => {
  it('trims the note', () => {
    expect(normalizeRevisionNote('  Faltou o estojo  ')).toEqual({ ok: true, note: 'Faltou o estojo' });
  });

  it('rejects a missing or blank note with invalid_input', () => {
    expect(normalizeRevisionNote(null)).toEqual({ ok: false, error: 'invalid_input' });
    expect(normalizeRevisionNote('   ')).toEqual({ ok: false, error: 'invalid_input' });
  });

  it('accepts up to 280 characters, counting emoji as one', () => {
    expect(DEFAULT_RULES_CONFIG.revisionNoteMaxLength).toBe(280);
    expect(normalizeRevisionNote('a'.repeat(280)).ok).toBe(true);
    expect(normalizeRevisionNote('a'.repeat(281))).toEqual({ ok: false, error: 'invalid_input' });
    expect(normalizeRevisionNote('🎒'.repeat(280)).ok).toBe(true);
  });
});
