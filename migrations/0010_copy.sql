-- When the last whole copy ended, which change it goes up to, and how full the photos' database is, in hundredths.
ALTER TABLE home ADD COLUMN copied INTEGER;
ALTER TABLE home ADD COLUMN copied_rev INTEGER NOT NULL DEFAULT 0;
-- The version of the repository as the last run left it: with any other, all of it is compared.
ALTER TABLE home ADD COLUMN copied_head TEXT;
ALTER TABLE home ADD COLUMN photos INTEGER NOT NULL DEFAULT 0;
-- What of the copy is still to be written, more than fits in one run: files by their name; 'all', to take away what should not be there; 'history', to leave the older versions behind.
CREATE TABLE owed (file TEXT PRIMARY KEY, rev INTEGER NOT NULL) WITHOUT ROWID;
