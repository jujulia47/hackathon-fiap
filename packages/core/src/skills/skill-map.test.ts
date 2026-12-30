import { describe, expect, it } from 'vitest';
import { MAX_MAP_REGIONS, placeOnMap, regionFog } from './skill-map';

describe('regionFog', () => {
  it('dense with help, partial with a reminder, none alone', () => {
    expect(regionFog('with_help', false)).toBe('dense');
    expect(regionFog('with_reminder', false)).toBe('partial');
    expect(regionFog('independent', false)).toBe('none');
  });

  it('after the level went down, a light fog at any level: the region stays visible', () => {
    expect(regionFog('with_reminder', true)).toBe('light');
    expect(regionFog('with_help', true)).toBe('light');
  });
});

const SLOTS = [
  { id: 'school', skillKey: 'school' },
  { id: 'time', skillKey: 'time' },
  { id: 'home', skillKey: 'home' },
  { id: 'organization', skillKey: 'organization' },
  { id: 'money', skillKey: 'money' },
  { id: 'self_care', skillKey: 'self_care' },
  { id: 'free-1', skillKey: null },
  { id: 'free-2', skillKey: null },
];
const skill = (key: string | null, name = key ?? 'custom') => ({ key, name });

describe('placeOnMap', () => {
  it('a default skill on its own slot, whatever the order of the list', () => {
    const { placed, left } = placeOnMap([skill('organization'), skill('school')], SLOTS);
    expect(placed.map(({ skill, slot }) => [skill.name, slot.id])).toEqual([
      ['organization', 'organization'],
      ['school', 'school'],
    ]);
    expect(left).toEqual([]);
  });

  it("the family's own skills on the free slots, then on those of the defaults not on this map", () => {
    const skills = [skill('school'), skill(null, 'Música'), skill(null, 'Xadrez'), skill(null, 'Natação')];
    const { placed } = placeOnMap(skills, SLOTS);
    expect(placed.map(({ skill, slot }) => [skill.name, slot.id])).toEqual([
      ['school', 'school'],
      ['Música', 'free-1'],
      ['Xadrez', 'free-2'],
      ['Natação', 'time'],
    ]);
  });

  it(`at most ${MAX_MAP_REGIONS} regions: the rest is left for the list`, () => {
    const skills = [...SLOTS.slice(0, 6).map((slot) => skill(slot.skillKey)), ...['A', 'B', 'C'].map((name) => skill(null, name))];
    const { placed, left } = placeOnMap(skills, SLOTS);
    expect(placed).toHaveLength(MAX_MAP_REGIONS);
    expect(left.map((entry) => entry.name)).toEqual(['C']);
    expect(new Set(placed.map(({ slot }) => slot.id)).size).toBe(MAX_MAP_REGIONS);
  });

  it('a key with no slot of its own waits like a skill of the family', () => {
    const { placed } = placeOnMap([skill('reading')], SLOTS);
    expect(placed[0]!.slot.id).toBe('free-1');
  });
});
