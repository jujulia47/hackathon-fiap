import { messages } from '@/messages/pt-BR';

export const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

const brazilNames = messages.onboarding.family.brazilTimezones;

/** The Brazilian timezones, in the order of the list (São Paulo first). */
export const BRAZIL_TIMEZONES = Object.keys(brazilNames);

export interface TimezoneOption {
  value: string;
  label: string;
}

let others: TimezoneOption[] | null = null;

/**
 * Every other IANA timezone this runtime knows, by name ("America/New_York" -> "America/New York").
 * Computed once: the list is a stable snapshot for useSyncExternalStore.
 */
export function otherTimezones(): TimezoneOption[] {
  others ??= (typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [])
    .filter((zone) => !(zone in brazilNames))
    .map((zone) => ({ value: zone, label: zone.replaceAll('_', ' ') }));
  return others;
}

/** Server snapshot: the list depends on the runtime, so the server renders the Brazilian ones only. */
export const NO_OTHER_TIMEZONES: TimezoneOption[] = [];

export const BRAZIL_TIMEZONE_OPTIONS: TimezoneOption[] = BRAZIL_TIMEZONES.map((zone) => ({
  value: zone,
  label: brazilNames[zone] ?? zone,
}));

/** The browser's timezone when it is one of the list; otherwise São Paulo. */
export function browserTimezone(): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (zone && (zone in brazilNames || otherTimezones().some((option) => option.value === zone))) return zone;
  return DEFAULT_TIMEZONE;
}
