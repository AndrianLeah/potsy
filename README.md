# Potsy

An app that helps a family care for its plants: it says which ones to check today, learns from the answers, works offline and costs nothing to run.

- [docs/plan.md](docs/plan.md): what gets built, in which order, and why
- [docs/stack.md](docs/stack.md): the pieces, the free limits, sign-in, copies
- [docs/prediction.md](docs/prediction.md): how the app decides when a plant is due
- [design/mockup/](design/mockup/): every screen, in FigCraft, drawn from the app itself. To refresh it: `npx vite build`, `node design/mockup/app.ts DIR`, `python design/mockup/screens.py DIR`, then copy `DIR/mockup.figcraft` here

## Work on it

Node 22.18 or later.

| Command | Does |
|---|---|
| `npm install` | Downloads the tools |
| `npm run dev` | Builds the app and starts it with its server on this PC, at `localhost:8787` |
| `npm run check` | Types, build and tests: everything that has to pass before a commit |
| `npm run setup` | Puts Potsy online on your own Cloudflare account, free, and later updates it. Before the first time, put Pl@ntNet's key in `.dev.vars`; at the end it gives the address and the code to make the home |
| `npm run restore -- <folder>` | Puts a copy of the data back into an empty home: the folder is the repository with the backups, downloaded, or what "Download everything" in Settings gave, unpacked. `--local` tries it on this PC |
| `npm run pin -- <name>` | Gives a PIN to someone who has lost every device. `-- <name> --local` tries it on this PC |

`src/` is the app, `server/` the Cloudflare Worker, `shared/` what both use, `migrations/` the database, `migrations-photos/` the one with the photos.

The app speaks 15 languages (`shared/langs.ts`): the phone's, or English. Every sentence lives in `src/words/`, one file for each language, and a missing one stops the build.

The names come from [catalogue/](catalogue/), what common plants need from `shared/common.ts`. To find names from photos the server needs a key of [Pl@ntNet](https://my.plantnet.org/), as `PLANTNET_KEY=…` in `.dev.vars`, which Git ignores: `npm run setup` takes it to Cloudflare. Without it, names are searched or typed.

### The backup

Every night at three Potsy writes plants, answers, weather and photos into a private repository of yours on GitHub.

1. [Make a repository](https://github.com/new?name=potsy-backups&visibility=private) for the backups alone, `potsy-backups`, and check that **Private** is chosen. Never the one with the code: the backup starts its history again when a plant is deleted for good.
2. [Make its key](https://github.com/settings/personal-access-tokens/new?name=potsy-backups&description=The+backups+of+Potsy&expires_in=none&contents=write): under "Repository access" choose "Only select repositories" and pick that one.
3. Put both in `.dev.vars`, which Git ignores, and run `npm run setup`:

```
COPY_REPO=your-name/potsy-backups
COPY_KEY=github_pat_…
```

The key opens only that repository. A plant that has left the bin is taken out of the backup too: its history starts again, though GitHub may keep what nobody can reach any more for a while. Nothing that lets anyone into Potsy is in it. A public repository is refused.

The font is Google Sans Flex, under the [SIL Open Font License](src/font/OFL.txt).
