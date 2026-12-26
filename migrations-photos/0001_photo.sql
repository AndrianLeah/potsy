-- A database of its own: photos fill the free 500 MB in about two years, then the next one takes over.
CREATE TABLE photo (
  id TEXT PRIMARY KEY,
  plant TEXT NOT NULL,
  at INTEGER NOT NULL,
  member TEXT NOT NULL,
  small BLOB NOT NULL,
  full BLOB NOT NULL,
  -- the nightly copy has taken it
  copied INTEGER NOT NULL DEFAULT 0
);
