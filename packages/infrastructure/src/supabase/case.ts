// snake_case -> camelCase for data whose shape is not known ahead (rule error details). The
// entities have their own mappers, with every field written out.

const toCamel = (key: string) => key.replace(/_([a-z0-9])/g, (_match, letter: string) => letter.toUpperCase());

/** Converts the keys of objects, nested ones and those in arrays. Values stay as they are. */
export function camelizeKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelizeKeys);
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [toCamel(key), camelizeKeys(item)]));
  }
  return value;
}
