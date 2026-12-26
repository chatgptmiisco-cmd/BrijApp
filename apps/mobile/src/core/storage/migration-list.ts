import type { Migration } from './migrations';

/**
 * Ordered, append-only list of local SQLite migrations.
 *
 * Rules: never edit or reorder a shipped migration (the engine rejects it via checksum); add a new
 * one instead. Each later phase adds the tables it owns (Yatra sessions/segments/points in Phase
 * 05/06, outbox in Phase 04, story packs in Phase 07, and so on) following the canonical V2
 * entities in docs/PRODUCT_SPEC.md. Do not create alias tables.
 *
 * Timestamps are ISO-8601 UTC text. Foreign keys are enforced per connection (see database.ts).
 */
export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'foundation_owners_and_preferences',
    sql: `
CREATE TABLE local_owners (
  id             TEXT PRIMARY KEY NOT NULL,
  kind           TEXT NOT NULL CHECK (kind IN ('guest', 'account')),
  created_at     TEXT NOT NULL,
  last_active_at TEXT
);

CREATE TABLE local_preferences (
  owner_id   TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  key        TEXT NOT NULL CHECK (length(key) > 0),
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_id, key)
);
`,
  },
  {
    version: 2,
    name: 'device_preferences',
    // Device-level (not owner-level) settings that must exist before any account or guest owner:
    // theme, interface language, onboarding completion, text size, haptics. Values are validated on
    // read (src/core/preferences); unknown keys are ignored, never trusted.
    sql: `
CREATE TABLE device_preferences (
  key        TEXT PRIMARY KEY NOT NULL CHECK (length(key) > 0),
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`,
  },
  {
    version: 3,
    name: 'consent_ledger_and_merge_journal',
    sql: `
CREATE TABLE local_consent_events (
  id             TEXT PRIMARY KEY NOT NULL,
  owner_id       TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  purpose        TEXT NOT NULL CHECK (purpose IN ('analytics', 'marketing', 'cloud_backup', 'hometown_sharing')),
  action         TEXT NOT NULL CHECK (action IN ('grant', 'withdraw')),
  notice_version TEXT NOT NULL CHECK (length(notice_version) > 0),
  source         TEXT NOT NULL CHECK (length(source) > 0),
  occurred_at    TEXT NOT NULL,
  sync_state     TEXT NOT NULL DEFAULT 'LOCAL_ONLY'
                 CHECK (sync_state IN ('LOCAL_ONLY', 'PENDING', 'SYNCING', 'SYNCED', 'RETRYABLE_ERROR', 'ACTION_REQUIRED'))
);
CREATE INDEX idx_local_consent_owner_time ON local_consent_events (owner_id, occurred_at);

-- Append-only ledger: the content of an event can never be edited; only its sync_state may change.
CREATE TRIGGER local_consent_events_immutable
BEFORE UPDATE OF id, owner_id, purpose, action, notice_version, source, occurred_at ON local_consent_events
BEGIN
  SELECT RAISE(ABORT, 'consent events are append-only');
END;

-- Guest-to-account merges (AUTH-06): one row per (from, to) pair makes a repeated or interrupted
-- merge resumable and idempotent instead of duplicating records.
CREATE TABLE local_merge_journal (
  id            TEXT PRIMARY KEY NOT NULL,
  from_owner_id TEXT NOT NULL,
  to_owner_id   TEXT NOT NULL,
  state         TEXT NOT NULL CHECK (state IN ('STARTED', 'COMPLETED', 'FAILED')),
  started_at    TEXT NOT NULL,
  completed_at  TEXT,
  CHECK (from_owner_id <> to_owner_id),
  UNIQUE (from_owner_id, to_owner_id)
);
`,
  },
  {
    version: 4,
    name: 'sankalp_definitions_and_event_ledger',
    sql: `
CREATE TABLE sankalp_definitions (
  id            TEXT PRIMARY KEY NOT NULL,
  owner_id      TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  title         TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  kind          TEXT NOT NULL CHECK (kind IN ('binary', 'count', 'duration')),
  unit          TEXT NOT NULL CHECK (length(unit) > 0),
  target        INTEGER NOT NULL CHECK (target > 0 AND target <= 1000000000),
  cadence       TEXT NOT NULL CHECK (cadence IN ('daily', 'weekly', 'monthly', 'once')),
  timezone      TEXT NOT NULL CHECK (length(timezone) > 0),
  start_date    TEXT NOT NULL,
  end_date      TEXT,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
  is_jap        INTEGER NOT NULL DEFAULT 0 CHECK (is_jap IN (0, 1)),
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  version       INTEGER NOT NULL DEFAULT 1,
  sync_state    TEXT NOT NULL DEFAULT 'LOCAL_ONLY'
                CHECK (sync_state IN ('LOCAL_ONLY', 'PENDING', 'SYNCING', 'SYNCED', 'RETRYABLE_ERROR', 'ACTION_REQUIRED'))
);
CREATE INDEX idx_sankalp_defs_owner ON sankalp_definitions (owner_id, status);

-- Source of truth for ALL progress. Append-only in content: a correction is a new negative event
-- referencing the original (correction_of), never an edit. Progress is always summed from here.
CREATE TABLE sankalp_events (
  id            TEXT PRIMARY KEY NOT NULL,
  goal_id       TEXT NOT NULL REFERENCES sankalp_definitions (id) ON DELETE CASCADE,
  owner_id      TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  delta         INTEGER NOT NULL CHECK (delta <> 0),
  local_date    TEXT NOT NULL,
  timezone      TEXT NOT NULL,
  occurred_at   TEXT NOT NULL,
  provenance    TEXT NOT NULL CHECK (provenance IN ('jap', 'manual', 'correction', 'import', 'auto')),
  correction_of TEXT REFERENCES sankalp_events (id),
  source_type   TEXT,
  source_id     TEXT,
  sync_state    TEXT NOT NULL DEFAULT 'LOCAL_ONLY'
                CHECK (sync_state IN ('LOCAL_ONLY', 'PENDING', 'SYNCING', 'SYNCED', 'RETRYABLE_ERROR', 'ACTION_REQUIRED')),
  UNIQUE (goal_id, source_type, source_id)
);
CREATE INDEX idx_sankalp_events_goal_date ON sankalp_events (goal_id, local_date);

CREATE TRIGGER sankalp_events_immutable
BEFORE UPDATE OF id, goal_id, owner_id, delta, local_date, timezone, occurred_at, provenance, correction_of, source_type, source_id
ON sankalp_events
BEGIN
  SELECT RAISE(ABORT, 'sankalp events are append-only');
END;
`,
  },
  {
    version: 5,
    name: 'yatra_sessions_segments_points',
    sql: `
CREATE TABLE local_sessions (
  id              TEXT PRIMARY KEY NOT NULL,
  owner_id        TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  name            TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  source          TEXT NOT NULL CHECK (source IN ('gps', 'manual')),
  state           TEXT NOT NULL CHECK (state IN ('PREPARING', 'RECORDING', 'PAUSED', 'INTERRUPTED', 'FINISHING', 'SAVED_LOCAL')),
  route_ref       TEXT,
  started_at      TEXT NOT NULL,
  ended_at        TEXT,
  last_update_at  TEXT,
  distance_m      REAL NOT NULL DEFAULT 0 CHECK (distance_m >= 0),
  active_ms       INTEGER NOT NULL DEFAULT 0 CHECK (active_ms >= 0),
  manual_distance_m REAL CHECK (manual_distance_m IS NULL OR manual_distance_m >= 0),
  segment_no      INTEGER NOT NULL DEFAULT 1 CHECK (segment_no >= 1),
  accepted_count  INTEGER NOT NULL DEFAULT 0 CHECK (accepted_count >= 0),
  degraded_count  INTEGER NOT NULL DEFAULT 0 CHECK (degraded_count >= 0),
  rejected_count  INTEGER NOT NULL DEFAULT 0 CHECK (rejected_count >= 0),
  uncertain       INTEGER NOT NULL DEFAULT 0 CHECK (uncertain IN (0, 1)),
  completion      TEXT CHECK (completion IS NULL OR completion IN ('completed', 'partial', 'abandoned')),
  config_version  INTEGER NOT NULL DEFAULT 1,
  tracking_json   TEXT,
  note            TEXT,
  timezone        TEXT NOT NULL,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  sync_state      TEXT NOT NULL DEFAULT 'LOCAL_ONLY'
                  CHECK (sync_state IN ('LOCAL_ONLY', 'PENDING', 'SYNCING', 'SYNCED', 'RETRYABLE_ERROR', 'ACTION_REQUIRED')),
  -- GPS and manual records are mutually consistent: a manual journey never carries GPS aggregates
  -- and is saved immediately; a GPS journey never carries a manual distance.
  CHECK ((source = 'gps' AND manual_distance_m IS NULL)
      OR (source = 'manual' AND manual_distance_m IS NOT NULL AND state = 'SAVED_LOCAL'
          AND accepted_count = 0 AND distance_m = 0))
);
CREATE INDEX idx_local_sessions_owner_started ON local_sessions (owner_id, started_at DESC);

-- YAT-01: at most ONE open journey per owner on this installation, enforced by the database.
CREATE UNIQUE INDEX local_sessions_one_open_per_owner
  ON local_sessions (owner_id)
  WHERE state IN ('PREPARING', 'RECORDING', 'PAUSED', 'INTERRUPTED', 'FINISHING');

CREATE TABLE local_segments (
  session_id   TEXT NOT NULL REFERENCES local_sessions (id) ON DELETE CASCADE,
  segment_no   INTEGER NOT NULL CHECK (segment_no >= 1),
  break_reason TEXT NOT NULL CHECK (break_reason IN ('START', 'PAUSE', 'INTERRUPTION', 'GAP', 'JUMP')),
  started_at   TEXT NOT NULL,
  PRIMARY KEY (session_id, segment_no)
);

-- Only ACCEPTED fixes are stored. Rejected fixes are dropped and never retained.
CREATE TABLE local_points (
  id             TEXT PRIMARY KEY NOT NULL,
  session_id     TEXT NOT NULL REFERENCES local_sessions (id) ON DELETE CASCADE,
  segment_no     INTEGER NOT NULL,
  seq            INTEGER NOT NULL CHECK (seq >= 1),
  latitude       REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude      REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  captured_at_ms INTEGER NOT NULL CHECK (captured_at_ms > 0),
  accuracy_m     REAL NOT NULL CHECK (accuracy_m >= 0),
  quality        TEXT NOT NULL CHECK (quality IN ('good', 'degraded')),
  UNIQUE (session_id, seq),
  FOREIGN KEY (session_id, segment_no) REFERENCES local_segments (session_id, segment_no)
);
`,
  },
  {
    version: 6,
    name: 'sync_outbox',
    // Durable queue of changes waiting to be copied to the cloud (only after the user opts in to
    // backup). A row is idempotent by (owner_id, dedup_key); the payload is fixed at enqueue time so
    // a retry resends byte-identical content (same batch ids and checksums). group_key keeps
    // dependent rows in order (a journey before its point batches).
    sql: `
CREATE TABLE sync_outbox (
  id              TEXT PRIMARY KEY NOT NULL,
  owner_id        TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  kind            TEXT NOT NULL CHECK (kind IN ('consent_event', 'sankalp_definition', 'sankalp_event', 'yatra_session', 'yatra_batch')),
  entity_id       TEXT NOT NULL,
  group_key       TEXT NOT NULL,
  dedup_key       TEXT NOT NULL,
  payload_json    TEXT NOT NULL CHECK (length(payload_json) <= 262144),
  status          TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'ACTION_REQUIRED')),
  attempts        INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at TEXT NOT NULL,
  last_error_code TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  UNIQUE (owner_id, dedup_key)
);
CREATE INDEX idx_sync_outbox_due ON sync_outbox (owner_id, status, next_attempt_at);
`,
  },
  {
    version: 7,
    name: 'sankalp_yatra_credit_link',
    // A count goal can opt in to be credited automatically when a COMPLETED GPS journey is saved
    // (SAN-06 / YAT-10). NULL = not linked. Existing goals and their events are untouched.
    sql: `
ALTER TABLE sankalp_definitions
  ADD COLUMN credit_source TEXT CHECK (credit_source IS NULL OR credit_source = 'yatra');
`,
  },
  {
    version: 8,
    name: 'sankalp_reminder_time',
    // Opt-in daily reminder per goal, local "HH:MM" (24 h). NULL = no reminder. Existing goals keep NULL.
    sql: `
ALTER TABLE sankalp_definitions
  ADD COLUMN reminder_time TEXT CHECK (reminder_time IS NULL OR reminder_time GLOB '[0-2][0-9]:[0-5][0-9]');
`,
  },
  {
    version: 9,
    name: 'journey_photos',
    // Records of photos attached to a saved journey (YAT-05). The image files live in the app's
    // document directory under journey-photos/<owner>/; file_name can never contain a path.
    sql: `
CREATE TABLE local_media (
  id          TEXT PRIMARY KEY NOT NULL,
  owner_id    TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  session_id  TEXT NOT NULL REFERENCES local_sessions (id) ON DELETE CASCADE,
  file_name   TEXT NOT NULL CHECK (length(file_name) BETWEEN 1 AND 100
                                   AND file_name NOT LIKE '%/%' AND file_name NOT LIKE '%\\%'
                                   AND file_name NOT LIKE '%..%'),
  width       INTEGER NOT NULL CHECK (width > 0),
  height      INTEGER NOT NULL CHECK (height > 0),
  bytes       INTEGER CHECK (bytes IS NULL OR bytes >= 0),
  created_at  TEXT NOT NULL,
  sync_state  TEXT NOT NULL DEFAULT 'LOCAL_ONLY'
              CHECK (sync_state IN ('LOCAL_ONLY', 'PENDING', 'SYNCING', 'SYNCED', 'RETRYABLE_ERROR', 'ACTION_REQUIRED'))
);
CREATE INDEX idx_local_media_session ON local_media (session_id, created_at);
`,
  },
  {
    version: 10,
    name: 'listening_history_and_qr_scans',
    // Listening history (Shravan) and QR scans waiting for verification (Passport). Local only.
    // played_ms is the time actually played; a scan is never treated as a visit until verified.
    sql: `
CREATE TABLE local_listens (
  id          TEXT PRIMARY KEY NOT NULL,
  owner_id    TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  item_id     TEXT NOT NULL CHECK (length(item_id) BETWEEN 1 AND 100),
  started_at  TEXT NOT NULL,
  played_ms   INTEGER NOT NULL CHECK (played_ms >= 0),
  completed   INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
  is_fixture  INTEGER NOT NULL DEFAULT 0 CHECK (is_fixture IN (0, 1))
);
CREATE INDEX idx_local_listens_owner ON local_listens (owner_id, started_at);
CREATE TABLE local_qr_scans (
  id          TEXT PRIMARY KEY NOT NULL,
  owner_id    TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  place_code  TEXT NOT NULL CHECK (length(place_code) BETWEEN 1 AND 64),
  token       TEXT NOT NULL CHECK (length(token) BETWEEN 1 AND 512),
  scanned_at  TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'QR_PENDING' CHECK (status IN ('QR_PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED')),
  UNIQUE (owner_id, token)
);
CREATE INDEX idx_local_qr_scans_owner ON local_qr_scans (owner_id, scanned_at);
`,
  },
  {
    version: 11,
    name: 'passport_manual_visits',
    // Self-recorded visits (PAS-05). Evidence is always MANUAL: never shown as verified presence.
    sql: `
CREATE TABLE local_visits (
  id          TEXT PRIMARY KEY NOT NULL,
  owner_id    TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  place_name  TEXT NOT NULL CHECK (length(trim(place_name)) BETWEEN 1 AND 120),
  visited_on  TEXT NOT NULL CHECK (visited_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  note        TEXT CHECK (note IS NULL OR length(note) <= 500),
  evidence    TEXT NOT NULL DEFAULT 'MANUAL' CHECK (evidence = 'MANUAL'),
  created_at  TEXT NOT NULL
);
CREATE INDEX idx_local_visits_owner ON local_visits (owner_id, visited_on);
`,
  },
  {
    version: 12,
    name: 'local_content',
    // Content added by the owner or seeded as clearly-marked SAMPLE data (stories, places, communities,
    // events, NGOs, campaigns). Device-level, not personal data. `data` is a JSON object validated by
    // src/core/content before it is written. sample = 1 means developer placeholder content.
    sql: `
CREATE TABLE local_content (
  id         TEXT PRIMARY KEY NOT NULL CHECK (length(id) BETWEEN 1 AND 80),
  kind       TEXT NOT NULL CHECK (kind IN ('story', 'place', 'community', 'event', 'ngo', 'campaign')),
  data       TEXT NOT NULL CHECK (json_valid(data)),
  sample     INTEGER NOT NULL DEFAULT 0 CHECK (sample IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_local_content_kind ON local_content (kind, created_at);
`,
  },
  {
    version: 13,
    name: 'visit_place_links_and_local_choices',
    // A visit may point at a place from the content store (place_id). local_choices holds what the person
    // chose in the Parivar and Seva PREVIEWS (joined a community, RSVP to an event, interested in
    // volunteering). It is saved on this phone only and is not a real membership or booking.
    sql: `
ALTER TABLE local_visits ADD COLUMN place_id TEXT CHECK (place_id IS NULL OR length(place_id) BETWEEN 1 AND 80);
CREATE TABLE local_choices (
  owner_id   TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('community_join', 'event_rsvp', 'seva_interest')),
  ref_id     TEXT NOT NULL CHECK (length(ref_id) BETWEEN 1 AND 80),
  created_at TEXT NOT NULL,
  PRIMARY KEY (owner_id, kind, ref_id)
);
`,
  },
  {
    version: 14,
    name: 'presence_daily_distance',
    // Always-on location (opt-in): ONLY the distance covered per local day. No route and no points are
    // kept; the single "last known position" used to measure the next step lives in local_preferences
    // and is overwritten each time. Removed with the owner (cascade) and with Delete my data.
    sql: `
CREATE TABLE presence_daily (
  owner_id   TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  local_date TEXT NOT NULL CHECK (local_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  distance_m REAL NOT NULL DEFAULT 0 CHECK (distance_m >= 0),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_id, local_date)
);
`,
  },
  {
    version: 15,
    name: 'bhajan_drafts',
    // Mera Bhajan: the person's own recordings and their chosen settings, saved on this phone only.
    // file_name is a name inside the app's private bhajans folder (never a path). Removed with the
    // owner (cascade) and with Delete my data.
    sql: `
CREATE TABLE local_bhajans (
  id          TEXT PRIMARY KEY NOT NULL,
  owner_id    TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  title       TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  file_name   TEXT NOT NULL CHECK (length(file_name) BETWEEN 1 AND 80 AND file_name NOT LIKE '%/%'),
  duration_ms INTEGER NOT NULL CHECK (duration_ms >= 0),
  source      TEXT NOT NULL CHECK (source IN ('recorded', 'uploaded')),
  settings    TEXT NOT NULL DEFAULT '{}',
  lyrics      TEXT,
  favourite   INTEGER NOT NULL DEFAULT 0 CHECK (favourite IN (0, 1)),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX idx_local_bhajans_owner ON local_bhajans (owner_id, created_at DESC);
`,
  },
  {
    version: 16,
    name: 'bhajan_generation_jobs',
    // Mera Bhajan generation. (1) The consent ledger accepts the new purpose 'bhajan_ai' (SQLite cannot widen a
    // CHECK in place, so the table is rebuilt with its rows, index and append-only trigger). (2) One row per
    // generation request, written BEFORE anything is sent so a restart can resume with the same idempotency key.
    // server_job_id is the id from the server once the request was accepted; output_file is a copy of the finished
    // song inside the private bhajans folder. Removed with the owner and with Delete my data.
    sql: `
CREATE TABLE local_consent_events_v16 (
  id             TEXT PRIMARY KEY NOT NULL,
  owner_id       TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  purpose        TEXT NOT NULL CHECK (purpose IN ('analytics', 'marketing', 'cloud_backup', 'hometown_sharing', 'bhajan_ai')),
  action         TEXT NOT NULL CHECK (action IN ('grant', 'withdraw')),
  notice_version TEXT NOT NULL CHECK (length(notice_version) > 0),
  source         TEXT NOT NULL CHECK (length(source) > 0),
  occurred_at    TEXT NOT NULL,
  sync_state     TEXT NOT NULL DEFAULT 'LOCAL_ONLY'
                 CHECK (sync_state IN ('LOCAL_ONLY', 'PENDING', 'SYNCING', 'SYNCED', 'RETRYABLE_ERROR', 'ACTION_REQUIRED'))
);
INSERT INTO local_consent_events_v16 (id, owner_id, purpose, action, notice_version, source, occurred_at, sync_state)
  SELECT id, owner_id, purpose, action, notice_version, source, occurred_at, sync_state FROM local_consent_events;
DROP TABLE local_consent_events;
ALTER TABLE local_consent_events_v16 RENAME TO local_consent_events;
CREATE INDEX idx_local_consent_owner_time ON local_consent_events (owner_id, occurred_at);
CREATE TRIGGER local_consent_events_immutable
BEFORE UPDATE OF id, owner_id, purpose, action, notice_version, source, occurred_at ON local_consent_events
BEGIN
  SELECT RAISE(ABORT, 'consent events are append-only');
END;

CREATE TABLE local_bhajan_jobs (
  id               TEXT PRIMARY KEY NOT NULL,
  owner_id         TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  bhajan_id        TEXT NOT NULL REFERENCES local_bhajans (id) ON DELETE CASCADE,
  mode             TEXT NOT NULL CHECK (mode IN ('own_voice', 'ai_voice')),
  idempotency_key  TEXT NOT NULL CHECK (length(idempotency_key) BETWEEN 8 AND 80),
  phase            TEXT NOT NULL CHECK (phase IN ('UPLOADING', 'SUBMITTING', 'TRACKING', 'DONE')),
  status           TEXT NOT NULL DEFAULT 'QUEUED',
  server_job_id    TEXT,
  error_code       TEXT,
  output_path      TEXT,
  output_file      TEXT CHECK (output_file IS NULL OR output_file NOT LIKE '%/%'),
  output_ms        INTEGER,
  is_ai            INTEGER NOT NULL DEFAULT 0 CHECK (is_ai IN (0, 1)),
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);
CREATE INDEX idx_local_bhajan_jobs_bhajan ON local_bhajan_jobs (owner_id, bhajan_id, created_at DESC);
`,
  },
  {
    version: 17,
    name: 'bhajan_on_device_generation',
    // Mode A now runs on the phone. These columns tell on-device jobs from cloud ones and keep what the engine reported.
    sql: `
ALTER TABLE local_bhajan_jobs ADD COLUMN engine TEXT NOT NULL DEFAULT 'cloud' CHECK (engine IN ('cloud', 'device'));
ALTER TABLE local_bhajan_jobs ADD COLUMN engine_version TEXT;
ALTER TABLE local_bhajan_jobs ADD COLUMN report_json TEXT;
ALTER TABLE local_bhajan_jobs ADD COLUMN stage INTEGER;
`,
  },
  {
    version: 18,
    name: 'bhajan_on_device_attempts',
    // How many times the engine was started for this job. An app that is killed mid-song (for instance by low memory) resumes the job,
    // so a counter is what stops a song that keeps killing the app from being retried forever.
    sql: `
ALTER TABLE local_bhajan_jobs ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;
`,
  },
  {
    version: 19,
    name: 'seva_donation_notes',
    // The person's own notes of what they gave to an organisation (My Seva > My donations). Nothing is paid or verified in the app;
    // the amount is kept in paise (integer) so totals never drift, and the organisation name is copied so the note still reads if the listing changes.
    sql: `
CREATE TABLE local_donations (
  id           TEXT PRIMARY KEY NOT NULL,
  owner_id     TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  org_id       TEXT NOT NULL CHECK (length(org_id) BETWEEN 1 AND 100),
  org_name     TEXT NOT NULL CHECK (length(org_name) BETWEEN 1 AND 200),
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0 AND amount_paise <= 100000000),
  donated_on   TEXT NOT NULL CHECK (donated_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  note         TEXT CHECK (note IS NULL OR length(note) <= 300),
  created_at   TEXT NOT NULL
);
CREATE INDEX idx_local_donations_owner ON local_donations (owner_id, donated_on DESC);
`,
  },
  {
    version: 20,
    name: 'notifications_inbox',
    // A log of notifications delivered or tapped on this phone (push today; in-app events may write
    // here later), so the Notifications page has something real to show instead of inventing entries.
    // id is the OS notification identifier, so a push that is both delivered and tapped is one row.
    sql: `
CREATE TABLE local_notifications (
  id          TEXT PRIMARY KEY NOT NULL,
  owner_id    TEXT NOT NULL REFERENCES local_owners (id) ON DELETE CASCADE,
  title       TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  body        TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 2000),
  route       TEXT CHECK (route IS NULL OR length(route) <= 200),
  received_at TEXT NOT NULL,
  read        INTEGER NOT NULL DEFAULT 0 CHECK (read IN (0, 1))
);
CREATE INDEX idx_local_notifications_owner ON local_notifications (owner_id, received_at DESC);
`,
  },
];
