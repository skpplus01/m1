-- 台指期 Tradovate 看盤介面 v17 database schema
-- Exported from a consistent SQLite backup snapshot.

CREATE TABLE "__drizzle_migrations" (
			id SERIAL PRIMARY KEY,
			hash text NOT NULL,
			created_at numeric
		);

CREATE TABLE bars_1d (
  s INTEGER PRIMARY KEY,
  trading_day TEXT NOT NULL,
  ts INTEGER NOT NULL,
  contract TEXT NOT NULL,
  o INTEGER NOT NULL,
  h INTEGER NOT NULL,
  l INTEGER NOT NULL,
  c INTEGER NOT NULL,
  v INTEGER NOT NULL
);

CREATE TABLE bars_1m (
  s INTEGER PRIMARY KEY,
  trading_day TEXT NOT NULL,
  ts INTEGER NOT NULL,
  contract TEXT NOT NULL,
  o INTEGER NOT NULL,
  h INTEGER NOT NULL,
  l INTEGER NOT NULL,
  c INTEGER NOT NULL,
  v INTEGER NOT NULL
);

CREATE TABLE bars_5m (
  s INTEGER PRIMARY KEY,
  trading_day TEXT NOT NULL,
  ts INTEGER NOT NULL,
  contract TEXT NOT NULL,
  o INTEGER NOT NULL,
  h INTEGER NOT NULL,
  l INTEGER NOT NULL,
  c INTEGER NOT NULL,
  v INTEGER NOT NULL
);

CREATE TABLE bars_60m (
  s INTEGER PRIMARY KEY,
  trading_day TEXT NOT NULL,
  ts INTEGER NOT NULL,
  contract TEXT NOT NULL,
  o INTEGER NOT NULL,
  h INTEGER NOT NULL,
  l INTEGER NOT NULL,
  c INTEGER NOT NULL,
  v INTEGER NOT NULL
);

CREATE TABLE catalog (
  date TEXT PRIMARY KEY,
  file_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  contract TEXT,
  ticks INTEGER NOT NULL DEFAULT 0,
  bars_1m INTEGER NOT NULL DEFAULT 0,
  volume INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  updated_at INTEGER NOT NULL DEFAULT 0
);

-- sqlite_sequence is an internal SQLite table (0 rows in v17); not created manually.

CREATE INDEX bars_1d_day ON bars_1d (trading_day);

CREATE INDEX bars_1m_day ON bars_1m (trading_day);

CREATE INDEX bars_5m_day ON bars_5m (trading_day);

CREATE INDEX bars_60m_day ON bars_60m (trading_day);

