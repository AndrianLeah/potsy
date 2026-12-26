-- A phone that lets its owner in with a finger or a face. Only the public half of its key is here.
CREATE TABLE passkey (
  id TEXT PRIMARY KEY,
  member TEXT NOT NULL REFERENCES member (id),
  public_key BLOB NOT NULL,
  counter INTEGER NOT NULL,
  transports TEXT NOT NULL,
  device TEXT NOT NULL,
  created INTEGER NOT NULL,
  used INTEGER
);
CREATE INDEX passkey_member ON passkey (member);

-- A question sent to a phone, answered once. "member" is empty when it is for entering.
CREATE TABLE challenge (
  value TEXT PRIMARY KEY,
  member TEXT REFERENCES member (id),
  expires INTEGER NOT NULL
);
