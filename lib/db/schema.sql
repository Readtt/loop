CREATE TABLE IF NOT EXISTS jobs (
  id          TEXT PRIMARY KEY,
  repo_url    TEXT NOT NULL,
  goal        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'queued',
  summary     TEXT,
  diff        TEXT,
  created_at  INTEGER NOT NULL,
  started_at  INTEGER,
  ended_at    INTEGER
);

CREATE TABLE IF NOT EXISTS iterations (
  id            TEXT PRIMARY KEY,
  job_id        TEXT NOT NULL REFERENCES jobs(id),
  idx           INTEGER NOT NULL,
  assistant     TEXT NOT NULL,
  tool_results  TEXT NOT NULL,
  input_tokens  INTEGER,
  output_tokens INTEGER,
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id      TEXT NOT NULL REFERENCES jobs(id),
  level       TEXT NOT NULL,
  message     TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);
