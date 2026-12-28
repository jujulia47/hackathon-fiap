// Names typed in the forms. The database refuses spaces at the ends (invalid_input), so the forms
// trim before sending and check the length the same way the database counts it.
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';

/** No spaces at the ends, and a single space between words. */
export function trimName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export type NameProblem = 'required' | 'too_long';

/** What is wrong with a name after trimming, or null. Length in characters (code points). */
export function checkName(value: string, maxLength: number): NameProblem | null {
  const length = [...trimName(value)].length;
  if (length === 0) return 'required';
  return length > maxLength ? 'too_long' : null;
}

export const checkDisplayName = (value: string, config: RulesConfig = DEFAULT_RULES_CONFIG) =>
  checkName(value, config.displayNameMaxLength);

export const checkFamilyName = (value: string, config: RulesConfig = DEFAULT_RULES_CONFIG) =>
  checkName(value, config.familyNameMaxLength);

/** The first word of a name, how the screens call a child in a sentence ("Luísa Souza" -> "Luísa"). */
export function firstName(name: string): string {
  return trimName(name).split(' ')[0] ?? '';
}
