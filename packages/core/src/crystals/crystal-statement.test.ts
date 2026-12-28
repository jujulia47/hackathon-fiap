import { describe, expect, it } from 'vitest';
import {
  crystalLineAmount,
  crystalLineDate,
  groupCrystalStatement,
  nextCrystalCursor,
  signedCrystals,
  type CrystalEntry,
} from './crystal-statement';

let sequence = 0;
function entry(changes: Partial<CrystalEntry> & Pick<CrystalEntry, 'kind' | 'amount'>): CrystalEntry {
  sequence += 1;
  return {
    id: `e${sequence}`,
    createdAt: `2026-12-22T1${sequence % 10}:00:00Z`,
    occurrenceId: null,
    taskTitle: null,
    reason: null,
    reversesId: null,
    linkedId: null,
    author: { kind: 'system', name: null },
    ...changes,
  };
}

describe('groupCrystalStatement', () => {
  it('credits are tasks, redemptions are rewards, in the given order (newest first)', () => {
    const credit = entry({ kind: 'credit', amount: 20, taskTitle: 'Preparar a mochila', occurrenceId: 'o1' });
    const redemption = entry({ kind: 'redemption', amount: -30, reason: 'Escolher o filme' });
    expect(groupCrystalStatement([redemption, credit])).toEqual([
      { kind: 'redemption', id: redemption.id, entry: redemption },
      { kind: 'task', id: credit.id, entry: credit },
    ]);
  });

  it('a correction the balance covered: the reversal alone, the net is the whole credit', () => {
    const reversal = entry({ kind: 'reversal', amount: -10, taskTitle: 'Arrumar a cama', reversesId: 'c' });
    const [line] = groupCrystalStatement([reversal]);
    expect(line).toEqual({ kind: 'correction', id: reversal.id, reversal, adjustment: null, net: -10 });
    expect(crystalLineAmount(line!)).toBe(-10);
  });

  it('a correction with the family\'s adjustment: one line, either order, net is what left the balance', () => {
    const reversal = entry({ kind: 'reversal', amount: -25, taskTitle: 'Lavar a louça', reversesId: 'c' });
    const adjustment = entry({ kind: 'family_adjustment', amount: 15, reason: 'ajuste absorvido pela família', linkedId: reversal.id });
    reversal.linkedId = adjustment.id;
    const older = entry({ kind: 'credit', amount: 25, taskTitle: 'Lavar a louça' });
    for (const order of [[reversal, adjustment, older], [adjustment, reversal, older]]) {
      const lines = groupCrystalStatement(order);
      expect(lines.map((line) => line.kind)).toEqual(['correction', 'task']);
      expect(lines[0]).toMatchObject({ reversal, adjustment, net: -10, id: reversal.id });
      expect(crystalLineDate(lines[0]!)).toBe(reversal.createdAt);
    }
  });

  it('a pair split by the pages: alone until the other page is read, then one line', () => {
    const reversal = entry({ kind: 'reversal', amount: -25, reversesId: 'c' });
    const adjustment = entry({ kind: 'family_adjustment', amount: 15, linkedId: reversal.id });
    reversal.linkedId = adjustment.id;
    expect(groupCrystalStatement([adjustment]).map((line) => line.kind)).toEqual(['adjustment']);
    expect(groupCrystalStatement([adjustment, reversal]).map((line) => line.kind)).toEqual(['correction']);
  });
});

describe('signedCrystals', () => {
  it('the sign is always written: plus, the minus sign, or 0', () => {
    expect(signedCrystals(20)).toBe('+20');
    expect(signedCrystals(-10)).toBe('\u221210');
    expect(signedCrystals(0)).toBe('0');
  });
});

describe('nextCrystalCursor', () => {
  it('a full page points past its last entry; a short page is the end', () => {
    const page = [entry({ kind: 'credit', amount: 1 }), entry({ kind: 'credit', amount: 2 })];
    expect(nextCrystalCursor(page, 2)).toEqual({ createdAt: page[1]!.createdAt, id: page[1]!.id });
    expect(nextCrystalCursor(page, 3)).toBeNull();
    expect(nextCrystalCursor([], 2)).toBeNull();
  });
});
