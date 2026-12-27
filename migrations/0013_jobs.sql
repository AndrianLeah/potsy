-- The day someone last looked under the leaves for insects, "2027-04-13", and what there is at home for the plants, "feed.green soil.cactus".
ALTER TABLE home ADD COLUMN looked TEXT;
ALTER TABLE home ADD COLUMN have TEXT;
-- The photos someone took away: their bytes live in the other database, and every run looks for them.
CREATE INDEX answer_no_photo ON answer (id) WHERE kind = 'photo' AND undone = 1;
