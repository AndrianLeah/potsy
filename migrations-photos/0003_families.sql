-- Whose photo it is: see 0016 of the other database.
ALTER TABLE photo ADD COLUMN home TEXT NOT NULL DEFAULT 'home';
