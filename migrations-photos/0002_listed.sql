-- Every photo is also an answer of its plant, "photo", with the same id: from there the phones know them all. For those kept before that the server writes the answers that are missing, once.
ALTER TABLE photo ADD COLUMN listed INTEGER NOT NULL DEFAULT 0;
CREATE INDEX photo_unlisted ON photo (id) WHERE listed = 0;
