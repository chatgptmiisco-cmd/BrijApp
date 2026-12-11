import { requireNativeModule } from 'expo-modules-core';

/** Real processing stages reported by the native engine (the engine itself, then the encoder). */
export type EngineStage = 'prepare' | 'analyse' | 'melody' | 'instruments' | 'accompaniment' | 'mix' | 'master' | 'save';
export const STAGE_ORDER: readonly EngineStage[] = ['prepare', 'analyse', 'melody', 'instruments', 'accompaniment', 'mix', 'master', 'save'];

export interface EngineCapabilities {
  platform: 'android' | 'ios';
  engineVersion: string;
  totalMemoryMb: number;
  availableMemoryMb: number;
  cores: number;
  lowRam: boolean;
  /** Instruments the engine can really render. The app must offer no others. */
  instruments: string[];
  /** True when previewTonic is available (otherwise the app offers no tonic choice). */
  tonicPreview?: boolean;
  /** Longest recording it will take, in seconds. */
  maxInputSeconds?: number;
}

export interface GenerateOptions {
  jobId: string;
  inputPath: string;
  outputPath: string;
  styleId: string;
  instruments: string[];
  rhythm: 'free' | 'keherwa' | 'dadra' | 'sankirtan';
  density: 'sparse' | 'medium' | 'full';
  /** 0 natural, 1 balanced (default), 2 studio. */
  enhancement?: 0 | 1 | 2;
  /** The singer's own Sa as a pitch class (C=0 .. B=11); omit to let the engine estimate it. */
  tonicPc?: number;
  lightweight?: boolean;
}

export interface GenerateResult {
  outputPath: string;
  bytes: number;
  durationMs: number;
  reportJson: string;
  lightweight: boolean;
  decodedSampleRate: number;
}

export type EngineErrorCode =
  | 'cancelled' | 'low_storage' | 'low_memory' | 'too_long' | 'too_short' | 'no_audio_track' | 'bad_audio' | 'save_failed' | 'engine_failed' | 'preview_failed' | 'io_failed' | 'unknown';

export interface PreviewOptions {
  inputPath: string;
  /** Candidate Sa frequencies in Hz (from the engine's own report). */
  candidatesHz: number[];
  /** The well-sung excerpt to play, from the engine's report. */
  startS: number;
  durS: number;
  /** Folder for the clips; earlier previews in it are replaced. */
  outputDir: string;
}

export interface ProgressEvent { jobId: string; stage: number; fraction: number }

interface NativeEngine {
  capabilities(): EngineCapabilities;
  generate(o: GenerateOptions): Promise<GenerateResult>;
  previewTonic(o: PreviewOptions): Promise<{ files: string[] }>;
  cancel(jobId: string): void;
  addListener(name: 'onProgress', cb: (e: ProgressEvent) => void): { remove(): void };
}

const native = requireNativeModule<NativeEngine>('ExpoBhajanEngine');

export const BhajanEngine = {
  capabilities: () => native.capabilities(),
  generate: (o: GenerateOptions) => native.generate(o),
  previewTonic: (o: PreviewOptions) => native.previewTonic(o),
  cancel: (jobId: string) => native.cancel(jobId),
  onProgress: (cb: (e: ProgressEvent) => void) => native.addListener('onProgress', cb),
};
