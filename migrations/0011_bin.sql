-- plant.removed is now the moment it went to the bin; 1 is one that is gone for good. Those removed until today get their week.
UPDATE counter SET rev = rev + 1;
UPDATE plant SET rev = (SELECT rev FROM counter), removed = unixepoch() * 1000 WHERE removed = 1;
