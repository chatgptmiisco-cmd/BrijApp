/**
 * The optional "which sounds best with your voice" choice. Most recordings never see it: when the engine is confident about the
 * musical foundation (Sa) it just uses it. Only when it is NOT confident, the song has already been made conservatively (no drone,
 * never a confidently wrong key) and the person may listen to two or three previews of their own voice over a soft drone and pick one.
 * Nothing here needs musical knowledge, the network, or any server: the engine's own report carries the candidates.
 */
export interface TonicCandidate { readonly pc: number; readonly hz: number; readonly score: number }
export interface TonicOffer { readonly candidates: readonly TonicCandidate[]; readonly startS: number; readonly durS: number }

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** The offer to show for a finished on-device song, or null when none is needed (trusted or chosen key, too few candidates, bad report). */
export function tonicOfferFrom(reportJson: string | null | undefined): TonicOffer | null {
  if (!reportJson) return null;
  let a: Record<string, unknown>;
  try {
    const r: unknown = JSON.parse(reportJson);
    const analysis = typeof r === 'object' && r !== null ? (r as { analysis?: unknown }).analysis : null;
    if (typeof analysis !== 'object' || analysis === null) return null;
    a = analysis as Record<string, unknown>;
  } catch {
    return null;
  }
  if (a.tonic_trusted === true || a.tonic_from_singer === true) return null;
  if (!Array.isArray(a.tonic_candidates)) return null;
  const candidates: TonicCandidate[] = [];
  for (const c of a.tonic_candidates) {
    const o = c as Record<string, unknown>;
    if (isNum(o?.pc) && o.pc >= 0 && o.pc <= 11 && isNum(o.hz) && o.hz > 40 && o.hz < 1000 && isNum(o.score)) {
      candidates.push({ pc: Math.trunc(o.pc), hz: o.hz, score: o.score });
    }
  }
  if (candidates.length < 2) return null;   // nothing to choose between
  const startS = a.preview_start_s;
  const durS = a.preview_dur_s;
  if (!isNum(startS) || !isNum(durS) || startS < 0 || durS < 2) return null;
  return { candidates: candidates.slice(0, 3), startS, durS };
}
