-- schema.sql — VibeGit PostgreSQL schema for MathPuzzles
-- Idempotent: safe to re-run on every deploy

CREATE TABLE IF NOT EXISTS rooms (
  id          TEXT PRIMARY KEY,
  room_name   TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'idle',
  start_time  TIMESTAMPTZ,
  end_time    TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rooms_room_name_idx ON rooms (room_name);

CREATE TABLE IF NOT EXISTS results (
  id          TEXT PRIMARY KEY,
  room_name   TEXT NOT NULL,
  name        TEXT NOT NULL,
  ready       BOOLEAN NOT NULL DEFAULT false,
  result      INTEGER NOT NULL DEFAULT 0,
  last_seen   TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS results_room_name_idx ON results (room_name);
