/**
 * DEVELOPMENT POC (Bhakti Sangrah). Pure logic for single-repetition clips; no Expo/React imports.
 * Keeps two numbers apart on purpose: `taps` (what the finger did) and `completed` (whole clips that actually
 * reached their end, reported by the player's didJustFinish). `restarted` counts taps that cut a clip short.
 * Automatic jaap counts only `completed`, never elapsed time.
 */
export interface RepetitionState {
  readonly taps: number;
  readonly completed: number;
  readonly restarted: number;
}

export const AUTO_TARGETS = [11, 21, 51, 108, 1008] as const;
/** null = continuous (until the person stops it). */
export type AutoTarget = (typeof AUTO_TARGETS)[number] | null;

export const emptyRepetitions = (): RepetitionState => ({ taps: 0, completed: 0, restarted: 0 });

/** A tap always counts as a tap; if a clip was still sounding it is cut short (restart-on-tap) and NOT completed. */
export function onTap(s: RepetitionState, clipWasPlaying: boolean): RepetitionState {
  return { taps: s.taps + 1, completed: s.completed, restarted: s.restarted + (clipWasPlaying ? 1 : 0) };
}

/** The player reported the clip reached its end. */
export function onClipFinished(s: RepetitionState): RepetitionState {
  return { ...s, completed: s.completed + 1 };
}

export function autoDone(completed: number, target: AutoTarget): boolean {
  return target !== null && completed >= target;
}

/** Whether automatic jaap should start another repetition after one finished. */
export function autoShouldContinue(completed: number, target: AutoTarget): boolean {
  return !autoDone(completed, target);
}
