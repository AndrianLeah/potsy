# Potsy

An app that helps a family care for its plants: it says which ones to check today, learns from the answers, works offline and costs nothing to run.

- [docs/plan.md](docs/plan.md): what gets built, in which order, and why
- [docs/stack.md](docs/stack.md): the pieces, the free limits, sign-in, copies
- [docs/prediction.md](docs/prediction.md): how the app decides when a plant is due
- [design/mockup/](design/mockup/): every screen, in FigCraft

## Work on it

Node 22.18 or later.

| Command | Does |
|---|---|
| `npm install` | Downloads the tools |
| `npm run dev` | Builds the app and starts it with its server on this PC, at `localhost:8787` |
| `npm run check` | Types, build and tests: everything that has to pass before a commit |
| `npm run setup` | Puts Potsy online on your own Cloudflare account, free, and later updates it. Before the first time, put Pl@ntNet's key in `.dev.vars`; at the end it gives the address and the code to make the home |
| `npm run pin -- <name>` | Gives a PIN to someone who has lost every device. `-- <name> --local` tries it on this PC |

`src/` is the app, `server/` the Cloudflare Worker, `shared/` what both use, `migrations/` the database, `migrations-photos/` the one with the photos.

The app speaks 15 languages (`shared/langs.ts`): the phone's, or English. Every sentence lives in `src/words/`, one file for each language, and a missing one stops the build.

The names come from [catalogue/](catalogue/), what common plants need from `shared/common.ts`. To find names from photos the server needs a key of [Pl@ntNet](https://my.plantnet.org/), as `PLANTNET_KEY=…` in `.dev.vars`, which Git ignores: `npm run setup` takes it to Cloudflare. Without it, names are searched or typed.

The font is Google Sans Flex, under the [SIL Open Font License](src/font/OFL.txt).
