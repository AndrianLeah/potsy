# A problem, then and now

**Goal:** when the app asks "is it better?", two photos side by side answer: nobody remembers how bad a leaf was three weeks ago.

**Approved** by the owner on 2027-01-01, without recognition: tried on 12 photos, its two surest answers were wrong ([12-something-wrong.md](12-something-wrong.md), task 6).

**Status:** built on the branch `six-formats`.

## How it is kept

Nothing new in the database. The photo of a problem is an answer of kind `photo` whose note is the cause ("mites"). `shared/trouble.ts` and `src/store/problem.ts` say which is which:

- **Then:** of the photos of that plant with a cause, the first from the day the case began on, also one taken that same day for another cause.
- **Now:** the last one taken today for this cause, if it is not "then".
- It never becomes the plant's picture, does not count as the photo of the month, and "Watch it grow" skips it. In the plant's history it stands with the name of the trouble.

## Decided here, to be corrected if wrong

| Question | Decision | Why |
|---|---|---|
| Two problems on one plant on the same day | "Then" leaves out the photo of the other open case | Each would show the other's leaf |
| A first photo taken days after the beginning | It has its date, and not "when it began" | That would be untrue |
| The first photo was taken only today | The page is the one without photos | There is nothing to compare |
| On a phone on its side | The photos are 250 px high, 16 less than drawn | "Again" keeps its 44 px under them |
