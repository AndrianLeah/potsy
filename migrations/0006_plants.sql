DROP TABLE trial;

-- Counts the exchanges that changed something. A phone asks for the rows whose rev is above the last one it saw.
CREATE TABLE counter (rev INTEGER NOT NULL);
INSERT INTO counter VALUES (1);
UPDATE home SET rev = 1;
UPDATE member SET rev = 1;

-- Phones make the ids, and nothing is ever deleted, only marked: a phone may come back after weeks and still speak of it.
-- No REFERENCES for the same reason: one phone's mistake must not stop everybody's changes.
CREATE TABLE place (
  id TEXT PRIMARY KEY, rev INTEGER NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  faces TEXT, sun REAL,
  rain INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL,
  removed INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE plant (
  id TEXT PRIMARY KEY, rev INTEGER NOT NULL,
  name TEXT NOT NULL,
  type TEXT,
  place TEXT,
  pot TEXT NOT NULL,
  photo TEXT,
  removed INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE answer (
  id TEXT PRIMARY KEY, rev INTEGER NOT NULL,
  plant TEXT NOT NULL,
  member TEXT NOT NULL,
  kind TEXT NOT NULL,
  at INTEGER NOT NULL,
  undone INTEGER NOT NULL DEFAULT 0
);
-- The only table that grows for years: without this, every exchange would read all of it.
CREATE INDEX answer_rev ON answer (rev);
