import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { MyContext, SkillProgressEntry } from '@hackathon/core';
import { colors } from '@hackathon/tokens';
import { act, fireEvent, screen, within } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';

import ChildLayout from '@/app/(child)/_layout';
import ChildHomeRoute from '@/app/(child)/home';
import SkillRoute from '@/app/(child)/progress/[skillId]';
import ProgressRoute from '@/app/(child)/progress/index';
import { messages } from '@/messages/pt-BR';
import { fabricStyleProblems } from '@/testing/fabric-styles';
import { FAKE_CHILD_CONTEXT, fakeFootprint, fakeRepositories, fakeSkillProgress, type FakeOptions } from '@/testing/fake-repositories';
import { freezeClock } from '@/testing/freeze-clock';
import { renderApp } from '@/testing/render-app';

const text = messages.progress;
const ROUTES = {
  '(child)/_layout': ChildLayout,
  '(child)/home': ChildHomeRoute,
  '(child)/progress/index': ProgressRoute,
  '(child)/progress/[skillId]': SkillRoute,
};
/** The steps and the footprints are hidden from TalkBack: the words and the trail's label say them. */
const HIDDEN = { includeHiddenElements: true };
const TEEN: MyContext = { ...FAKE_CHILD_CONTEXT, mode: 'teen' };

// Luísa's skills; the clock of the tests is 22/12, 10h in São Paulo. Footprints newest first.
const BED = { title: 'Arrumar a cama', icon: 'bed', category: 'home' as const };
const ORGANIZATION = fakeSkillProgress({
  skillId: 'organization',
  level: 'with_reminder',
  daysPracticed: 4,
  footprints: [
    fakeFootprint({ id: 'o1', day: '2026-12-22' }),
    fakeFootprint({ id: 'o2', day: '2026-12-21' }),
    fakeFootprint({ id: 'o3', day: '2026-12-20', result: 'reminded' }),
    fakeFootprint({ id: 'o4', day: '2026-12-19', task: BED }),
    fakeFootprint({ id: 'o5', day: '2026-12-18', result: 'not_done' }),
    // Out of the window (5): in the detail only.
    fakeFootprint({ id: 'o6', day: '2026-12-17', result: 'helped' }),
  ],
});
// A secondary skill of the backpack: half footprints.
const SCHOOL = fakeSkillProgress({
  skillId: 'school',
  key: 'school',
  name: 'Escola e estudos',
  icon: 'school',
  level: 'with_help',
  daysPracticed: 3,
  footprints: [
    fakeFootprint({ id: 's1', day: '2026-12-22', weight: 0.5, result: 'reminded' }),
    fakeFootprint({ id: 's2', day: '2026-12-21', weight: 0.5, result: 'independent' }),
    fakeFootprint({ id: 's3', day: '2026-12-20', weight: 0.5, result: 'helped' }),
    fakeFootprint({ id: 's4', day: '2026-12-19', weight: 0.5, result: 'reminded' }),
  ],
});
const TIME = fakeSkillProgress({
  skillId: 'time',
  key: 'time',
  name: 'Tempo e rotina',
  icon: 'time',
  level: 'independent',
  daysPracticed: 1,
  footprints: [fakeFootprint({ id: 't1', day: '2026-12-22' })],
});
const SKILLS = [ORGANIZATION, SCHOOL, TIME];

async function open(path: string, options: Pick<FakeOptions, 'context'> & { skills?: FakeOptions['skills'] } = {}) {
  const fakes = fakeRepositories({ userId: 'anonymous-1', skills: SKILLS, ...options });
  await renderApp(ROUTES, fakes.all, path);
  return fakes;
}

const card = (skillId: string) => screen.getByTestId(`skill-${skillId}`);
const styleOf = (element: { props: { style?: unknown } }) =>
  StyleSheet.flatten(element.props.style as never) as { width?: number; backgroundColor?: string; borderColor?: string };

beforeEach(() => freezeClock());

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('"Meu progresso" in "Meu dia"', () => {
  it('beside the CrystalChip; a tap opens "Meu progresso"', async () => {
    await open('/home');
    const button = await screen.findByRole('button', { name: text.open.child });
    await fireEvent.press(button);
    expect(await screen.findByTestId('progress-screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/progress');
  });
});

describe('the list of skills', () => {
  it('each skill: name, the level in words and in 3 steps, the trail and how far to the next level', async () => {
    await open('/progress');
    await screen.findByTestId('skill-list');
    expect(screen.getByText(text.title.child)).toBeOnTheScreen();

    const organization = within(card('organization'));
    expect(organization.getByText('Organização')).toBeOnTheScreen();
    expect(organization.getByText('Com lembrete')).toBeOnTheScreen();
    expect(organization.getAllByTestId(/^skill-organization-steps-\d-reached$/, HIDDEN)).toHaveLength(2);
    expect(organization.getByText('3 de 5 sozinho para revelar a próxima parte do mapa')).toBeOnTheScreen();
    expect(organization.getByText('Falta 1 pegada sozinho para subir')).toBeOnTheScreen();
    // The window, oldest first, left to right: the 6th footprint is out.
    expect(organization.getAllByTestId(/^footprint-/, HIDDEN).map((footprint) => footprint.props.testID)).toEqual([
      'footprint-o5',
      'footprint-o4',
      'footprint-o3',
      'footprint-o2',
      'footprint-o1',
    ]);

    // Half footprints: the halves count by half ("1,5 de 5").
    const school = within(card('school'));
    expect(school.getByText('Com ajuda')).toBeOnTheScreen();
    expect(school.getAllByTestId(/^skill-school-steps-\d-reached$/, HIDDEN)).toHaveLength(1);
    expect(school.getByText('1,5 de 5 com lembrete ou sozinho para revelar a próxima parte do mapa')).toBeOnTheScreen();
    expect(school.getByText('Faltam 3 pegadas com lembrete ou sozinho para subir')).toBeOnTheScreen();

    // At the top: no goal, keep practicing.
    const time = within(card('time'));
    expect(time.getAllByTestId(/^skill-time-steps-\d-reached$/, HIDDEN)).toHaveLength(3);
    expect(time.getByText(text.top.child)).toBeOnTheScreen();
    expect(time.queryByText(/de 5/)).toBeNull();
    // The week's summary is the teen's only.
    expect(screen.queryByText(/Praticou/)).toBeNull();
  });

  it('the marks by color and icon; a half footprint is smaller; not done is an empty outline, never red', async () => {
    await open('/progress');
    await screen.findByTestId('skill-list');
    const alone = screen.getByTestId('footprint-o1', HIDDEN);
    const reminded = screen.getByTestId('footprint-o3', HIDDEN);
    const notDone = screen.getByTestId('footprint-o5', HIDDEN);
    const half = screen.getByTestId('footprint-s2', HIDDEN);
    expect(styleOf(alone).backgroundColor).toBe(colors.light.forest);
    expect(styleOf(reminded).borderColor).toBe(colors.light.gold);
    // Each mark carries its icon; not done carries none.
    expect(alone.children).toHaveLength(1);
    expect(reminded.children).toHaveLength(1);
    expect(notDone.children).toHaveLength(0);
    expect(styleOf(notDone).borderColor).toBe(colors.light['line-strong']);
    expect(styleOf(notDone).backgroundColor).toBeUndefined();
    expect(Object.values(styleOf(notDone))).not.toContain(colors.light.error);
    expect(styleOf(half).width).toBeLessThan(styleOf(alone).width!);
    expect(fabricStyleProblems(screen.container)).toEqual([]);
  });

  it('TalkBack: the card read whole, the trail as a summary', async () => {
    await open('/progress');
    await screen.findByTestId('skill-list');
    expect(screen.getByTestId('skill-organization-trail').props.accessibilityLabel).toBe(
      'Últimas 5: 3 sozinho, 1 com lembrete, 1 não feita',
    );
    expect(screen.getByTestId('skill-school-trail').props.accessibilityLabel).toBe('Últimas 4: 1 sozinho, 2 com lembrete, 1 com ajuda');
    const button = screen.getByRole('button', {
      name:
        'Organização. Nível 2 de 3: com lembrete. Últimas 5: 3 sozinho, 1 com lembrete, 1 não feita. ' +
        '3 de 5 sozinho para revelar a próxima parte do mapa. Falta 1 pegada sozinho para subir',
    });
    expect(button.props.accessibilityHint).toBe(text.openSkill('Organização'));
    expect(screen.getByRole('button', { name: /^Tempo e rotina\. Nível 3 de 3: sozinho\. Última 1: 1 sozinho\. Você já faz sozinho/ })).toBeOnTheScreen();
  });

  it('no skill yet: the empty state', async () => {
    await open('/progress', { skills: [] });
    expect(await screen.findByText(text.empty.title)).toBeOnTheScreen();
  });

  it('a skill with no footprint says so, with no trail', async () => {
    await open('/progress', { skills: [fakeSkillProgress({ skillId: 'home', name: 'Casa e família', level: 'with_help' })] });
    const home = within(await screen.findByTestId('skill-home'));
    expect(home.getByText(text.noFootprints.child)).toBeOnTheScreen();
    expect(home.queryByTestId('skill-home-trail')).toBeNull();
    expect(home.getByText('Faltam 5 pegadas com lembrete ou sozinho para subir')).toBeOnTheScreen();
  });

  it('live: a new footprint moves the trail and the sentence without leaving the screen', async () => {
    const fakes = await open('/progress');
    await screen.findByText('Falta 1 pegada sozinho para subir');
    const moved: SkillProgressEntry = { ...ORGANIZATION, level: 'independent', footprints: [fakeFootprint({ id: 'o0' }), ...ORGANIZATION.footprints] };
    await act(async () => fakes.receiveSkills([moved, SCHOOL, TIME]));
    expect(await screen.findByTestId('footprint-o0', HIDDEN)).toBeOnTheScreen();
    expect(within(card('organization')).getByText(text.top.child)).toBeOnTheScreen();
    expect(fakes.skills.listSkillProgress).toHaveBeenCalledWith('child-1');
  });
});

describe("a skill's detail", () => {
  it('a tap opens it: every footprint, newest first, with the task, the day and the mark', async () => {
    await open('/progress');
    await fireEvent.press(await screen.findByTestId('skill-organization'));
    expect(await screen.findByTestId('skill-screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/progress/organization');
    const list = screen.getByTestId('footprint-list');
    expect(within(list).getAllByText(/ · /).map((line) => line.props.children)).toEqual([
      'Preparar a mochila · hoje · sozinho',
      'Preparar a mochila · ontem · sozinho',
      'Preparar a mochila · 20/12 · com lembrete',
      'Arrumar a cama · 19/12 · sozinho',
      'Preparar a mochila · 18/12 · não feita',
      'Preparar a mochila · 17/12 · com ajuda',
    ]);
    expect(screen.getByText('Falta 1 pegada sozinho para subir')).toBeOnTheScreen();
  });

  it('TalkBack: each footprint read with its mark and its task; a half one says so', async () => {
    await open('/progress/school');
    await screen.findByTestId('footprint-list');
    expect(screen.getByTestId('footprint-row-s1').props.accessibilityLabel).toBe('Com lembrete, Preparar a mochila, hoje, meia pegada');
    expect(screen.getByTestId('footprint-row-s3').props.accessibilityLabel).toBe('Com ajuda, Preparar a mochila, 20/12, meia pegada');
    await fireEvent.press(screen.getByRole('button', { name: text.backToList.child }));
    expect(await screen.findByTestId('progress-screen')).toBeOnTheScreen();
  });

  it('a skill that is not there any more: "Não encontramos esta habilidade."', async () => {
    await open('/progress/gone');
    expect(await screen.findByText(text.notFound)).toBeOnTheScreen();
  });
});

describe('the teen mode', () => {
  it('the same, more directly, with the week: "Praticou Organização em 4 dos 7 dias"', async () => {
    await open('/home', { context: TEEN });
    await fireEvent.press(await screen.findByRole('button', { name: text.open.teen }));
    await screen.findByTestId('skill-list');
    expect(screen.getByText(text.title.teen)).toBeOnTheScreen();
    const organization = within(card('organization'));
    expect(organization.getByText('3 de 5 sozinho para o próximo nível')).toBeOnTheScreen();
    expect(organization.getByText('Falta 1 sozinho para subir de nível')).toBeOnTheScreen();
    expect(organization.getByText('Praticou Organização em 4 dos 7 dias')).toBeOnTheScreen();
    expect(within(card('time')).getByText(text.top.teen)).toBeOnTheScreen();
    expect(within(card('time')).getByText('Praticou Tempo e rotina em 1 dos 7 dias')).toBeOnTheScreen();
    // No map talk, no diminutives.
    expect(screen.queryByText(/mapa/)).toBeNull();
    const diminutives = screen
      .queryAllByText(/inh[oa]s?\b/)
      .map((node) => String(node.props.children))
      // "sozinho" (alone) is not a diminutive.
      .filter((words) => /inh[oa]s?\b/.test(words.toLowerCase().replace(/sozinho/g, '')));
    expect(diminutives).toEqual([]);
  });

  it('the detail in the teen words, the week included', async () => {
    await open('/progress/organization', { context: TEEN });
    await screen.findByTestId('footprint-list');
    expect(screen.getByText(text.footprintsTitle.teen)).toBeOnTheScreen();
    expect(screen.getByText('Praticou Organização em 4 dos 7 dias')).toBeOnTheScreen();
  });
});
