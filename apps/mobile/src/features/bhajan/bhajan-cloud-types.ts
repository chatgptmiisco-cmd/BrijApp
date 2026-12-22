/** Types and the error class of the Mera Bhajan backend contract. No imports of React, native modules or the Supabase
 * client, so the generation engine and its tests run in plain Node. */
import type { GenMode, ServerStatus } from './bhajan-jobs.ts';

export class CloudError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
    this.name = 'CloudError';
  }
}

export interface ServerJob {
  readonly id: string;
  readonly status: ServerStatus;
  readonly errorCategory: string | null;
}
export interface ServerOutput {
  readonly storagePath: string;
  readonly durationMs: number;
  readonly isAi: boolean;
}
export interface GenerateRequest {
  readonly bhajanId: string;
  readonly mode: GenMode;
  readonly title: string;
  readonly idempotencyKey: string;
  readonly recording: { path: string; format: string; bytes: number; durationMs: number };
  readonly params: Record<string, unknown>;
  readonly lyrics?: { body: string; language?: string };
}
export interface ConsentRecord {
  readonly id: string;
  readonly purpose: 'bhajan_ai';
  readonly action: 'grant' | 'withdraw';
  readonly noticeVersion: string;
  readonly source: string;
  readonly occurredAt: string;
}

export interface BhajanCloud {
  /** The signed-in account id, or null (guest / signed out). */
  userId(): Promise<string | null>;
  /** True/false from the server's allowlist; undefined when it could not be asked. */
  isAllowed(): Promise<boolean | undefined>;
  recordConsent(userId: string, c: ConsentRecord): Promise<void>;
  upload(path: string, bytes: ArrayBuffer, contentType: string, onProgress: (fraction: number) => void): Promise<void>;
  generate(req: GenerateRequest): Promise<{ jobId: string; dispatched: boolean }>;
  fetchJob(jobId: string): Promise<ServerJob | null>;
  fetchOutput(jobId: string): Promise<ServerOutput | null>;
  signedUrl(path: string, seconds: number): Promise<string>;
  cancel(jobId: string): Promise<string | null>;
  /** Live updates for one job; returns the unsubscribe function. */
  subscribe(jobId: string, onJob: (j: ServerJob) => void): () => void;
}

export type HttpPut = (
  url: string,
  headers: Record<string, string>,
  body: ArrayBuffer,
  onProgress: (fraction: number) => void,
) => Promise<number>;

