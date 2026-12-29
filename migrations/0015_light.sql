-- Hours of direct sun in the middle of the winter, where someone corrected what is worked out from the side; `sun` holds those of the summer.
ALTER TABLE place ADD COLUMN winter REAL;
-- How far from the window it stands in a room: window, near or far.
ALTER TABLE plant ADD COLUMN near TEXT;
