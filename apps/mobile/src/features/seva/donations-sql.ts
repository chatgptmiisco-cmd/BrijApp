import type { SqlExecutor } from '../../core/storage/migrations.ts';

/**
 * My donations (My Seva), local only. These are the person's OWN notes of what they gave to an organisation: the app takes no
 * payment and cannot confirm a donation, so nothing here is called "paid" or "verified". Every query is scoped to the owner.
 */
export interface DonationNote {
  readonly id: string;
  readonly orgId: string;
  readonly orgName: string;
  /** Rupees, whole number. Stored as paise. */
  readonly amountRupees: number;
  /** yyyy-mm-dd, the day the person gave. */
  readonly donatedOn: string;
  readonly note: string | null;
  readonly createdAt: string;
}

export const MAX_RUPEES = 1_000_000;

interface Row {
  id: string;
  org_id: string;
  org_name: string;
  amount_paise: number;
  donated_on: string;
  note: string | null;
  created_at: string;
}

const toNote = (r: Row): DonationNote => ({
  id: r.id,
  orgId: r.org_id,
  orgName: r.org_name,
  amountRupees: Math.round(r.amount_paise / 100),
  donatedOn: r.donated_on,
  note: r.note,
  createdAt: r.created_at,
});

/** Whole rupees from what was typed ("1,500", "₹ 500"): null when empty, zero, too large or not a plain number. */
export function parseRupees(input: string): number | null {
  const digits = input.replace(/[,\s₹]/g, '');
  if (!/^\d{1,7}$/.test(digits)) return null;
  const n = Number(digits);
  return n >= 1 && n <= MAX_RUPEES ? n : null;
}

/** "31-12-2026" (day-month-year) to "2026-12-31"; null when it is not a real date or lies after `today` (yyyy-mm-dd). */
export function parseDayMonthYear(input: string, today: string): string | null {
  const m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})$/.exec(input.trim());
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d || y < 2000) return null;
  const iso = `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return iso > today ? null : iso;
}

/** yyyy-mm-dd to "31-12-2026" for the form. */
export const toDayMonthYear = (iso: string): string => iso.split('-').reverse().join('-');

export async function addDonation(
  db: SqlExecutor,
  ownerId: string,
  n: { id: string; orgId: string; orgName: string; amountRupees: number; donatedOn: string; note: string | null },
  nowIso: string,
): Promise<boolean> {
  const note = n.note && n.note.trim() !== '' ? n.note.trim().slice(0, 300) : null;
  const result = await db.runAsync(
    `INSERT INTO local_donations (id, owner_id, org_id, org_name, amount_paise, donated_on, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
    n.id,
    ownerId,
    n.orgId,
    n.orgName.slice(0, 200),
    Math.round(n.amountRupees) * 100,
    n.donatedOn,
    note,
    nowIso,
  );
  return (result as { changes?: number }).changes === 1;
}

export async function listDonations(db: SqlExecutor, ownerId: string): Promise<DonationNote[]> {
  const rows = await db.getAllAsync<Row>(
    `SELECT id, org_id, org_name, amount_paise, donated_on, note, created_at
       FROM local_donations WHERE owner_id = ? ORDER BY donated_on DESC, created_at DESC, id LIMIT 500`,
    ownerId,
  );
  return rows.map(toNote);
}

export async function deleteDonation(db: SqlExecutor, ownerId: string, id: string): Promise<boolean> {
  const result = await db.runAsync(`DELETE FROM local_donations WHERE owner_id = ? AND id = ?`, ownerId, id);
  return (result as { changes?: number }).changes === 1;
}

export const totalRupees = (list: readonly DonationNote[]): number => list.reduce((s, d) => s + d.amountRupees, 0);

/** Indian digit grouping: 1234567 -> "12,34,567". */
export function formatRupees(n: number): string {
  const s = String(Math.max(0, Math.round(n)));
  if (s.length <= 3) return `₹${s}`;
  const head = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `₹${head},${s.slice(-3)}`;
}
