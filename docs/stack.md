# The stack

What the app is made of, why, how much of each free plan the family uses, and what happens when something runs out or changes. Limits were read on the providers' pages on 2026-12-25; sources in [research/](research/README.md).

**Cost: 0 euros.** Nothing here asks for a card, and a free limit that runs out makes a service pause, never bill.

## The idea in five lines

The app is a web page that installs on the phone. Each phone keeps a full copy of the plants, so it opens at once and works without network. A small program on Cloudflare keeps the phones in step, fetches the weather and sends the reminders. Every night a copy of everything goes to a private GitHub repository. The predictions run on the phone and need no AI service.

## The pieces

| Piece | What it does | Why this one |
|---|---|---|
| **Vue 3, TypeScript, Vite** | The screens | Plain, well known and light on an old phone |
| **Installed web app** | Icon, full screen, offline, reminders | One app for iPhone, Android and computer. A native iPhone app costs 99 USD a year, or has to be reinstalled every 7 days |
| **IndexedDB on the phone** | The phone's own copy, plus the answers still to send | Built into every browser, no limit that matters here |
| **Cloudflare Worker** | Sync, sign-in, weather, reminders | Free without a card, no rule found that pauses unused projects (Supabase and Appwrite have one), already used for One AI Memory |
| **Cloudflare D1** | The shared database, with the shrunken photos | It is SQLite, so the file opens anywhere. R2, the usual place for photos, wants a payment method |
| **Web push** | One reminder a day, only when needed | Free from Apple and Google. A closed web app cannot wake up by itself, so a server has to send it |
| **An invitation link and a PIN**, fingerprint or face on Android | Sign-in | No passwords to keep, no emails to pay for, works in every browser |
| **Open-Meteo** | Forecast, rain, frost, how fast soil dries outdoors | Free for private use without a key; its terms suggest calling it from Cloudflare Workers |
| **Pl@ntNet** | Suggests the name from a photo | 500 free a day, photos not stored. Gemini's free plan is not allowed for apps in Europe |
| **Our own prediction** | When to check each pot | Learns from the answers, works offline, costs nothing: [prediction.md](prediction.md) |
| **Our own plant catalogue** | Names and starting values | See [below](#the-catalogue) |
| **GitHub, private repository** | The nightly copy | A second company, already used, full history |

## The catalogue

No free source has ready care advice for every plant, so the app builds it in layers and says which one it is using.

| Layer | Covers | From |
|---|---|---|
| Name, family, how it grows, climate it comes from | almost every plant: 370,169 species | Kew's World Checklist of Vascular Plants, free to reuse with credit |
| Starting values by type: succulent, tropical climber, bulb, Mediterranean shrub, leaf vegetable… | all of them | 15 types written by us, each value with its source |
| Closer values | the plants people really keep: 268, more over time | written by us, each value with its source (`catalogue/sources.tsv`); EIVE for 9,849 wild European plants |
| This pot | yours | your answers |

- **Which layer it uses:** the species, else other plants of the genus, else the family where its plants are cared for alike (five families), else the type. Each value on its own: what nobody wrote of a plant is taken from the next. In a small sample about 3 species in 4 have their own type; the others take the commonest of their genus.
- **When a photo is not enough** for the species, the genus or the family is said, if its plants together reach the same 20%. The type comes with it when at least 7 in 10 of its species share it.
- **Common names** are patchy in every free source. The common plants have theirs in all 15 languages; of the others Wikidata names 1,066 in Italian, 9,356 in English, 35,207 in Chinese. The search takes these and the scientific names, also the old ones, and each plant can be renamed.
- **Cats and dogs:** no free and reliable list exists. We write our own for common plants, with a source each; for all others the app says "unknown, keep it away", never "safe".
- **Medicinal plants:** identity, care and safety warnings. No doses or remedies.
- **Where it lives:** in small files served with the app, which are free and unlimited, not in the database. The phone always keeps the common plants, and fetches the rest only while you search.

## Free limits against real use

Counted for one family of 3 people, 25 plants, 30 answers a day, the app opened 10 times a day each, one new photo per plant every week.

| Limit | Free | The family | Used | When it runs out |
|---|---|---|---|---|
| Worker requests | 100,000 a day | about 210 | 0.2% | The app keeps working on each phone; phones stop seeing each other's answers until 1:00 at night (2:00 in summer) |
| Worker computing | 10 ms per request | a few ms, to be measured | – | That request fails and is repeated. Heavy work stays on the phone |
| Scheduled runs | 5 per account | 1, every half hour | 20% | A sixth cannot be created |
| D1 rows read | 5 million a day | about 17,000 | 0.4% | Same pause as the requests |
| D1 rows written | 100,000 a day | about 250 | 0.3% | Same pause; answers wait on the phone |
| D1 space | 5 GB, 500 MB per database, 10 databases | about 150 MB a year, nearly all photos | about 30 years | The app warns at 80% |
| Open-Meteo | 10,000 calls a day | 4 | 0.04% | Yesterday's forecast already covers the next days |
| Pl@ntNet | 500 photos a day | 25 on the first day, then a few a month | 5% once | Search by name instead |
| Web push | no published limit | 3 to 6 a day | – | – |
| GitHub | 500 changes an hour | 1 a night | 0.2% | The copy is made the night after |
| The website of Potsy | no published limit | 2 a day | – | Nobody hears of a new version, until it answers |

One photo database fills in about 3 years; adding the next is part of a normal update.

### With more than one family

All the families of one installation share these limits. Three of them, each like the one above:

| Limit | Free | Three families |
|---|---|---|
| Worker requests | 100,000 a day | about 630 |
| D1 rows read, written | 5 million, 100,000 a day | about 51,000 and 750 |
| Forecast | one town every half hour, each needs it every 6 hours; the families of a town share it | 12 towns fit |
| Pl@ntNet | 500 photos a day | 75 on the first day, if all start together |
| Space of the photos | 500 MB in one database | up to 450 MB a year: full in a little over a year |
| Computing of one half-hourly run | 10 ms | 9 to 12 ms on a PC, when all of them hear their reminder in the same half hour; 4 ms with one family |

- **The photos come first.** The app warns at 80%; the second photo database has to be there before then. The pictures of people stand in the main database: one of at most 40 KB each, so 20 people are less than 1 MB.
- **The computing is at the limit** only when many reminders leave together, and two thirds of it is their encryption. A run that is cut short goes on at the next one, from another family: a reminder can come half an hour late, and none is lost.
- **The copy on GitHub** gets each photo once and keeps it. GitHub recommends at most 10 GB for a repository, refuses a file over 100 MB, and advises at most 3,000 files in a folder: at 450 MB a year that is some 20 years, and the photos lie in folders by the first two characters of their name.

The Cloudflare limits are per account, so One AI Memory shares the requests and the scheduled runs. It uses a different store (KV), whose 1,000 writes a day this app leaves alone.

The address is public, so a stranger's robot could use up the day's requests. The damage is that same pause, not a bill. A reminder that falls inside a pause is skipped, and the next day's includes its plants.

## If a provider changes its terms

| Provider | What we lose | What we do |
|---|---|---|
| Cloudflare | Sync, reminders, sign-in. The phones keep working alone | Move the program and the database elsewhere: ordinary TypeScript and an SQLite file, which also run on a small computer at home. The address changes, so everyone installs the app and signs in once more |
| Open-Meteo | Forecast | MET Norway: free, same kind of licence. Until then predictions use the season only |
| Pl@ntNet | Name from a photo | Search by name; the rest is untouched |
| GitHub | The second copy | Any other place that takes files, or the "Download everything" button |
| Apple or Google | Reminders on that phone | The number on the app's icon and the Today screen remain; on Android a free wrapped version can remind without a server |

A domain of our own (about 10 euros a year) would keep the address the same through any move. It is not needed now.

## Copies of the data

1. **On each phone:** all the plants and answers, and the photos already seen.
2. **At Cloudflare:** the database can go back to any minute of the last 7 days.
3. **On GitHub, every night at 3:** plants, answers and settings as readable text, plus the day's new photos and pictures of people. A plant in the bin is there too; once it is gone for good, the next copy starts again without it, older versions included. The same goes for the picture of someone who changes it, or is in no family any more.
4. **By hand:** "Download everything" in the settings makes one file with data and photos.

To take the data elsewhere: the text and photos open with any program, and one command loads them into an empty database. That restore is one of the automatic tests, because a copy never tried is not a copy. GitHub itself says Git is not meant as a backup tool; at this size it works, and copy 4 does not depend on it.

## Who sees what

| Who | Sees |
|---|---|
| Cloudflare | Everything: it holds the database |
| GitHub | Everything, in a private repository |
| Whoever runs the server | Everything of every family, in Cloudflare and in the copy. The app shows them only the families they are in |
| Another family on the same server | Nothing. Someone who is in both sees both, and has the same picture in both |
| Open-Meteo | The town, rounded to about 1 km; no names |
| Pl@ntNet | The photo, with its hidden position and date removed; no names |
| The website of Potsy, on GitHub | That some server asks for the number of the newest version, twice a day; nothing of the home |
| Apple, Google | That a reminder arrived; its text is encrypted |

The owner types the keys straight into Cloudflare. They are never in the code, the repository or a chat.

## Sign-in

- **The link** is for the first time. An adult sends it; it works once, for 7 days, and lets into one family. Whoever opens it writes their name and has their own account; whoever has one joins with it. For the one who used it, it goes on opening that family. One not used yet ends when whoever sent it goes out of the family.
- **The PIN** is for a person who already has an account: a new phone, the computer, or the app just added to the iPhone's Home Screen. Six digits, works once, for 15 minutes. Everyone can make one for themselves, an adult for anyone who is only in families where that adult is one too: a PIN opens the whole account. Whoever made it may have kept the device, so it is signed out, with its finger, when that person comes into a family where the maker is not an adult, or when the maker goes out of one of theirs. Nobody is shut out that way by what someone else does: whoever would be out of every device is invited with a link instead, and whoever set up the phones of all the other adults does not leave by themselves, one of the others takes them out.
- **Fingerprint or face, on Android,** is switched on after that first sign-in and replaces the PIN on that phone from then on. The phone does the check: the server never receives a fingerprint or a face. If it fails, the PIN still works. It works in the installed web app, with no separate Android app.
- **Afterwards** each device stays signed in for a year, renewed by use. An adult can remove a lost phone. Coming into another family signs out the devices that someone from outside may hold, never the one that asks.
- **Every device lost:** the owner makes a PIN from their own PC, through the Cloudflare account.

Six digits are enough because the server stops after 10 wrong tries in 10 minutes: about one chance in 50,000 for whoever tries during the whole life of a PIN.

An iPhone can also stay in the browser. Everything works except reminders, which Apple allows only from the Home Screen. Adding it there is free and needs no App Store and no developer account.

## Not proven yet

To try on the family's own phones in the first building step, before anything else is built on them:

- Fingerprint or face inside the installed app on the Android phone.
- Whether the app added to the iPhone's Home Screen is already signed in, or asks for the PIN.
- How late a reminder arrives with battery saving on.
- The Worker's computing time for a real reminder ([what is known](research/README.md)).
