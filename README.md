# Potsy

**Tells your family when each plant needs water.** Someone waters, taps once, and the others know. Free and open source, on your own accounts.

[![Potsy's website: a small graveyard of house plants at night, where the basil has come back in its pot](site/og.jpg)](https://andrianleah.github.io/potsy/)

**[Website](https://andrianleah.github.io/potsy/)** · [What it does](#what-it-does) · [Install it](#install-it) · [Names from photos and backups](#names-from-photos-and-backups) · [Update it](#update-it) · [Your data](#your-data) · [For developers](docs/develop.md)

Created by [Andrian Leah](https://github.com/AndrianLeah). If it saved a plant, [give it a star](https://github.com/AndrianLeah/potsy): others will find it more easily.

## What it does

![Three screens of Potsy on a phone: the plants to check today, a ficus with its soil day by day, and the likeliest cause of its yellow leaves](site/app.webp)

- **Asks only when it's time.** It learns how fast each pot dries from your answers, the season and the weather. When it isn't sure, it asks you to feel the soil.
- **Keeps the family in step.** One reminder a day, at the time each person chooses, and only if a plant needs something. Whoever is at home does it.
- **Warns of frost, strong heat, hail and strong wind**, while there's still time to bring the plants in.
- **Finds what's wrong.** Yellow leaves, dry tips, spots: touch what you see, and it gives the likeliest cause and what to do.
- **Knows the plants.** Names from a photo, how to water, when to repot, prune, feed and sow, and what is poisonous for cats and dogs.
- **Looks after more than one family.** Your home, your parents', your in-laws': one account, each with its own people, plants and reminders.
- **Gets you ready for a holiday.** Say when you leave, and it tells you who won't last and what to do first.
- **Works without a network**, on iPhone, Android and computer, in 15 languages.

**Probably not for you if** you want an app from the App Store that needs nothing else: Potsy runs on two free accounts of your own, which one person in the family sets up once.

## Install it

You need a [GitHub account](https://github.com/signup) and a [Cloudflare account](https://dash.cloudflare.com/sign-up). Both are free and ask for no card. You do it all in the browser.

1. **Make your copy.** [Fork Potsy on GitHub](https://github.com/AndrianLeah/potsy/fork) and press **Create fork**. Leave its name as it is, `potsy`.
2. **Connect it to Cloudflare.** Open [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages/create), choose **GitHub**, allow Cloudflare to see your copy, and choose it. In **Deploy command** write the line below, leave the rest as it is, and press **Save and Deploy**.

   ```
   npm run setup
   ```

3. **Open it.** After a few minutes the log of the build ends with your address and a **setup code**. Open the address on your phone, with `/new` at the end, and type the code. It works once.
4. **Invite the family.** In the app, open **Home**, then **Family**, and press **Invite someone**: each person gets a link. On iPhone, reminders arrive only after you add Potsy to the Home Screen; the app shows how.

If the build stops, the last lines of its log say why. Nothing is lost: retry the build and it goes on from there.

If it stops at **The databases** because it may not touch them, open [API Tokens](https://dash.cloudflare.com/profile/api-tokens) on Cloudflare, edit the token of the build, add the permission **Account**, **D1**, **Edit**, and retry.

Prefer a terminal? [Install it from a computer](docs/develop.md#install-it-from-a-computer): the setup asks for the keys as it goes.

## Names from photos and backups

Potsy works without these. Each needs a key, which you type in Cloudflare: open your Worker `potsy`, then **Settings**, **Variables and Secrets**, **Add**. Choose the type **Secret**, write the name and the value, and press **Deploy**.

| Name | Value | For |
|---|---|---|
| `PLANTNET_KEY` | Your key of [Pl@ntNet](https://my.plantnet.org/), free | Finding a plant's name from its photo. Without it, you search or type the name |
| `COPY_REPO` | `your-name/potsy-backups` | The backup of every night |
| `COPY_KEY` | The key that opens only that repository | The backup of every night |

> [!WARNING]
> Never write a key in your copy on GitHub: a fork is public, and anyone could read it. In Cloudflare nobody can, not even you.

### The backup

Every night at three, Potsy writes plants, answers, weather and photos into a private repository of yours.

1. [Make a repository](https://github.com/new?name=potsy-backups&visibility=private) only for the backups, `potsy-backups`, and check that **Private** is chosen. Potsy refuses a public one.
2. [Make its key](https://github.com/settings/personal-access-tokens/new?name=potsy-backups&description=The+backups+of+Potsy&expires_in=none&contents=write): under **Repository access** choose **Only select repositories** and pick that one.
3. Type both in Cloudflare, as `COPY_REPO` and `COPY_KEY`. The first backup comes within half an hour.

Nothing in a backup lets anyone into Potsy. When you delete a plant for good, the backup starts its history again without it. To put one back, see [Restore a backup](docs/develop.md#restore-a-backup).

## Update it

When a new version is out, the adults see a line in the app. Your plants stay as they are.

1. Open your copy on GitHub.
2. Press **Sync fork**, then **Update branch**.

Cloudflare does the rest in a few minutes. [What's new](CHANGELOG.md) is told version by version.

## Your data

It lives in your own Cloudflare account, and in your private repository if you turn the backup on. There are no ads, no tracking and no account to make with us.

| Who | Sees |
|---|---|
| Open-Meteo, for the weather | Your town, rounded to about 1 km |
| Pl@ntNet, only if you add its key | The photo you ask about, without its position and date |
| Apple or Google, for reminders | That one arrived; its text is encrypted |
| Potsy's website | That some server asks for the newest version, twice a day |

**Download everything**, in Settings, gives you plants, answers and photos in one file.

Whoever runs the server can read what every family on it writes, in Cloudflare and in the backup. In the app, each person sees only the families they are in.

A family uses a small part of the free plans, and all the families on your server [share them](docs/stack.md#with-more-than-one-family). If a limit is ever reached, the service pauses until the next day, and never sends a bill: [the limits, one by one](docs/stack.md#free-limits-against-real-use).

## Help and ideas

Something doesn't work, or a plant is wrong? [Open an issue](https://github.com/AndrianLeah/potsy/issues). It is public: leave out your address, your keys and the setup code.

To change the code, start from the [page for developers](docs/develop.md).

## Licence

The code is under the [MIT licence](LICENSE). The plant data keep their own: Kew's World Checklist of Vascular Plants and EIVE are CC BY 4.0, Wikidata is CC0 ([sources](catalogue/README.md)). The font, Google Sans Flex, is under the [SIL Open Font License](src/font/OFL.txt).
