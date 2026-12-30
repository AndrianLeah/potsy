-- A person's picture, one for all their families: NULL is the letter, else the name of a drawing (shared/drawings.ts) or the id of a photo in `portrait`.
ALTER TABLE person ADD COLUMN picture TEXT;
-- Here and not with the photos of the plants: one small one for each person does not grow, and it changes in one step with whose it is.
CREATE TABLE portrait (
  id TEXT PRIMARY KEY,
  person TEXT NOT NULL REFERENCES person (id) ON DELETE CASCADE,
  bytes BLOB NOT NULL,
  -- the nightly copy: 1 has it, 2 may have it
  copied INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX portrait_person ON portrait (person);
