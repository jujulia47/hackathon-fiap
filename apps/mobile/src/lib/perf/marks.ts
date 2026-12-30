// Time marks for ADR-011 on the phone: how long from tapping a tab to its screen being drawn. Read in
// development (the console and the components catalog) to fill docs/qualidade.md; no data leaves the
// phone.
const started = new Map<string, number>();
const last = new Map<string, number>();
const listeners = new Set<() => void>();

/** Starts a mark (the tap). */
export function markStart(name: string): void {
  started.set(name, performance.now());
}

/** Ends the mark started last, if any; returns the time in ms. */
export function markEnd(name: string): number | null {
  const start = started.get(name);
  if (start === undefined) return null;
  started.delete(name);
  const ms = Math.round(performance.now() - start);
  last.set(name, ms);
  if (__DEV__) console.info(`[perf] ${name}: ${ms} ms`);
  listeners.forEach((listener) => listener());
  return ms;
}

/** The last time measured for the mark, in ms. */
export function lastMark(name: string): number | null {
  return last.get(name) ?? null;
}

export function subscribeToMarks(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The tap on the Mapa tab until the map is drawn. */
export const MAP_TAB_MARK = 'map-tab';
