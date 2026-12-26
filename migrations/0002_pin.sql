-- Six digits for a person who already has an account, on another device. One at a time for each person.
CREATE TABLE pin (
  hash TEXT PRIMARY KEY,
  member TEXT NOT NULL REFERENCES member (id),
  created INTEGER NOT NULL, expires INTEGER NOT NULL,
  used INTEGER
);
