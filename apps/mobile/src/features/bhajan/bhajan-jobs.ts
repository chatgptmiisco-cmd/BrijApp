/**
 * Mera Bhajan generation: the job model the phone keeps, and the pure rules around it (no storage, no network).
 *
 * A job passes through phases on the PHONE (UPLOADING -> SUBMITTING -> TRACKING -> DONE) while the SERVER has its own
 * status (QUEUED ... COMPLETED). Both are stored, so after a restart the app knows exactly what to resume.
 */
import type { Mode as UiMode } from './bhajan-catalogue';

export type GenMode = 'own_voice' | 'ai_voice';
export const toGenMode = (m: UiMode): GenMode => (m === 'own' ? 'own_voice' : 'ai_voice');

export type Phase = 'UPLOADING' | 'SUBMITTING' | 'TRACKING' | 'DONE';

export type ServerStatus =
  | 'QUEUED' | 'PROCESSING_VOCALS' | 'GENERATING_ACCOMPANIMENT' | 'GENERATING_AI_VOCALS'
  | 'MIXING' | 'MASTERING' | 'VALIDATING' | 'COMPLETED' | 'FAILED' | 'CANCEL_REQUESTED' | 'CANCELLED';

const SERVER_STATUSES: readonly string[] = [
  'QUEUED', 'PROCESSING_VOCALS', 'GENERATING_ACCOMPANIMENT', 'GENERATING_AI_VOCALS',
  'MIXING', 'MASTERING', 'VALIDATING', 'COMPLETED', 'FAILED', 'CANCEL_REQUESTED', 'CANCELLED',
];
/** Anything the server sends that this build does not know is treated as still working (never as success). */
export const parseServerStatus = (v: unknown): ServerStatus =>
  typeof v === 'string' && SERVER_STATUSES.includes(v) ? (v as ServerStatus) : 'QUEUED';

export interface LocalJob {
  readonly id: string;
  readonly ownerId: string;
  readonly bhajanId: string;
  readonly mode: GenMode;
  readonly idempotencyKey: string;
  readonly phase: Phase;
  readonly status: ServerStatus;
  readonly serverJobId: string | null;
  readonly errorCode: string | null;
  readonly outputPath: string | null;
  readonly outputFile: string | null;
  readonly outputMs: number | null;
  readonly isAi: boolean;
  /** 'device' = made on this phone (Mode A, no network); 'cloud' = the studio server. */
  readonly engine: 'cloud' | 'device';
  readonly engineVersion: string | null;
  /** What the on-device engine analysed and played, as JSON (for the report, never shown raw). */
  readonly reportJson: string | null;
  /** The real processing stage of an on-device job (0..7), null otherwise. */
  readonly stage: number | null;
  /** How many times the on-device engine was started for this job (guards against a song that keeps killing the app). */
  readonly attempts: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** What the screen shows. One value, so every screen explains a job the same way. */
export type JobView = 'uploading' | 'submitting' | 'waiting' | 'working' | 'cancelling' | 'done' | 'failed' | 'cancelled';

export function viewOf(job: LocalJob): JobView {
  if (job.phase === 'UPLOADING') return job.errorCode ? 'failed' : 'uploading';
  if (job.phase === 'SUBMITTING') return job.errorCode ? 'failed' : 'submitting';
  switch (job.status) {
    case 'COMPLETED': return job.phase === 'DONE' || job.outputFile || job.outputPath ? 'done' : 'working';
    case 'FAILED': return 'failed';
    case 'CANCELLED': return 'cancelled';
    case 'CANCEL_REQUESTED': return 'cancelling';
    case 'QUEUED': return 'waiting';
    default: return 'working';
  }
}

/** Nothing more will happen to this job: it is not resumed or polled. */
export const isFinished = (job: LocalJob): boolean => job.phase === 'DONE';

export type ErrorKind =
  | 'not_enabled' | 'mode_off' | 'consent' | 'limit' | 'network' | 'sign_in' | 'bad_audio' | 'unsupported_format'
  | 'upload_failed' | 'too_long' | 'cancelled' | 'low_storage' | 'low_memory' | 'needs_update' | 'interrupted' | 'save_failed' | 'other';

/** Error codes from the Edge Function / worker, folded into messages the person can act on. */
export function errorKind(code: string | null | undefined): ErrorKind {
  switch (code) {
    case 'not_enabled': return 'not_enabled';
    case 'mode_disabled': return 'mode_off';
    case 'consent_or_ownership': case 'consent': return 'consent';
    case 'daily_limit': return 'limit';
    case 'too_long': return 'too_long';
    case 'budget_exhausted': return 'mode_off';   // the studio's monthly free allowance for AI voice is used up
    case 'network': return 'network';
    case 'not_signed_in': return 'sign_in';
    case 'engine_missing': return 'needs_update';
    case 'low_storage': return 'low_storage';
    case 'low_memory': return 'low_memory';
    case 'interrupted': return 'interrupted';
    case 'save_failed': case 'output_missing': return 'save_failed';
    case 'bad_audio': case 'bad_recording': case 'output_invalid': case 'no_audio_track': case 'too_short': return 'bad_audio';
    case 'unsupported_format': return 'unsupported_format';
    case 'upload_failed': case 'upload_missing': return 'upload_failed';
    case 'cancelled': return 'cancelled';
    default: return 'other';
  }
}

/** Retrying the SAME request can help (a flaky network, an upload that did not finish, a worker hiccup). */
export function isRetryable(code: string | null | undefined): boolean {
  const k = errorKind(code);
  return k === 'network' || k === 'upload_failed' || k === 'other' || k === 'sign_in' || k === 'low_storage' || k === 'low_memory' || k === 'interrupted' || k === 'save_failed';
}

export const UPLOAD_FORMATS = ['m4a', 'aac', 'mp3', 'wav'] as const;
export type UploadFormat = (typeof UPLOAD_FORMATS)[number];
export function uploadFormatOf(fileName: string): UploadFormat | null {
  const ext = /\.([a-z0-9]+)$/i.exec(fileName)?.[1]?.toLowerCase();
  return (UPLOAD_FORMATS as readonly string[]).includes(ext ?? '') ? (ext as UploadFormat) : null;
}
export const CONTENT_TYPE: Record<UploadFormat, string> = {
  m4a: 'audio/mp4', aac: 'audio/aac', mp3: 'audio/mpeg', wav: 'audio/wav',
};

/** Where the source file lives in the private bucket: <user>/<bhajan>/source.<ext> (the server checks this prefix). */
export const sourcePath = (userId: string, bhajanId: string, fmt: UploadFormat): string => `${userId}/${bhajanId}/source.${fmt}`;

export const MODE_FLAG: Readonly<Record<GenMode, string>> = { own_voice: 'bhajan.mode_a', ai_voice: 'bhajan.mode_b' };

export type Availability = 'available' | 'needs_sign_in' | 'not_enabled' | 'off' | 'unknown';

/**
 * Whether a mode can be offered. FAILS CLOSED, and each mode is independent: the build must allow previews, the
 * server flag for that mode must be explicitly true (a missing or unloaded flag is "off"), the person must be signed in
 * to an account, and the server must have allowed this account. Offline with no cached flags -> 'unknown', never on.
 */
export function modeAvailability(args: {
  mode: GenMode;
  flags: Readonly<Record<string, boolean>> | undefined;
  signedIn: boolean;
  allowed: boolean | undefined;
  buildAllows: boolean;
}): Availability {
  if (!args.buildAllows) return 'off';
  if (!args.flags) return 'unknown';
  if (args.flags[MODE_FLAG[args.mode]] !== true) return 'off';
  if (!args.signedIn) return 'needs_sign_in';
  if (args.allowed === undefined) return 'unknown';
  return args.allowed ? 'available' : 'not_enabled';
}

/** The settings the worker understands, from what the person chose. Lyrics are sent separately (confirmed text). */
export function requestParams(
  mode: GenMode,
  s: { styleId: string; enhancement: string; aiVoice: string; fidelity: string },
  instruments: readonly string[],
): Record<string, unknown> {
  const base: Record<string, unknown> = { style: s.styleId, instruments: [...instruments] };
  if (mode === 'own_voice') return { ...base, enhancement: s.enhancement };
  return { ...base, voice: s.aiVoice, strength: s.fidelity === 'keep' ? 0.8 : s.fidelity === 'improve' ? 0.65 : 0.5 };
}

/** Poll quickly at first, then back off, never faster than the server needs: 3 s, 5 s, 8 s, then 15 s. */
export const pollDelayMs = (attempt: number): number => [3000, 5000, 8000][attempt] ?? 15000;
