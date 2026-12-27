import type { SqlExecutor } from '../../core/storage/migrations.ts';

/**
 * Passport QR codes (PAS-06). The app can READ the structure of a Mera Brij check-in code but cannot
 * verify it: signature, expiry, nonce and revocation need the server verifier and the partner public
 * keys, which do not exist yet. So a scan is only ever stored as QR_PENDING, and the screen says so.
 * It is never described as proof of presence, never counted as a visit, and never opens a link.
 *
 * Accepted shape (no URL, no personal data): `MBQR1:<placeCode>:<token>`
 *   placeCode  1-64 of A-Z a-z 0-9 _ -
 *   token      8-512 of A-Z a-z 0-9 _ - .   (opaque; the server will define its content)
 */
export type QrParse =
  | { readonly ok: true; readonly placeCode: string; readonly token: string }
  | { readonly ok: false; readonly reason: 'EMPTY' | 'TOO_LONG' | 'NOT_MERA_BRIJ' | 'MALFORMED' };

const MAX_RAW = 700;
const PLACE = /^[A-Za-z0-9_-]{1,64}$/;
const TOKEN = /^[A-Za-z0-9_.-]{8,512}$/;

export function parseCheckinQr(raw: string): QrParse {
  const text = raw.trim();
  if (text === '') return { ok: false, reason: 'EMPTY' };
  if (text.length > MAX_RAW) return { ok: false, reason: 'TOO_LONG' };
  if (!text.startsWith('MBQR1:')) return { ok: false, reason: 'NOT_MERA_BRIJ' };
  const parts = text.split(':');
  if (parts.length !== 3) return { ok: false, reason: 'MALFORMED' };
  const [, placeCode, token] = parts as [string, string, string];
  if (!PLACE.test(placeCode) || !TOKEN.test(token)) return { ok: false, reason: 'MALFORMED' };
  return { ok: true, placeCode, token };
}

export interface QrScan {
  readonly id: string;
  readonly placeCode: string;
  readonly scannedAt: string;
  readonly status: 'QR_PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';
}

/** Stores the scan as pending. Scanning the same code again does not create a second record. */
export async function saveScan(
  db: SqlExecutor,
  ownerId: string,
  scan: { id: string; placeCode: string; token: string; scannedAt: string },
): Promise<'SAVED' | 'DUPLICATE'> {
  const result = await db.runAsync(
    `INSERT OR IGNORE INTO local_qr_scans (id, owner_id, place_code, token, scanned_at) VALUES (?, ?, ?, ?, ?)`,
    scan.id,
    ownerId,
    scan.placeCode,
    scan.token,
    scan.scannedAt,
  );
  return (result as { changes?: number }).changes === 1 ? 'SAVED' : 'DUPLICATE';
}

export async function listScans(db: SqlExecutor, ownerId: string, limit = 30): Promise<QrScan[]> {
  const rows = await db.getAllAsync<{ id: string; place_code: string; scanned_at: string; status: QrScan['status'] }>(
    `SELECT id, place_code, scanned_at, status FROM local_qr_scans WHERE owner_id = ? ORDER BY scanned_at DESC, id LIMIT ?`,
    ownerId,
    Math.min(Math.max(1, limit), 200),
  );
  return rows.map((r) => ({ id: r.id, placeCode: r.place_code, scannedAt: r.scanned_at, status: r.status }));
}

export type ScanOutcome = 'saved' | 'duplicate' | 'invalid';

/**
 * The one copy of "a code was scanned", shared by the phone camera and the web camera/typed-code screens.
 * A recognised code is stored as PENDING (never as a visit) and no link is ever opened from a code.
 * Rejects only on storage failure; the screens treat that as 'invalid'.
 */
export async function registerScan(
  db: SqlExecutor,
  ownerId: string,
  raw: string,
  clock: { id: string; now: string },
): Promise<ScanOutcome> {
  const parsed = parseCheckinQr(raw);
  if (!parsed.ok) return 'invalid';
  const result = await saveScan(db, ownerId, { id: clock.id, placeCode: parsed.placeCode, token: parsed.token, scannedAt: clock.now });
  return result === 'SAVED' ? 'saved' : 'duplicate';
}
