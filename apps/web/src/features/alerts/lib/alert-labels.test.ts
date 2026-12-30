import { toSystemNotices } from '@hackathon/core';
import { describe, expect, it } from 'vitest';
import { fakeNotice } from '@/testing/fake-repositories';
import { elapsedLabel, noticeLine } from './alert-labels';

const NOW = new Date('2026-12-26T12:00:00Z');

describe('elapsedLabel', () => {
  it.each([
    ['2026-12-26T11:59:30Z', 'agora'],
    ['2026-12-26T11:59:00Z', 'há 1 minuto'],
    ['2026-12-26T11:48:00Z', 'há 12 minutos'],
    ['2026-12-26T11:00:00Z', 'há 1 hora'],
    ['2026-12-26T02:00:00Z', 'há 10 horas'],
    ['2026-12-25T12:00:00Z', 'há 1 dia'],
    ['2026-12-23T11:00:00Z', 'há 3 dias'],
  ])('%s → %s', (instant, label) => {
    expect(elapsedLabel(instant, NOW)).toBe(label);
  });
});

describe('noticeLine', () => {
  const names = (id: string) => (id === 'child-1' ? 'Luísa' : null);
  const [approved] = toSystemNotices([fakeNotice()]);
  const [device] = toSystemNotices([fakeNotice({ action: 'revoke_inactive_device', entity: 'device', task: null })]);

  it('says the child and the task', () => {
    expect(noticeLine(approved!, names)).toBe('Arrumar a mochila de Luísa foi confirmada automaticamente depois de 24 horas.');
    expect(noticeLine(device!, names)).toBe('O celular de Luísa foi desconectado por falta de uso.');
  });

  it('a correction by another guardian says who', () => {
    const [corrected] = toSystemNotices([fakeNotice({ action: 'correct', actor: { id: 'guardian-2', name: 'Bruno' } })]);
    expect(noticeLine(corrected!, names)).toBe('Bruno corrigiu a aprovação de Arrumar a mochila de Luísa. A tarefa voltou para refazer.');
    expect(noticeLine({ ...corrected!, actor: null }, names)).toMatch(/^Outro responsável corrigiu/);
  });

  it("another guardian's postpone says who and the new time, in the family's time zone", () => {
    const [moved] = toSystemNotices([
      fakeNotice({ action: 'postpone', actor: { id: 'guardian-2', name: 'Bruno' }, scheduledAt: '2026-12-26T19:30:00Z' }),
    ]);
    expect(moved!.kind).toBe('time_changed');
    expect(noticeLine(moved!, names, 'America/Sao_Paulo')).toBe('Bruno mudou o horário de hoje de Arrumar a mochila de Luísa para 16:30.');
    expect(noticeLine(moved!, names)).toBe('Bruno mudou o horário de hoje de Arrumar a mochila de Luísa.');
  });

  it('without a known child or task, says it in general words', () => {
    expect(noticeLine({ ...approved!, childId: 'gone', task: null }, names)).toBe(
      'Uma tarefa de uma criança foi confirmada automaticamente depois de 24 horas.',
    );
  });

  it('B5-1: the level, the badge (with its skill or alone) and the confidence suggestions', () => {
    const [up, down, skillBadge, badge, release, restore] = toSystemNotices([
      fakeNotice({ action: 'level_up', entity: 'skill', task: null, details: { skillName: 'Organização', level: 'with_reminder', badge: null } }),
      fakeNotice({ action: 'level_down', entity: 'skill', task: null, details: { skillName: 'Organização', level: 'with_help', badge: null } }),
      fakeNotice({ action: 'award_badge', entity: 'badge', task: null, details: { skillName: 'Organização', level: null, badge: 'on_my_own' } }),
      fakeNotice({ action: 'award_badge', entity: 'badge', task: null, details: { skillName: null, level: null, badge: 'focus' } }),
      fakeNotice({ action: 'suggest_release_confirmation', entity: 'task', pending: true }),
      fakeNotice({ action: 'suggest_restore_confirmation', entity: 'task', details: { skillName: 'Organização', level: null, badge: null } }),
    ]);
    expect(noticeLine(up!, names)).toBe('Organização de Luísa subiu para com lembrete.');
    expect(noticeLine(down!, names)).toBe('Organização de Luísa voltou para com ajuda. É hora de praticar de novo.');
    expect(noticeLine(skillBadge!, names)).toBe('Luísa ganhou o carimbo Por conta própria · Organização.');
    expect(noticeLine(badge!, names)).toBe('Luísa ganhou o carimbo Concentração.');
    expect(noticeLine(release!, names)).toBe(
      'Luísa já faz Arrumar a mochila por conta própria. Quer que essa tarefa não precise mais de conferência?',
    );
    expect(noticeLine(restore!, names)).toBe(
      'Organização de Luísa voltou um degrau e Arrumar a mochila está sem conferência. Quer pedir a conferência de novo? Dá para mudar na tarefa.',
    );
  });

  it('B5-1: without the details, general words', () => {
    const [up] = toSystemNotices([fakeNotice({ action: 'level_up', entity: 'skill', task: null })]);
    expect(noticeLine(up!, names)).toBe('Uma habilidade de Luísa subiu para outro nível.');
  });
});
