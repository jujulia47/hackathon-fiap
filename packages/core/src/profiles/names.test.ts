import { describe, expect, it } from 'vitest';
import { checkDisplayName, checkFamilyName, checkName, firstName, trimName } from './names';

describe('trimName', () => {
  it('removes spaces at the ends and repeated spaces between words', () => {
    expect(trimName('  Ana   Luiza  ')).toBe('Ana Luiza');
    expect(trimName('\tLeo\n')).toBe('Leo');
    expect(trimName('   ')).toBe('');
  });
});

describe('checkName', () => {
  it('is required after trimming', () => {
    expect(checkName('   ', 40)).toBe('required');
  });

  it('counts the trimmed length, in characters', () => {
    expect(checkName(` ${'a'.repeat(40)} `, 40)).toBeNull();
    expect(checkName('a'.repeat(41), 40)).toBe('too_long');
    // An emoji is one character, not two UTF-16 units.
    expect(checkName(`${'a'.repeat(39)}🙂`, 40)).toBeNull();
  });

  it('uses the limits of the rules: 40 for a person, 60 for a family', () => {
    expect(checkDisplayName('a'.repeat(41))).toBe('too_long');
    expect(checkFamilyName('a'.repeat(60))).toBeNull();
    expect(checkFamilyName('a'.repeat(61))).toBe('too_long');
  });
});

describe('firstName', () => {
  it('the first word, trimmed', () => {
    expect(firstName('  Luísa   Souza ')).toBe('Luísa');
    expect(firstName('Bia')).toBe('Bia');
    expect(firstName('')).toBe('');
  });
});
