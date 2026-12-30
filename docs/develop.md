# For developers

How to run Potsy on a computer, change it, and put it online from there. To install it from the browser, see the [README](../README.md#install-it).

- [plan.md](plan.md): what gets built, in which order, and why
- [stack.md](stack.md): the pieces, the free limits, sign-in, copies
- [prediction.md](prediction.md): how the app decides when a plant is due
- [catalogue/](../catalogue/README.md): where the plant names come from, and how to make them again

## Work on it

Node 22.18 or later. The tests also need Chrome, and the mockup needs [Git LFS](https://git-lfs.com/).

| Command | Does |
|---|---|
| `npm install` | Downloads the tools |
| `npm run dev` | Builds the app and starts it with its server on this computer, at `localhost:8787` |
| `npm run check` | Types, build and tests: everything that has to pass before a commit |
| `npm run setup` | Puts Potsy online on your own Cloudflare account, and later updates it |
| `npm run restore -- <folder>` | Puts a backup into an empty home |
| `npm run pin -- <name>` | Gives a PIN to someone who has lost every device. If two people have that name it lists them, and `--which=2` takes the second |

With `--local` at the end, `restore` and `pin` work on this computer's own data instead of what is online.

To make a home at `localhost:8787/new`, copy `.dev.vars.example`, call the copy `.dev.vars`, and give `SETUP_CODE` a word of 16 letters or more.

| Folder | Has |
|---|---|
| `src/` | The app: Vue, one file for each screen |
| `server/` | The Cloudflare Worker |
| `shared/` | What both use, with what common plants need in `shared/common.ts` |
| `migrations/`, `migrations-photos/` | The database, and the one with the photos |
| `site/` | The website |
| `design/mockup/` | Every screen, in FigCraft, drawn from the app itself |

The app speaks the 15 languages of `shared/langs.ts`: the phone's, or English. Every sentence lives in `src/words/`, one file for each language, and a missing one stops the build.

## Keys

No key is ever in the code: a test looks for them in every file that Git keeps, and compares each file with your `.dev.vars`. They live in two places.

| Where | What for |
|---|---|
| `.dev.vars`, on your computer | Trying Potsy here, and handing the keys to `npm run setup`. Git leaves it out. The names are in [.dev.vars.example](../.dev.vars.example) |
| Cloudflare, as secrets of the Worker | What is online. Nobody can read them back |

The setup code and the keys that sign the reminders are made by `npm run setup`, which takes them straight to Cloudflare.

## Install it from a computer

```
git clone https://github.com/AndrianLeah/potsy
cd potsy
npm install
npm run setup
```

The setup opens Cloudflare to sign you in, makes the databases, and publishes. Then it asks for the keys that are missing, writes them in `.dev.vars` and takes them to Cloudflare: press Enter to go without one. At the end it gives the address and the code to make the home.

It can be run again at any time: it keeps what is there and goes on from where it stopped. To add a key you skipped, write it in `.dev.vars` and run it again. To update, `git pull`, `npm install` and `npm run setup`.

## Restore a backup

It goes into an empty installation, where nobody has made a home yet, and brings back every family that is in it. The folder is the repository with the backups, downloaded, or what "Download everything" gave, unpacked, which holds only the family that was open. No device is signed in afterwards: at the end it says for whom to make the first PIN, an adult of each family.

```
npm run restore -- <folder>
```

## The website

It is made of plain files and published by GitHub Pages from `main`. Its `version.json` tells every Potsy which version is the newest: it comes from `package.json`. A new version is that number and an entry in [CHANGELOG.md](../CHANGELOG.md); the page itself names no version but the newest.

| Command | Does |
|---|---|
| `node site/build.ts <folder>` | Makes the website, in English and Italian |
| `node site/og.ts` | Draws `site/og.jpg`, the picture of a shared link |
| `npx vite build`, then `node site/screens.ts` | Draws `site/app.webp`, the screens in the README |

## The mockup

After a change to a screen: `npx vite build`, `node design/mockup/app.ts DIR`, `python design/mockup/screens.py DIR`, then copy `DIR/mockup.figcraft` to `design/mockup/`.
