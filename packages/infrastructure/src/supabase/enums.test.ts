// The core's lists and the database's enums are the same, in the same order (the generated
// Constants come from the local database: npm run db:types).
import { BADGE_TYPES, MARKS, SKILL_LEVELS } from '@hackathon/core';
import { describe, expect, it } from 'vitest';
import { Constants } from './database.types';

describe('enums of the gamification (B5-1)', () => {
  it('badge_type is BADGE_TYPES', () => {
    expect(Constants.public.Enums.badge_type).toEqual(BADGE_TYPES);
  });

  it('skill_level is SKILL_LEVELS, from the lowest', () => {
    expect(Constants.public.Enums.skill_level).toEqual(SKILL_LEVELS);
  });

  it('occurrence_mark has the same marks as MARKS', () => {
    expect([...Constants.public.Enums.occurrence_mark].sort()).toEqual([...MARKS].sort());
  });
});
