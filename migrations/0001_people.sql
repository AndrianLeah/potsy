-- Times are milliseconds since 1970. rev counts the changes a phone has not seen yet.
CREATE TABLE home (
  id TEXT PRIMARY KEY CHECK (id = 'home'),
  rev INTEGER NOT NULL DEFAULT 0,
  town TEXT, lat REAL, lon REAL,
  tz TEXT NOT NULL DEFAULT 'Europe/Rome',
  hardness REAL,
  away_from TEXT, away_to TEXT
);
CREATE TABLE member (
  id TEXT PRIMARY KEY,
  rev INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('adult', 'young')),
  lang TEXT NOT NULL DEFAULT 'it' CHECK (lang IN ('it', 'en')),
  remind INTEGER NOT NULL DEFAULT 1,
  remind_at TEXT NOT NULL DEFAULT '18:30',
  cold INTEGER NOT NULL DEFAULT 1,
  removed INTEGER NOT NULL DEFAULT 0
);
-- Tokens are kept only as SHA-256: who reads the database cannot enter with it.
CREATE TABLE session (
  hash TEXT PRIMARY KEY,
  member TEXT NOT NULL REFERENCES member (id),
  device TEXT NOT NULL,
  created INTEGER NOT NULL, seen INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE invite (
  hash TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('adult', 'young')),
  "by" TEXT NOT NULL REFERENCES member (id),
  created INTEGER NOT NULL, expires INTEGER NOT NULL,
  used INTEGER, member TEXT
);
-- Wrong setup codes and PINs of the last minutes.
CREATE TABLE attempt (at INTEGER NOT NULL);
