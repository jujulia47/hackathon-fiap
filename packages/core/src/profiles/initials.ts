/**
 * The avatar's initials: the first letter of the first and of the last word, in capitals
 * ("Ana Luiza Souza" -> "AS"; "Bia" -> "B"). Both apps draw the avatar with them.
 */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? '') : '';
  return `${first}${last}`.toLocaleUpperCase('pt-BR');
}
