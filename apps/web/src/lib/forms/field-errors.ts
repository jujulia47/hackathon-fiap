// Per-field error messages of a form, shared by every form of the app.

/** One message per field with a problem; fields without one are left out. */
export type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

/** Removes the fields without an error, so FieldErrors only lists real problems. */
export function compactErrors<Field extends string>(errors: Record<Field, string | undefined>): FieldErrors<Field> {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as FieldErrors<Field>;
}
