-- When it usually stops freezing where the home is, when it does in a late year, and when it usually starts again: days of the year, 0 where it hardly ever freezes, null until it is known.
ALTER TABLE home ADD COLUMN frost_last INTEGER;
ALTER TABLE home ADD COLUMN frost_late INTEGER;
ALTER TABLE home ADD COLUMN frost_first INTEGER;
-- sand, loam or clay.
ALTER TABLE place ADD COLUMN soil TEXT;
-- "12 plants", "2 rows", and when that crop was over: it leaves the lists, its story stays.
ALTER TABLE plant ADD COLUMN amount TEXT;
ALTER TABLE plant ADD COLUMN ended INTEGER;
-- Of a trouble: what was seen and the cause that was thought of.
ALTER TABLE answer ADD COLUMN note TEXT;
