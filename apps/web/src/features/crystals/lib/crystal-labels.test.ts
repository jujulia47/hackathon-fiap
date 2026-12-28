import { groupCrystalStatement } from '@hackathon/core';
import { describe, expect, it } from 'vitest';
import { fakeCrystalEntry } from '@/testing/fake-repositories';
import { crystalRows } from './crystal-labels';

const ZONE = 'America/Sao_Paulo';
const rowsOf = (entries: Parameters<typeof groupCrystalStatement>[0]) =>
  groupCrystalStatement(entries).flatMap((line) => crystalRows(line, 'Luísa', ZONE));

describe('crystalRows', () => {
  it('a credit says who gave it: the child, the guardian who approved, or the automatic approval', () => {
    const rows = rowsOf([
      fakeCrystalEntry({ id: 'a', taskTitle: 'Preparar a mochila', amount: 20, author: { kind: 'child', name: 'Luísa' } }),
      fakeCrystalEntry({ id: 'b', amount: 10, author: { kind: 'guardian', name: 'Ana' } }),
      fakeCrystalEntry({ id: 'c', amount: 5, author: { kind: 'system', name: null } }),
    ]);
    expect(rows.map(({ title, author, amount }) => [title, author, amount])).toEqual([
      ['Preparar a mochila', 'Concluída por Luísa', '+20'],
      ['Arrumar a cama', 'Aprovada por Ana', '+10'],
      ['Arrumar a cama', 'Confirmada automaticamente', '+5'],
    ]);
    expect(rows[0]!.when).toBe('22/12/2026 às 07:30');
    expect(rows[0]!.amountLabel).toBe('mais 20 cristais');
  });

  it('a correction the balance did not cover: the reversal, then the family\'s adjustment explained', () => {
    const rows = rowsOf([
      fakeCrystalEntry({ id: 'r', kind: 'reversal', amount: -25, taskTitle: 'Lavar a louça', linkedId: 'f', author: { kind: 'guardian', name: 'Ana' } }),
      fakeCrystalEntry({ id: 'f', kind: 'family_adjustment', amount: 15, linkedId: 'r', author: { kind: 'guardian', name: 'Ana' } }),
      fakeCrystalEntry({ id: 'm', kind: 'redemption', amount: -30, reason: 'Escolher o filme', occurrenceId: null }),
    ]);
    expect(rows.map(({ title, author, amount, absorbed }) => [title, author, amount, absorbed])).toEqual([
      ['Estorno: Lavar a louça', 'Por Ana', '\u221225', null],
      ['Ajuste absorvido pela família', 'Por Ana', '+15', 'O saldo de Luísa não cobria o estorno. A família absorveu 15 para o saldo não ficar negativo.'],
      ['Escolher o filme', 'Por Luísa Souza', '\u221230', null],
    ]);
  });
});
