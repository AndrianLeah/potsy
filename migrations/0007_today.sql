-- Typical days after the last watering at which to ask, worked out by the phones.
ALTER TABLE plant ADD COLUMN ask REAL;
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

-- "warned": like "reminded", for frost and heat. "later": the moment a reminder was put off to.
ALTER TABLE push ADD COLUMN warned TEXT;
ALTER TABLE push ADD COLUMN later INTEGER;
-- The night a plant was first announced for, or the day of the heat: a whole spell is announced once.
CREATE TABLE warning (id TEXT PRIMARY KEY, day TEXT NOT NULL);
