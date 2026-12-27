import type { Occurrence } from '@hackathon/core';
import { describe, expect, it } from 'vitest';
import { correctionPreviewText, correctionResultText } from './correction-labels';

const occurrence = { id: 'o1' } as Occurrence;
const TZ = 'America/Sao_Paulo';

describe('correctionPreviewText', () => {
  it.each([
    [{ credit: 10, balance: 30 }, 'Os 10 cristais saem do saldo de Luísa. A tarefa volta para refazer.'],
    [{ credit: 1, balance: 30 }, 'O cristal sai do saldo de Luísa. A tarefa volta para refazer.'],
    [{ credit: 10, balance: 4 }, 'Luísa já usou parte dos cristais. 4 saem do saldo e 6 ficam como ajuste da família. A tarefa volta para refazer.'],
    [{ credit: 10, balance: 0 }, 'Luísa já usou os 10 cristais. Eles ficam como ajuste da família. A tarefa volta para refazer.'],
    [{ credit: 0, balance: 7 }, 'A tarefa volta para Luísa refazer. Ela não tinha cristais.'],
    [undefined, 'A tarefa volta para Luísa refazer, e os cristais da tarefa saem do saldo.'],
  ])('%o', (preview, sentence) => {
    expect(correctionPreviewText(preview, 'Luísa')).toBe(sentence);
  });
});

describe('correctionResultText', () => {
  it('says what left the balance and what the family absorbed', () => {
    expect(correctionResultText({ kind: 'corrected', occurrence, reversed: 10, absorbed: 0, fromBalance: 10 }, 'Arrumar a mochila', 'Luísa', TZ)).toBe(
      'Correção feita: Arrumar a mochila voltou para Luísa. 10 cristais saíram do saldo.',
    );
    expect(correctionResultText({ kind: 'corrected', occurrence, reversed: 10, absorbed: 6, fromBalance: 4 }, 'Arrumar a mochila', 'Luísa', TZ)).toBe(
      'Correção feita: Arrumar a mochila voltou para Luísa. 4 saíram do saldo e 6 ficaram como ajuste da família.',
    );
    expect(correctionResultText({ kind: 'corrected', occurrence, reversed: 0, absorbed: 0, fromBalance: 0 }, 'Arrumar a mochila', 'Luísa', TZ)).toBe(
      'Correção feita: Arrumar a mochila voltou para Luísa.',
    );
  });

  it('someone corrected it first: who and when, in the family’s time', () => {
    const detail = { correctedBy: 'p2', correctedByName: 'Bruno', correctedAt: '2026-12-22T22:02:00Z', note: 'Falta' };
    expect(correctionResultText({ kind: 'already_corrected', detail }, 'x', 'Luísa', TZ)).toBe('Bruno já tinha corrigido esta aprovação às 19h02.');
    expect(correctionResultText({ kind: 'already_corrected', detail: undefined }, 'x', 'Luísa', TZ)).toBe('Esta aprovação já tinha sido corrigida.');
  });
});
