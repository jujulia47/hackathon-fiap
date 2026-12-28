// The child's phone, played by the test: an anonymous user of the infrastructure package on its own
// Supabase client (cookies in memory, like the phone's SecureStore), with the publishable key and
// the RLS of the app. It pairs with the code the guardian's page shows (ADR-018), then uses the same
// occurrence repository as the phone's "Meu dia" and guided task.
import {
  createSupabaseServerClient,
  signInAnonymously,
  SupabaseCrystalRepository,
  SupabaseDeviceRepository,
  SupabaseOccurrenceRepository,
  SupabaseTaskRepository,
} from '@hackathon/infrastructure';
import { supabaseSettings } from '@/lib/auth/env';
import { value } from './guardian-session';

export async function phoneSession() {
  const jar = new Map<string, string>();
  const client = createSupabaseServerClient({
    ...supabaseSettings(),
    cookies: {
      getAll: () => [...jar].map(([name, cookieValue]) => ({ name, value: cookieValue })),
      setAll: (cookies) => {
        for (const { name, value: cookieValue } of cookies) {
          if (cookieValue) jar.set(name, cookieValue);
          else jar.delete(name);
        }
      },
    },
  });
  await signInAnonymously(client);
  const devices = new SupabaseDeviceRepository(client);
  const tasks = new SupabaseTaskRepository(client);
  const occurrences = new SupabaseOccurrenceRepository(client);
  const crystals = new SupabaseCrystalRepository(client);

  return {
    /** The day's list, the child's actions on an occurrence and its Realtime, as on the phone. */
    occurrences,
    /** The balance, on the way and the statement, and their Realtime, as "Meus cristais" (B4-7). */
    crystals,
    /** pair_device with the code as read on the screen ("123 456"): the phone becomes the child. */
    pair: async (code: string) => value(await devices.pairDevice({ code, platform: 'android' })),
    /** The ids of the tasks this phone reads (none once it is no longer the child's). */
    taskIds: async () => {
      const result = await tasks.listTasks({});
      return result.ok ? result.value.map((task) => task.id) : [];
    },
  };
}
