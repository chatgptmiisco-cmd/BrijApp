/**
 * Server feature-flag overlay. Rules (fail closed):
 *  - A module that is OFF in this build stays OFF: the server can never switch on code that is not
 *    shipped or not finished.
 *  - A module that is ON in this build is switched OFF only by an explicit server `false`.
 *  - Missing/unreachable server values never turn anything on; they keep the last known value
 *    (cached) or the local default.
 */
export type FlagMap = Readonly<Record<string, boolean>>;

export function effectiveFlag(
  key: string,
  localDefaults: FlagMap,
  serverFlags: FlagMap | undefined,
): boolean {
  if (localDefaults[key] !== true) return false;
  return serverFlags?.[key] !== false;
}

/** Validates an untrusted server response into a flag map; anything malformed is dropped. */
export function parseServerFlags(rows: unknown): FlagMap {
  const out: Record<string, boolean> = {};
  if (!Array.isArray(rows)) return out;
  for (const row of rows) {
    if (typeof row !== 'object' || row === null) continue;
    const r = row as Record<string, unknown>;
    if (typeof r.key === 'string' && typeof r.enabled === 'boolean') out[r.key] = r.enabled;
  }
  return out;
}
