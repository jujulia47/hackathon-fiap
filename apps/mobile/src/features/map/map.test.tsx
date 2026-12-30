import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ChildMode, DayPeriod, MyContext, SkillProgressEntry } from '@hackathon/core';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, within } from 'expo-router/testing-library';
import { Animated, StyleSheet } from 'react-native';

import ChildLayout from '@/app/(child)/_layout';
import CrystalsRoute from '@/app/(child)/crystals';
import ChildHomeRoute from '@/app/(child)/home';
import MapRoute from '@/app/(child)/map';
import SkillRoute from '@/app/(child)/progress/[skillId]';
import ProgressRoute from '@/app/(child)/progress/index';
import { loadMapImage } from '@/features/map/lib/map-images';
import { lastMark, MAP_TAB_MARK } from '@/lib/perf/marks';
import { messages } from '@/messages/pt-BR';
import { fabricStyleProblems } from '@/testing/fabric-styles';
import { FAKE_CHILD_CONTEXT, fakeFootprint, fakeRepositories, fakeSkillProgress } from '@/testing/fake-repositories';
import { freezeClock } from '@/testing/freeze-clock';
import { renderApp } from '@/testing/render-app';

// The images are decoded by expo-image's native module: here each load answers its map's name.
jest.mock('@/features/map/lib/map-images', () => ({
  loadMapImage: jest.fn((mode: string, period: string) => Promise.resolve(`${mode}-${period}`)),
}));
const loadImage = jest.mocked(loadMapImage);

const text = messages.map;
const ROUTES = {
  '(child)/_layout': ChildLayout,
  '(child)/home': ChildHomeRoute,
  '(child)/map': MapRoute,
  '(child)/crystals': CrystalsRoute,
  '(child)/progress/index': ProgressRoute,
  '(child)/progress/[skillId]': SkillRoute,
};
const TEEN: MyContext = { ...FAKE_CHILD_CONTEXT, mode: 'teen' };
/** The fog and the markers are hidden from TalkBack: the region's label says them. */
const HIDDEN = { includeHiddenElements: true };

// Luísa's skills: one per fog.
const SCHOOL = fakeSkillProgress({ skillId: 'school', key: 'school', name: 'Escola e estudos', icon: 'school', level: 'with_help' });
const TIME = fakeSkillProgress({ skillId: 'time', key: 'time', name: 'Tempo e rotina', icon: 'time', level: 'with_reminder' });
const ORGANIZATION = fakeSkillProgress({
  skillId: 'organization',
  level: 'independent',
  footprints: [fakeFootprint({ id: 'o1' })],
});
// Was "sozinho", went down one level: a light fog, the region still visible.
const HOME = fakeSkillProgress({ skillId: 'home', key: 'home', name: 'Casa e família', icon: 'home', level: 'with_reminder', levelDropped: true });
// A skill the guardians created: a free slot.
const MUSIC = fakeSkillProgress({ skillId: 'music', key: null, name: 'Música', icon: 'star', level: 'with_help' });
const SKILLS = [SCHOOL, TIME, ORGANIZATION, HOME, MUSIC];

/** The reveal of Organização was already shown on this phone (most tests start after it). */
const SEEN = ['organization'];

async function open(
  path: string,
  {
    skills = SKILLS,
    context = FAKE_CHILD_CONTEXT,
    seen = SEEN,
    period = 'morning',
    reducedMotion = false,
  }: { skills?: SkillProgressEntry[]; context?: MyContext; seen?: string[]; period?: DayPeriod; reducedMotion?: boolean } = {},
) {
  await AsyncStorage.setItem('map-revealed:child-1', JSON.stringify(seen));
  const fakes = fakeRepositories({ userId: 'anonymous-1', skills, context });
  await renderApp(ROUTES, fakes.all, path, { period, reducedMotion });
  return fakes;
}

const region = (id: string) => screen.getByTestId(`region-${id}`);
const fogOf = (id: string) => screen.queryAllByTestId(new RegExp(`^fog-${id}-`), HIDDEN).map((node) => String(node.props.testID).split('-').pop());
const regionBox = (id: string) => StyleSheet.flatten(screen.getByTestId(`region-box-${id}`).props.style as never) as { left?: string; top?: string };
/** The fog's reveals (the loading skeleton animates too: only the 300 ms fades to 0 count). */
const reveals = (timing: { mock: { calls: unknown[][] } }) =>
  timing.mock.calls.filter(([, config]) => (config as { toValue?: number; duration?: number }).toValue === 0 && (config as { duration?: number }).duration === 300);

beforeEach(() => freezeClock());

afterEach(async () => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  await AsyncStorage.clear();
  loadImage.mockClear();
});

describe('the tabs', () => {
  it('Hoje and Mapa; Mapa opens the map, Hoje goes back to "Meu dia"; no tabs on the other screens', async () => {
    await open('/home');
    await screen.findByTestId('my-day');
    const tabs = screen.getByTestId('tab-bar');
    expect(tabs.props.accessibilityLabel).toBe(messages.tabBar.label);
    expect(within(tabs).getAllByRole('tab').map((tab) => tab.props.accessibilityLabel)).toEqual(['Hoje', 'Mapa']);
    expect(within(tabs).getByRole('tab', { name: 'Hoje' }).props.accessibilityState).toEqual({ selected: true });

    await fireEvent.press(within(tabs).getByRole('tab', { name: 'Mapa' }));
    expect(await screen.findByTestId('skill-map')).toBeOnTheScreen();
    expect(screen).toHavePathname('/map');
    expect(screen.getByRole('tab', { name: 'Mapa' }).props.accessibilityState).toEqual({ selected: true });

    await fireEvent.press(screen.getByRole('tab', { name: 'Hoje' }));
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
    expect(screen).toHavePathname('/home');

    // "Meu progresso" is still a shortcut of "Meu dia", and it has no tabs.
    await fireEvent.press(screen.getByRole('button', { name: messages.progress.open.child }));
    expect(await screen.findByTestId('progress-screen')).toBeOnTheScreen();
    expect(screen.queryByTestId('tab-bar')).toBeNull();
  });

  it('the tap on Mapa starts the time mark; the map drawn ends it (ADR-011)', async () => {
    await open('/home');
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mapa' }));
    const image = await screen.findByTestId('map-image-child-morning', HIDDEN);
    await act(async () => image.props.onDisplay());
    expect(lastMark(MAP_TAB_MARK)).toEqual(expect.any(Number));
  });
});

describe('the map', () => {
  it("the period's image, loaded on demand at the screen's width, and each skill a region", async () => {
    await open('/map', { period: 'evening' });
    expect(await screen.findByTestId('map-image-child-evening', HIDDEN)).toBeOnTheScreen();
    expect(loadImage).toHaveBeenCalledWith('child', 'evening', expect.any(Number));
    expect(loadImage.mock.calls[0]![2]).toBeGreaterThan(0);
    for (const skill of SKILLS) expect(region(skill.skillId)).toBeOnTheScreen();
    expect(fabricStyleProblems(screen.container)).toEqual([]);
  });

  it('the fog by level: dense with help, partial with a reminder, none alone, light after the level went down', async () => {
    await open('/map');
    await screen.findByTestId('skill-map');
    expect(fogOf('school')).toEqual(['dense']);
    expect(fogOf('time')).toEqual(['partial']);
    expect(fogOf('organization')).toEqual([]);
    expect(fogOf('home')).toEqual(['light']);
  });

  it("a skill the guardians created gets a free slot; the defaults sit on their own landmark", async () => {
    await open('/map');
    await screen.findByTestId('skill-map');
    // The meadow by the river (free-1, x 0.83 → box at 58%), not a default's place.
    expect(regionBox('music').left).toBe('58%');
    expect(regionBox('organization').left).toBe('7%');
  });

  it('TalkBack: a list of regions, top to bottom, each read with its level and fog, and the hint', async () => {
    await open('/map');
    const map = await screen.findByTestId('skill-map');
    expect(map.props.accessibilityLabel).toBe('Mapa, 5 regiões');
    expect(within(map).getAllByRole('button').map((button) => button.props.accessibilityLabel)).toEqual([
      'Escola e estudos, com ajuda, névoa densa',
      'Tempo e rotina, com lembrete, névoa parcial',
      'Música, com ajuda, névoa densa',
      'Casa e família, com lembrete, névoa leve',
      'Organização, sozinho, região revelada',
    ]);
    expect(region('time').props.accessibilityHint).toBe('Toque para ver as pegadas');
  });

  it("a tap on a region opens the skill's footprints; \"Ver em lista\" opens Meu progresso", async () => {
    await open('/map');
    await fireEvent.press(await screen.findByTestId('region-time'));
    expect(await screen.findByTestId('skill-screen')).toBeOnTheScreen();
    expect(screen).toHavePathname('/progress/time');
    await fireEvent.press(screen.getByRole('button', { name: messages.progress.backToList.child }));
    await fireEvent.press(await screen.findByRole('button', { name: text.seeList }));
    expect(await screen.findByTestId('progress-screen')).toBeOnTheScreen();
  });

  it('at most 8 regions: the others are in the list', async () => {
    const extra = ['A', 'B', 'C', 'D'].map((name) => fakeSkillProgress({ skillId: `extra-${name}`, key: null, name: `Extra ${name}` }));
    await open('/map', { skills: [...SKILLS, ...extra] });
    await screen.findByTestId('skill-map');
    expect(screen.getAllByTestId(/^region-(?!box-)/)).toHaveLength(8);
    expect(screen.getByText(text.moreInList(1))).toBeOnTheScreen();
  });

  it('no skill yet: the empty state', async () => {
    await open('/map', { skills: [] });
    expect(await screen.findByText(text.empty.title)).toBeOnTheScreen();
  });

  it('live: a level that moves up changes the fog without leaving the map', async () => {
    const fakes = await open('/map');
    await screen.findByTestId('skill-map');
    await act(async () => fakes.receiveSkills([{ ...SCHOOL, level: 'with_reminder' }, TIME, ORGANIZATION, HOME, MUSIC]));
    expect(await screen.findByTestId('fog-school-partial', HIDDEN)).toBeOnTheScreen();
  });
});

describe('the reveal', () => {
  it('the first time a region is seen revealed, its fog clears with an animation, once', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await open('/map', { seen: [] });
    await screen.findByTestId('skill-map');
    expect(reveals(timing)).toHaveLength(1);
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(fogOf('organization')).toEqual([]);
    expect(JSON.parse((await AsyncStorage.getItem('map-revealed:child-1'))!)).toEqual(['organization']);
  });

  it('already seen: no fog and no animation', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await open('/map');
    await screen.findByTestId('skill-map');
    expect(reveals(timing)).toEqual([]);
    expect(fogOf('organization')).toEqual([]);
  });

  it('reduced motion: no animation, the region is simply revealed (and counts as seen)', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await open('/map', { seen: [], reducedMotion: true });
    await screen.findByTestId('skill-map');
    await act(async () => {});
    expect(reveals(timing)).toEqual([]);
    expect(fogOf('organization')).toEqual([]);
    expect(JSON.parse((await AsyncStorage.getItem('map-revealed:child-1'))!)).toEqual(['organization']);
  });
});

describe('the atlas (teen mode)', () => {
  it('the same regions with level markers instead of the fog; the light fog of a drop stays', async () => {
    await open('/map', { context: TEEN, period: 'night' });
    const map = await screen.findByTestId('skill-map');
    expect(screen.getByText(text.title.teen)).toBeOnTheScreen();
    expect(screen.getByTestId('map-image-teen-night', HIDDEN)).toBeOnTheScreen();
    expect(map.props.accessibilityLabel).toBe('Atlas, 5 regiões');
    expect(fogOf('school')).toEqual([]);
    expect(fogOf('time')).toEqual([]);
    expect(fogOf('home')).toEqual(['light']);
    expect(screen.getAllByTestId(/^marker-school-\d-reached$/, HIDDEN)).toHaveLength(1);
    expect(screen.getAllByTestId(/^marker-organization-\d-reached$/, HIDDEN)).toHaveLength(3);
    expect(region('school').props.accessibilityLabel).toBe('Escola e estudos, com ajuda, nível 1 de 3');
    expect(region('home').props.accessibilityLabel).toBe('Casa e família, com lembrete, nível 2 de 3, voltou um nível');
  });
});

describe('the illustrations', () => {
  it.each([
    ['child', 'morning'],
    ['child', 'night'],
    ['teen', 'afternoon'],
    ['teen', 'evening'],
  ] as [ChildMode, DayPeriod][])('the %s map of the %s', async (mode, period) => {
    await open('/map', { context: mode === 'teen' ? TEEN : FAKE_CHILD_CONTEXT, period });
    expect(await screen.findByTestId(`map-image-${mode}-${period}`, HIDDEN)).toBeOnTheScreen();
  });
});
