-- Webhook Inspector schema

CREATE TABLE IF NOT EXISTS inspections (
  id           SERIAL PRIMARY KEY,
  token        VARCHAR(64) UNIQUE NOT NULL,
  name         VARCHAR(255) NOT NULL DEFAULT 'Untitled Endpoint',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS requests (
  id             SERIAL PRIMARY KEY,
  inspection_id  INTEGER NOT NULL REFERENCES inspections(id) ON DELETE CASCADE,
  method         VARCHAR(10) NOT NULL,
  path           TEXT NOT NULL,
  query          JSONB DEFAULT '{}',
  headers        JSONB DEFAULT '{}',
  body_raw       TEXT,
  body_json      JSONB,
  content_type   VARCHAR(255),
  content_length INTEGER,
  ip             VARCHAR(64),
  received_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  process_ms     INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_requests_inspection_id ON requests(inspection_id);
CREATE INDEX IF NOT EXISTS idx_requests_received_at ON requests(received_at DESC);

CREATE TABLE IF NOT EXISTS replays (
  id             SERIAL PRIMARY KEY,
  request_id     INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  target_url     TEXT NOT NULL,
  status_code    INTEGER,
  response_body  TEXT,
  error          TEXT,
  replayed_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  duration_ms    INTEGER
);

CREATE INDEX IF NOT EXISTS idx_replays_request_id ON replays(request_id);
