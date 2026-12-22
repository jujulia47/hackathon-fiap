import { RULE_ERROR_CODES, type RuleErrorCode } from '@hackathon/core';
import { describe, expect, it } from 'vitest';
import { messages } from '@/messages/pt-BR';
import { errorMessage } from './error-message';

const text = messages.errors;
const rule = (code: RuleErrorCode, detail?: unknown) => ({ kind: 'rule' as const, code, detail });
// 21:30 UTC is 18:30 in São Paulo and 17:30 in Manaus.
const AT = '2026-12-21T21:30:00.000Z';

describe('errorMessage', () => {
  it.each(RULE_ERROR_CODES)('%s without detail has its own sentence', (code) => {
    const message = errorMessage(rule(code));
    expect(message).toBe(text.rule[code]);
    expect(message.trim()).not.toBe('');
  });

  it('every code has a different sentence', () => {
    const sentences = RULE_ERROR_CODES.map((code) => text.rule[code]);
    expect(new Set(sentences).size).toBe(sentences.length);
  });

  it('an infrastructure error has one sentence, whatever the cause', () => {
    expect(errorMessage({ kind: 'infrastructure', cause: new TypeError('fetch failed') })).toBe(text.infrastructure);
    expect(errorMessage({ kind: 'infrastructure', cause: { code: '42501' } })).toBe(text.infrastructure);
  });

  describe('already_approved', () => {
    it('names who approved and the time in the family timezone', () => {
      const detail = { approvedBy: 'p1', approvedByName: 'Ana', approvedAt: AT };
      expect(errorMessage(rule('already_approved', detail))).toBe('Já aprovada por Ana às 18:30.');
      expect(errorMessage(rule('already_approved', detail), { timeZone: 'America/Manaus' })).toBe(
        'Já aprovada por Ana às 17:30.',
      );
    });

    it('says automatically when the system approved', () => {
      expect(errorMessage(rule('already_approved', { approvedBy: null, approvedByName: null, approvedAt: AT }))).toBe(
        'Já aprovada automaticamente às 18:30.',
      );
    });

    it('falls back to the plain sentence with a malformed detail', () => {
      expect(errorMessage(rule('already_approved', { approvedAt: 'ontem' }))).toBe(text.rule.already_approved);
    });
  });

  describe('version_conflict', () => {
    it('names who changed the task and when', () => {
      const detail = { currentVersion: 3, updatedBy: 'p2', updatedByName: 'Bruno', updatedAt: AT };
      expect(errorMessage(rule('version_conflict', detail))).toBe(
        'Bruno mudou esta tarefa às 18:30. Confira a versão atual antes de salvar.',
      );
    });

    it('without a name (a change by the system) uses the plain sentence', () => {
      const detail = { currentVersion: 3, updatedBy: null, updatedByName: null, updatedAt: AT };
      expect(errorMessage(rule('version_conflict', detail))).toBe(text.rule.version_conflict);
    });
  });

  describe('too_many_attempts', () => {
    const now = new Date('2026-12-21T21:20:00.000Z');

    it('says how many minutes to wait, rounded up', () => {
      expect(errorMessage(rule('too_many_attempts', { retryAfter: '2026-12-21T21:31:20.000Z' }), { now })).toBe(
        `${text.rule.too_many_attempts} Tente de novo em 12 minutos.`,
      );
    });

    it('never says less than 1 minute, in the singular', () => {
      expect(errorMessage(rule('too_many_attempts', { retryAfter: '2026-12-21T21:19:00.000Z' }), { now })).toBe(
        `${text.rule.too_many_attempts} Tente de novo em 1 minuto.`,
      );
    });

    it('without detail uses the plain sentence', () => {
      expect(errorMessage(rule('too_many_attempts'), { now })).toBe(text.rule.too_many_attempts);
    });
  });
});
