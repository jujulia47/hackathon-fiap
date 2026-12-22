import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

/** The typed client every repository receives: browser, server or plain. */
export type DatabaseClient = SupabaseClient<Database>;
