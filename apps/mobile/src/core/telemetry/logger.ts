import { redact } from './redact';

type Level = 'debug' | 'info' | 'warn' | 'error';

const ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

/** Release builds log warnings and errors only; development builds log everything. */
const MIN_LEVEL: Level = __DEV__ ? 'debug' : 'warn';

export interface Logger {
  debug(message: string, data?: unknown): void;
  info(message: string, data?: unknown): void;
  warn(message: string, data?: unknown): void;
  error(message: string, data?: unknown): void;
}

/**
 * Structured logger. Every message and payload passes through `redact` before it is emitted, so a
 * stray coordinate, phone number, OTP or token cannot reach the console or any future crash sink.
 * Use short, stable messages; put variable detail in `data` (and avoid sensitive data entirely).
 */
export function createLogger(scope: string): Logger {
  const emit = (level: Level, message: string, data?: unknown) => {
    if (ORDER[level] < ORDER[MIN_LEVEL]) return;
    const line = `[${scope}] ${redact(message) as string}`;
    const payload = data === undefined ? [] : [redact(data)];
    console[level === 'debug' ? 'log' : level](line, ...payload);
  };
  return {
    debug: (m, d) => emit('debug', m, d),
    info: (m, d) => emit('info', m, d),
    warn: (m, d) => emit('warn', m, d),
    error: (m, d) => emit('error', m, d),
  };
}
