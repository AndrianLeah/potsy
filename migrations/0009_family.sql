-- Which device a registration for messages and a fingerprint key belong to: they leave with it when it is lost.
ALTER TABLE push ADD COLUMN session TEXT;
ALTER TABLE passkey ADD COLUMN session TEXT;
-- The language of that device, when it is not the person's.
ALTER TABLE push ADD COLUMN lang TEXT;
CREATE INDEX session_member ON session (member);
