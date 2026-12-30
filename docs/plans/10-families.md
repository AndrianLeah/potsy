# Several families on one server

> **For agentic workers:** use superpowers:executing-plans to carry this out task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** one person looks after the plants of more than one family, with one account and one app: their own home, their parents', their in-laws'. They change family with two taps, add one by themselves, or are invited to one.

**Architecture:** one database, as today. A person has an account; a family is a `home`; being in a family is a row of `member`. Every row of a family carries its `home`, and every request says which family it is about. The phone keeps one copy per family and shows one at a time.

**Tech stack:** nothing new.

**Mockup:** the page "More than one family" of [../../design/mockup/mockup.figcraft](../../design/mockup/mockup.figcraft)

**Status:** approved by the owner on 2026-12-30, built on the branch `families`. Reviewed once against the code on the same day: what it found is written in below.

## Global constraints

The "Rules for every step" of [../plan.md](../plan.md), all of them. Two more:

- **A family never sees anything of another**, not a name, not a count, not a photo.
- **Easy to fix and to extend:** one file for each topic, each with its tests; which family something belongs to is decided in one place on the server and one on the phone. A table added later is guarded by itself: the guard asks the database which tables have a `home`.

## Decided by the owner

| Question | Decision |
|---|---|
| One database, or one for each family? | One, with many families in it |
| Who sees what? | A person can be in several families and sees only those |
| How does one get into a family? | By creating it, or by an invitation |
| The data of today | May be migrated now, nothing in it is precious. The migration keeps it all the same |
| Who runs the server | Can read everything, in Cloudflare and in the copy on GitHub. The app gives them no special view |
| The copy on GitHub | Stays one, of everything |
| Where does one change family? | The name of the open one stands above the title of Today, Plants, Home and Add; a tap on it opens the list. It also says where an answer or a new plant goes. Chosen over a list only in Home, and over all families side by side at the top |

## Decided here, to be corrected if wrong

| Question | Decision | Why |
|---|---|---|
| Who can create a family? | Anyone who has an account; they are an adult in it | Strangers stay out as today: an account comes only from an invitation or from the setup code |
| People already with you in a family | Added to the new one with a switch, no link | They are on this server already. Their reminders start as they are in the family you share |
| Someone with one family | Today, Plants and Add stay as they are. "Add another family" is at the bottom of Family | Most people will never need it |
| Reminders | One message for each family, with its name, at the time chosen for that family | A sum of two families says nothing about where to go |
| Leaving | Anyone, while an adult remains who can still get in: one with a phone or a finger that whoever leaves may not hold | Whoever set up everybody's phone would close them all behind them. One of the others takes them out instead: the phone that asks stays |
| Bringing someone of the open family into a new one | Whoever makes it, unless that closes every phone the person has: then they come with a link, on the phone they have | Nobody is shut out by what someone else does |
| Deleting | An adult of that family; a week in the bin, then plants, photos and history go | As with plants |
| A PIN, or signing out a phone, for someone else | Only an adult of **every** family that person is in, those in the bin too | A PIN opens the whole account: otherwise an adult of one family could enter another through someone who is in both |
| A device that came in with a PIN someone else made | It keeps a list of who may hold it: whoever made the PIN, and whoever may hold the device it was made on. It closes, with its finger and its open PINs, when one of them is not an adult in a family that person comes into, or goes out of one they are in. Only the device that asks stays | Whoever is on that list may be holding the device, and would see the new family. The one that asks may be the last one of the last adult |
| The name of today's family | "Home" until someone names it; the form for the second family asks for both | Nobody has to do anything on the day of the update |

## The database

`person` is new: `id, name, lang`. Today's members become people with the same id, so what they did stays theirs.

| Table | Change |
|---|---|
| `home` | Real ids (today's stays `home`), `name`, `removed`, `weather_tried` |
| `member` | A person in a family: key `(home, id)`, role, reminders, name |
| `session`, `pin`, `passkey`, `challenge`, `push` | Belong to the person. `session`, `pin` and `passkey` also have `by`: a list of who may hold it besides whose it is, or NULL |
| `told` (new) | What each device was told, for each family: `reminded`, `warned`, `later` leave `push`. Otherwise the message of one family would silence the other |
| `invite` | `home`; `held`, who else may hold the device it was made on |
| `plant`, `place`, `answer`; `photo` in the other database | `home` |
| `weather`, `warning` | `home` in the key: today's is the day alone, and two towns would write over each other |
| `counter` | Stays one for all, and takes `copied_rev` and `copied_head` from `home` |

Tried on 2026-12-30 with Node's SQLite, on today's 15 migrations with a row in every table: nothing lost, no broken reference, two families side by side, and it runs on an empty database too. The same on a local D1 with Wrangler. The order matters: first the tables that refer to `member`, `member` last.

## The server

- **Who is asking** (`auth.ts`): the session gives the person, the header `x-home` the family, `member` the role in it. Not in that family: 403 `not-in-family`, which never signs anyone out, and only from what is about a family: who I am, signing out, a PIN or a finger of one's own, messages, creating and joining work without one. No header means `home`, for apps and service workers of before. `GET /api/me` for someone who is not in the family asked for answers with the first of theirs.
- **Every statement** on a family table names its `home`: about 45 in `sync`, `photos`, `family`, `house`, `clock`, `weather`, `bin`, `copy` and `auth`. To the phone the family's row keeps the id `home`, so `away`, `round` and `shopping` stay as they are.
- **What a phone sends:** an answer or a photo is written only if its plant is in the same family; a change to a row of another family finds nothing.
- **New requests:** `POST /api/family` (create, with the people to add), `DELETE /api/family` and back from the bin, `POST /api/leave-family`. `GET /api/me` also lists the person's families. `GET /api/due` says how many plants of one family wait today.
- **Invitations:** the link says which family it is for. Whoever is signed in joins with their account; the others make one, as today. Someone who was removed comes back with the role of the invitation; someone who is in already neither spends it nor changes role. For the one who used it, it still opens that family. It goes with whoever sent it, or may hold the device it was sent from.
- **A new family** takes `copied`, `photos`, `newest` and `newest_at` from one that is there: these belong to the server, stand on every family's row, and are written on all of them together.
- **Removed from a family:** out of that one. Their own sessions, PIN and fingerprint go only with the last family; those of the people who stay close at once if whoever went out may hold them (`doors.ts`).
- **No gap between looking and writing:** a PIN is made, a PIN is spent and a finger lets in inside the step that checks it, since someone can come into a family in between.
- **The bin:** after its week nobody takes a family back or hears of it, even if the next run has not deleted it yet. `GET /api/me` gives a young person the ids of theirs that are in the bin, as `closed`: the phone keeps its copy.
- **`npm run pin -- <name>`:** asks which one when two people have the same name.

### The half-hourly run

Reminders and frost go through all families, each on its own: one that fails does not stop the others. Both read the family's plants once a run, together. Every run starts from another family, so that if the time ends early it is not always the same one that hears nothing. The number of the day counts too: with 48 runs a day, 2, 3, 4, 6 or 8 families would otherwise have the same one first at the same time every day. The forecast is renewed for one family a run: of those that have a town, the one asked longest ago, counted from the last attempt (`weather_tried`), so that one whose request fails does not hold up the others. It is needed every 6 hours, so 12 families fit. Tidying up, the copy and the look for a new version stay once for all.

What a device was told in a family is a row of `told`, made the first time something is to be said there. The `topic` of a message has at most 32 characters, so it carries a short mark of the family, not its id.

The free 10 ms are the tight limit here, and I have not measured it with three families. Task 3 does. The heavy runs are those from three in the afternoon, when reminders and frost both count; the copy is long finished by then, so a schedule of its own for the copy would free nothing. If it does not fit, each run looks after some of the families and the next one after the others.

### The copy and the way back

`home.json` and the monthly files hold all families, each row with its `home`; `person` is added. A row without a `home` goes back in as the family `home`, one by one: after the update the files of past months stay on GitHub as they are, beside a new `home.json`. People come before members. **"Download everything" gives an adult only the family that is open**: the same function, with a filter.

## The phone

- **One copy per family:** `potsy` stays that of `home`, the others are `potsy-<id>`. The same for what lies beside it: who I am, photos to send, the photos themselves, half-added plants. Today these are shared by all, and would end up in the wrong family.
- **Changing family** waits for what is still being written, keeps the choice and loads the app again at Today, as changing the language does. It works without a network for a family opened once on this phone. While something is only in memory, because the phone cannot write and nobody answers, it says so and does not change.
- **Without an answer from the server** the app opens only a family it has a copy of or has in its list; one just joined or made is in the list at once. A message may name one that was left long ago.
- **One place adds `x-home`**, also for photos, the download and the service worker, which today call the server on their own. The page reads it once when it loads, so a second window cannot send to the wrong family.
- **Answers and photos that wait** for a family that is not open are sent too, as soon as there is a network. Photos go last. One whose plant the server does not know waits as long as the plant may still come; it is dropped when one more exchange shows that nobody has it.
- **Messages** carry their family: the buttons answer for that one, a tap opens it. Each family has its own message, so one does not replace the other. The number on the icon is that of the last message or of the open family, as today.
- **Out of a family:** at the first `not-in-family` its copy leaves the phone, and the app opens another of one's families.
- **Another person on the same phone:** what waits in a copy goes only as the person who owns it; the copy of anyone else is emptied.
- **In the bin:** the copy stays, for a young person too, and what waits in it is sent when the family is back.
- **Signing out** sends and empties every family on the phone. What cannot be sent, plants half added and what waits for a family in the bin, is named once; a second tap signs out.
- **iPhone:** a link opens in Safari, which does not know who is in the app. "I already use Potsy" there takes a PIN or the finger, then joins; the app finds the new family by itself, unless someone who is not in it had made its PIN: then it is signed out, and one makes a PIN for it in Safari.

## Screens

| Where | What |
|---|---|
| Today, Plants, Home, Add | With two families or more, the name of the open one above the title, in the top bar on a tablet and a computer |
| The sheet "Your families" | All of them, with how many plants wait; "Add a family" |
| Another family | Its name, the name of today's the first time, who else looks after it |
| Family | The family's name as the title; Edit: name, leave, delete |
| The invitation | Names the family; "I already use Potsy"; for who is in already, just "Join"; one that is over says why, to whoever opens it |
| Settings | Reminders of the open family, and says so |

About 30 new sentences, in 15 languages. "Is out of every device" when removing someone becomes "no longer sees this family". Sentences are built so that any name fits: "Family: Grandparents", never "of the Grandparents".

## Free limits with three families

Counted as three times the family of [../stack.md](../stack.md).

| Limit | Free | Three families |
|---|---|---|
| Requests | 100,000 a day | about 630 |
| Rows read, written | 5 million, 100,000 a day | about 51,000 and 750 |
| Pl@ntNet | 500 photos a day | 75 on a first day, if all start together |
| **Photos** | **500 MB in one database** | **up to 450 MB a year: full in a little over one year instead of three** |
| Time of one half-hourly run | 10 ms | 9 to 12 ms on a PC when all three hear their reminder in the same half hour, 3 phones each; 4 ms with one family. Two thirds is the encryption of the 9 messages, which at Cloudflare is not JavaScript. A run that is cut short leaves the others to the next one, which begins with another family |

The app already warns at 80%. A second database for photos is a plan of its own, to be made before then.

## Release

1. `npm run setup`, as always: first the migration, then the Worker. Between the two the old Worker cannot read who is asking: for some seconds nobody gets an answer, and phones go on with what they have and try again. If publishing the Worker fails, run it again at once. Not around :00 and :30, when the half-hourly run starts.
2. There is no way back to the version before once a second family exists: the old one does not know families and would mix them. Mistakes are fixed forward.

## Tasks

Each ends with green tests. Nothing goes online before the last.

- [x] **1. Accounts and families.** The migration, `person`, `x-home`, roles for each family. Tried on a local D1 with a copy of the real data. With one family everything works as before: the tests of today pass, changed only where they name a table.
- [x] **2. Nothing gets through.** Every query with its `home`. Two tests stand guard. One builds two full families, asks every route as someone of the first, sends it the ids of the second, and then wants every row of the second as it was, and none of its ids, names or photos in any answer. The other listens to the statements as they reach the databases during all server tests, and refuses one that names a family table without `home`, but for a short list with a reason each.
- [x] **3. The half-hourly run and the copy.** Families one by one, messages with a name, `told`, download for one family, restore of old and new copies. Measured with three families of 25 plants.
- [x] **4. The phone.** A copy per family, the change, what waits, the service worker. Tests: change family without a network with answers waiting; answer the message of the family that is not open; two windows; sign out with two families.
- [x] **5. The screens.** Name and sheet, another family, invitations for who is in already, PINs and devices by the rule above, 15 languages, phone upright and on its side, tablet, computer, dark.
- [x] **6. Leave and delete.** With the bin. A family there keeps its people signed in, and `GET /api/me` shows it to its adults, who can bring it back also when they have no other. When it goes for good, its files and their older versions leave GitHub too.
- [x] **7. The words around it.** `plan.md` ("One installation is one home", "Left out on purpose"), `stack.md`, `develop.md`, README: other families share the free limits, and whoever runs the server can read their data.

## Left out

- One Today with the plants of all families together: the point of the name at the top is to know where you are.
- Moving a plant from one family to another.
- A page for whoever runs the server.
