-- Where a device receives reminders. "origin" is the app's address, which a scheduled run cannot know;
-- "reminded" is the last day it got one, "2027-04-13", at home.
CREATE TABLE push (
  endpoint TEXT PRIMARY KEY,
  member TEXT NOT NULL REFERENCES member (id),
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  origin TEXT NOT NULL,
  created INTEGER NOT NULL,
  reminded TEXT
);
CREATE INDEX push_member ON push (member);
