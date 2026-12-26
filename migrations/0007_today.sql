-- Typical days after water at which to ask, and after the last "still moist": worked out by the phones.
ALTER TABLE plant ADD COLUMN ask REAL;
ALTER TABLE plant ADD COLUMN still REAL;
-- The last watering of each plant, without reading years of answers.
CREATE INDEX answer_plant ON answer (plant, at);

-- One row per day at home, "2027-04-13". The days to come are the forecast.
CREATE TABLE weather (
  id TEXT PRIMARY KEY, rev INTEGER NOT NULL,
  et0 REAL NOT NULL, rain REAL NOT NULL, radiation REAL NOT NULL,
  tmin REAL NOT NULL, tmax REAL NOT NULL
);
CREATE INDEX weather_rev ON weather (rev);
-- When the weather last arrived.
ALTER TABLE home ADD COLUMN weather_at INTEGER;

-- "warned": the moment of the last message about frost or heat. "later": the moment a reminder was put off to.
ALTER TABLE push ADD COLUMN warned INTEGER;
ALTER TABLE push ADD COLUMN later INTEGER;
-- By plant, the night it was last announced for, or by "heat" the hot day, and when: a whole spell is announced once.
CREATE TABLE warning (id TEXT PRIMARY KEY, day INTEGER NOT NULL, at INTEGER NOT NULL);
