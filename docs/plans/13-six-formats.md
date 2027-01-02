# The pages in six formats

**Goal:** a tablet on its side and a computer upright use their screen: no page is a narrow column in the middle any more.

**Asked for** by the owner on 2027-01-01, who approved pictures of 23 pages in six formats, before and after. Built on the branch `six-formats`, together with [14-then-and-now.md](14-then-and-now.md) and [15-weather-hours.md](15-weather-hours.md).

**Status:** built. The rules are in [../plan.md](../plan.md) ("Rules for every step") and in `src/style.css`.

## The formats

| Name | Size to check | In CSS |
|---|---|---|
| Phone | 390 × 844 | below the others |
| Phone on its side | 844 × 390 | `(min-width: 720px) and (height < 500px)` |
| Tablet | 820 × 1180 | `(min-width: 720px) and (min-height: 500px)` |
| Tablet on its side | 1180 × 820 | `(min-width: 1000px) and (min-height: 500px) and (orientation: landscape)` |
| Computer | 1440 × 900 | as above, from 1360 px one column more |
| Computer upright | 1080 × 1920 | as the tablet |

## Decided by the owner

| Question | Decision |
|---|---|
| What stands beside "Potsy" in the menu? | The character of the icon alone, without its square |
| Which pages stay in the middle? | Only the ways in: sign in, invitation, new home |

## Decided here, to be corrected if wrong

| Question | Decision | Why |
|---|---|---|
| Who divides a page into columns? | The browser, until the first touch; then what stands at the top of each column stays there (`src/columns.ts`) | Fixed columns leave holes with other languages and plants; free ones jump when something opens |
| How wide is a button alone? | 440 px at most, on a phone on its side too | The rule of the layouts |
| The photo in the form, on a phone on its side | 246 px high, where the picture had 286 | "Change the photo" was cut by the edge |
| Words of the menu between 720 and 899 px | 8 and 12 px beside them, where it is 12 and 16 elsewhere | With the character a long family name went out of the bar in German |
| What the language test measures | A part split over two columns piece by piece; not what stays in place while the page moves | It compared things that are not under each other |
