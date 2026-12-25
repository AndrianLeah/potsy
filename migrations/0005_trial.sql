-- What the phones report in step 1. No names and no photos. Step 2 drops it.
CREATE TABLE trial (
  device TEXT NOT NULL,
  "check" TEXT NOT NULL,
  outcome TEXT NOT NULL,
  system TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (device, "check")
);
