-- One server, several families. A person has an account; a family is a home; being in one is a row of member. What is there becomes the family "home".
PRAGMA defer_foreign_keys = ON;

CREATE TABLE person (id TEXT PRIMARY KEY, name TEXT NOT NULL, lang TEXT NOT NULL DEFAULT 'it');
INSERT INTO person (id, name, lang) SELECT id, name, lang FROM member;

-- Whoever signs in is the person, whichever families they are in. `by`: who else may hold this device, this PIN or this finger, a JSON list of their ids, or NULL for one of their own. See server/doors.ts.
CREATE TABLE session_new (
  hash TEXT PRIMARY KEY,
  person TEXT NOT NULL REFERENCES person (id),
  device TEXT NOT NULL,
  created INTEGER NOT NULL, seen INTEGER NOT NULL, expires INTEGER NOT NULL,
  "by" TEXT
);
INSERT INTO session_new SELECT hash, member, device, created, seen, expires, NULL FROM session;
DROP TABLE session;
ALTER TABLE session_new RENAME TO session;
CREATE INDEX session_person ON session (person);

CREATE TABLE pin_new (hash TEXT PRIMARY KEY, person TEXT NOT NULL REFERENCES person (id), created INTEGER NOT NULL, expires INTEGER NOT NULL, used INTEGER, "by" TEXT);
INSERT INTO pin_new SELECT hash, member, created, expires, used, NULL FROM pin;
DROP TABLE pin;
ALTER TABLE pin_new RENAME TO pin;

CREATE TABLE passkey_new (
  id TEXT PRIMARY KEY,
  person TEXT NOT NULL REFERENCES person (id),
  public_key BLOB NOT NULL, counter INTEGER NOT NULL, transports TEXT NOT NULL,
  device TEXT NOT NULL, created INTEGER NOT NULL, used INTEGER, session TEXT,
  "by" TEXT
);
INSERT INTO passkey_new SELECT id, member, public_key, counter, transports, device, created, used, session, NULL FROM passkey;
DROP TABLE passkey;
ALTER TABLE passkey_new RENAME TO passkey;
CREATE INDEX passkey_person ON passkey (person);

-- Questions live for 5 minutes: none is worth keeping.
DROP TABLE challenge;
CREATE TABLE challenge (value TEXT PRIMARY KEY, person TEXT REFERENCES person (id), expires INTEGER NOT NULL);

-- A device has one address for messages; what it was told is counted for each family, and leaves with it.
CREATE TABLE push_new (
  endpoint TEXT PRIMARY KEY,
  person TEXT NOT NULL REFERENCES person (id),
  p256dh TEXT NOT NULL, auth TEXT NOT NULL, origin TEXT NOT NULL,
  created INTEGER NOT NULL, session TEXT, lang TEXT
);
INSERT INTO push_new SELECT endpoint, member, p256dh, auth, origin, created, session, lang FROM push;
CREATE TABLE told (
  endpoint TEXT NOT NULL REFERENCES push_new (endpoint) ON DELETE CASCADE,
  home TEXT NOT NULL,
  reminded TEXT, warned INTEGER, later INTEGER,
  PRIMARY KEY (endpoint, home)
) WITHOUT ROWID;
INSERT INTO told SELECT endpoint, 'home', reminded, warned, later FROM push;
DROP TABLE push;
ALTER TABLE push_new RENAME TO push;
CREATE INDEX push_person ON push (person);

-- The nightly copy is one, of everything: how far it got belongs to the server, not to a family.
ALTER TABLE counter ADD COLUMN copied_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE counter ADD COLUMN copied_head TEXT;
UPDATE counter SET (copied_rev, copied_head) = (SELECT copied_rev, copied_head FROM home) WHERE EXISTS (SELECT 1 FROM home);

-- `name` is missing until someone gives one. `weather_tried`: when its weather was last asked for, also in vain. `removed`: 0, or the moment it went to the bin.
CREATE TABLE home_new (
  id TEXT PRIMARY KEY,
  rev INTEGER NOT NULL DEFAULT 0,
  name TEXT,
  town TEXT, lat REAL, lon REAL,
  tz TEXT NOT NULL DEFAULT 'Europe/Rome',
  hardness REAL,
  away_from TEXT, away_to TEXT,
  weather_at INTEGER, weather_tried INTEGER,
  copied INTEGER, photos INTEGER NOT NULL DEFAULT 0,
  frost_last INTEGER, frost_late INTEGER, frost_first INTEGER,
  looked TEXT, have TEXT,
  newest TEXT, newest_at INTEGER,
  removed INTEGER NOT NULL DEFAULT 0
);
INSERT INTO home_new SELECT id, rev, NULL, town, lat, lon, tz, hardness, away_from, away_to, weather_at, weather_at, copied, photos, frost_last, frost_late, frost_first, looked, have, newest, newest_at, 0 FROM home;
DROP TABLE home;
ALTER TABLE home_new RENAME TO home;

-- `by` is whoever sends it; `held` who else may hold the device it was made on, a list as above.
CREATE TABLE invite_new (
  hash TEXT PRIMARY KEY,
  home TEXT NOT NULL REFERENCES home (id),
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('adult', 'young')),
  "by" TEXT NOT NULL REFERENCES person (id), held TEXT,
  created INTEGER NOT NULL, expires INTEGER NOT NULL,
  used INTEGER, person TEXT
);
INSERT INTO invite_new SELECT hash, 'home', name, role, "by", NULL, created, expires, used, member FROM invite;
DROP TABLE invite;
ALTER TABLE invite_new RENAME TO invite;

-- By now nothing refers to the old one.
CREATE TABLE member_new (
  home TEXT NOT NULL REFERENCES home (id),
  id TEXT NOT NULL REFERENCES person (id),
  rev INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('adult', 'young')),
  remind INTEGER NOT NULL DEFAULT 1,
  remind_at TEXT NOT NULL DEFAULT '18:30',
  cold INTEGER NOT NULL DEFAULT 1,
  removed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (home, id)
);
INSERT INTO member_new SELECT 'home', id, rev, name, role, remind, remind_at, cold, removed FROM member;
DROP TABLE member;
ALTER TABLE member_new RENAME TO member;
CREATE INDEX member_person ON member (id);

-- Two towns have the same days, and both can have strong heat on one of them.
CREATE TABLE weather_new (
  home TEXT NOT NULL, id TEXT NOT NULL, rev INTEGER NOT NULL,
  et0 REAL NOT NULL, rain REAL NOT NULL, radiation REAL NOT NULL, tmin REAL NOT NULL, tmax REAL NOT NULL,
  PRIMARY KEY (home, id)
);
INSERT INTO weather_new SELECT 'home', id, rev, et0, rain, radiation, tmin, tmax FROM weather;
DROP TABLE weather;
ALTER TABLE weather_new RENAME TO weather;
CREATE INDEX weather_rev ON weather (home, rev);
CREATE TABLE warning_new (home TEXT NOT NULL, id TEXT NOT NULL, day INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (home, id));
INSERT INTO warning_new SELECT 'home', id, day, at FROM warning;
DROP TABLE warning;
ALTER TABLE warning_new RENAME TO warning;

-- SQLite wants a value for the rows that are there. Whoever writes a new row names its family: a test reads every INSERT.
ALTER TABLE place ADD COLUMN home TEXT NOT NULL DEFAULT 'home';
ALTER TABLE plant ADD COLUMN home TEXT NOT NULL DEFAULT 'home';
ALTER TABLE answer ADD COLUMN home TEXT NOT NULL DEFAULT 'home';
CREATE INDEX place_home ON place (home);
CREATE INDEX plant_home ON plant (home);
DROP INDEX answer_rev;
CREATE INDEX answer_rev ON answer (home, rev);
