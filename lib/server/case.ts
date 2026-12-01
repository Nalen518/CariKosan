/** snake_case → camelCase for one key (DB rows → API JSON, API_Contract.md §1.5). */
export const camelKey = (k: string) => k.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** Deep-converts object keys to camelCase. Arrays and nested objects are handled; values untouched. */
export function camelize<T = unknown>(value: unknown): T {
  if (Array.isArray(value)) return value.map((v) => camelize(v)) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [camelKey(k), camelize(v)]),
    ) as T;
  }
  return value as T;
}
