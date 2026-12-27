-- A version of Potsy newer than this one, "1.2.0", if there is one, and when the website was last asked for it.
ALTER TABLE home ADD COLUMN newest TEXT;
ALTER TABLE home ADD COLUMN newest_at INTEGER;
