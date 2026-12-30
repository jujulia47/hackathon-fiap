import { describe, expect, it } from 'vitest';
import { fakeFootprint, fakeSkillProgress } from '@/testing/fake-repositories';
import { formatWeight, skillRow, trailSummary } from './skill-labels';

const ORGANIZATION = fakeSkillProgress({
  skillId: 'organization',
  level: 'with_reminder',
  daysPracticed: 5,
  footprints: [
    fakeFootprint({ id: 'o1', day: '2026-12-22' }),
    fakeFootprint({ id: 'o2', day: '2026-12-21' }),
    fakeFootprint({ id: 'o3', day: '2026-12-20', result: 'reminded' }),
    fakeFootprint({ id: 'o4', day: '2026-12-19' }),
    fakeFootprint({ id: 'o5', day: '2026-12-18', result: 'not_done' }),
    fakeFootprint({ id: 'o6', day: '2026-12-17', result: 'helped' }),
  ],
});

describe('skillRow', () => {
  it('the level in words and steps, the window oldest first, and how far to the next level', () => {
    const row = skillRow(ORGANIZATION);
    expect(row).toMatchObject({
      level: 'Com lembrete',
      step: 2,
      stepsLabel: 'Nível 2 de 3: com lembrete',
      goal: '3 de 5 sozinho para revelar a próxima parte do mapa',
      next: 'Falta 1 pegada sozinho para subir',
      week: 'Praticou em 5 dos últimos 7 dias',
      trailSummary: 'Últimas 5: 3 sozinho, 1 com lembrete, 1 não feita',
    });
    expect(row.trail.map((footprint) => footprint.id)).toEqual(['o5', 'o4', 'o3', 'o2', 'o1']);
    expect(row.trail[0]!.label).toBe('Não feita, Preparar a mochila, 18/12');
  });

  it('half footprints count by half, and say so', () => {
    const row = skillRow(
      fakeSkillProgress({
        skillId: 'school',
        level: 'with_help',
        daysPracticed: 1,
        footprints: [
          fakeFootprint({ id: 's1', weight: 0.5, result: 'reminded' }),
          fakeFootprint({ id: 's2', weight: 0.5, result: 'independent' }),
          fakeFootprint({ id: 's3', weight: 0.5, result: 'helped' }),
          fakeFootprint({ id: 's4', weight: 0.5, result: 'reminded' }),
        ],
      }),
    );
    expect(row.goal).toBe('1,5 de 5 com lembrete ou sozinho para revelar a próxima parte do mapa');
    expect(row.next).toBe('Faltam 3 pegadas com lembrete ou sozinho para subir');
    expect(row.week).toBe('Praticou em 1 dos últimos 7 dias');
    expect(row.trail[0]!.label).toBe('Com lembrete, Preparar a mochila, 22/12, meia pegada (habilidade secundária)');
  });

  it('at the top: no goal, keep practicing', () => {
    const row = skillRow(fakeSkillProgress({ skillId: 'time', level: 'independent', footprints: [fakeFootprint({ id: 't1' })] }));
    expect(row).toMatchObject({ step: 3, goal: null, next: 'Já faz sozinho. Agora é continuar praticando.', trailSummary: 'Última 1: 1 sozinho' });
  });

  it('no footprint yet', () => {
    const row = skillRow(fakeSkillProgress({ skillId: 'home', level: 'with_help' }));
    expect(row.trail).toEqual([]);
    expect(row.trailSummary).toBe('Ainda sem pegadas');
    expect(row.next).toBe('Faltam 5 pegadas com lembrete ou sozinho para subir');
  });
});

describe('formatting', () => {
  it('weights with a comma; the summary leaves out the kinds with none', () => {
    expect(formatWeight(3)).toBe('3');
    expect(formatWeight(3.5)).toBe('3,5');
    expect(trailSummary([{ result: 'helped' }, { result: 'helped' }])).toBe('Últimas 2: 2 com ajuda');
  });
});
