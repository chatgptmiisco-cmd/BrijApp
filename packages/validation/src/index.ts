/**
 * Shared runtime validation contracts (Zod). Phase 01: client environment validation.
 * Request/response schemas for the API arrive with the API client in Phase 04.
 */
export {
  APP_ENVIRONMENTS,
  isPrivilegedSupabaseKey,
  parseClientEnv,
  type AppEnvironment,
  type ClientEnv,
  type ClientEnvResult,
  type RawClientEnv,
} from './env.ts';
