/**
 * Helpers for forward-compatible JSON round trips.
 *
 * Imported documents may contain keys this editor does not understand yet.
 * They are parked in an internal `__extra` bag and merged back into the
 * on-disk shape on export, so an older editor does not silently delete fields
 * written by a newer launcher.
 */

export function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Unknown keys on one object. `stored` is an existing `__extra` bag from a
 * previous import (via IndexedDB); fresh keys from `source` win over it.
 */
export function unknownKeys(
  source: Record<string, unknown>,
  known: ReadonlySet<string>,
  stored?: unknown,
): Record<string, unknown> | undefined {
  const extra: Record<string, unknown> = { ...(asObject(stored) ?? {}) };
  for (const [key, value] of Object.entries(source)) {
    if (key !== "__extra" && !known.has(key)) extra[key] = value;
  }
  return Object.keys(extra).length > 0 ? extra : undefined;
}

/** Merges an object's `__extra` bag back under its known keys for output. */
export function withExtras<T extends { __extra?: Record<string, unknown> }>(
  value: T,
): Record<string, unknown> {
  const { __extra, ...known } = value;
  return { ...(__extra ?? {}), ...known };
}

/** Removes an internal `__extra` key from an otherwise pass-through object. */
export function stripExtra<T extends object>(value: T): Record<string, unknown> {
  const { __extra, ...known } = value as T & { __extra?: Record<string, unknown> };
  void __extra;
  return known as Record<string, unknown>;
}
