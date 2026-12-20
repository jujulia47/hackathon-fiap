/** Joins the class names that are present (false, null and undefined are skipped). */
export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}
