import { describe, expect, it } from 'vitest';

import { initials } from './initials';

describe('initials', () => {
  it('takes the first letter of the first and of the last word', () => {
    expect(initials('Ana Luiza Souza')).toBe('AS');
    expect(initials('  joão   pedro ')).toBe('JP');
  });

  it('a single name gives one letter; an empty name gives none', () => {
    expect(initials('Bia')).toBe('B');
    expect(initials('   ')).toBe('');
  });

  it('keeps accented capitals', () => {
    expect(initials('érica ávila')).toBe('ÉÁ');
  });
});
