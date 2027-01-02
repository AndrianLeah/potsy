-- The weather hour by hour, six days back and four ahead, as one text: see shared/hours.ts. It travels with the home, and is asked for again rather than copied.
ALTER TABLE home ADD COLUMN hours TEXT;
