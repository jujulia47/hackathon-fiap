import AsyncStorage from '@react-native-async-storage/async-storage';

// "Agora não" in the reminders' intro: kept on this phone, so the intro is not shown again (the
// small row in "Meu dia" still offers to turn the reminders on).
const KEY = 'reminders-intro:dismissed';

export async function introDismissed(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === '1';
  } catch {
    return false;
  }
}

export async function dismissIntro(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, '1');
  } catch {
    // Not saved: the intro may show once more, nothing breaks.
  }
}
