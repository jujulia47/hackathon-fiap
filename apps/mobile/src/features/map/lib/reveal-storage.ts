import AsyncStorage from '@react-native-async-storage/async-storage';

// The regions whose reveal this phone already showed (B5-3): the fog clears with a short animation
// once, the first time the map shows the region revealed, and then it just stays clear.
const keyOf = (childId: string) => `map-revealed:${childId}`;

export async function revealedSkills(childId: string): Promise<Set<string>> {
  try {
    const saved = await AsyncStorage.getItem(keyOf(childId));
    const ids: unknown = saved ? JSON.parse(saved) : [];
    return new Set(Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

export async function saveRevealedSkills(childId: string, ids: Iterable<string>): Promise<void> {
  try {
    await AsyncStorage.setItem(keyOf(childId), JSON.stringify([...new Set(ids)]));
  } catch {
    // Not saved: the reveal may play once more, nothing breaks.
  }
}
