-- When the last whole copy ended, which change it goes up to, and how full the photos' database is, in hundredths.
ALTER TABLE home ADD COLUMN copied INTEGER;
ALTER TABLE home ADD COLUMN copied_rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE home ADD COLUMN photos INTEGER NOT NULL DEFAULT 0;
