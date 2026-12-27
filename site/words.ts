// Every sentence of the website, in English and in Italian. What the app itself says comes from the app's own words.
import en from "../src/words/en.ts"
import it from "../src/words/it.ts"

type Two = readonly [string, string]
export interface Words {
  app: { today: string; watered: string; moist: string; undo: string; likely: string; maybe: string; now: string; toCheck: string[] }
  title: string; about: string; other: string; menu: { what: string; install: string; update: string; skip: string; label: string; get: string }
  get: string; hint: string; touch: string; hero: Two; allBack: string; saved: string
  plants: Record<"lemon" | "basil" | "cactus" | "ficus", { name: string; why: string[]; saved: string; head: Two; text: string; note: Two }>
  can: string; day: { head: Two; text: string }
  today: { head: Two; text: string; places: Two; said: (seconds: number) => string; family: string; again: string; later: string; label: string }
  more: Two[]
  yours: { head: Two; text: string; field: string; what: string; causes: Two[]; next: (name: string) => string; it: string }
  install: { head: Two; with: string; tag: string; text: string; go: string; need: string; steps: Two[]; open: string; copy: string; copied: string; guide: string }
  update: { head: Two; text: string; card: Two; steps: string[]; news: string; versions: Record<string, string> }
  last: { head: Two; text: string }
  foot: { by: string; star: string; licence: string; language: string }
}
const app = (t: typeof en | typeof it) => ({ today: t.tabs.today, watered: t.did.watered, moist: t.did.moist, undo: t.undo, likely: t.likely, maybe: t.maybe, now: t.wateredNow, toCheck: [t.allDone, ...[1, 2, 3].map((n) => t.count.toCheck(n))] })

export const WORDS: Record<"en" | "it", Words> = {
  en: {
    app: app(en),
    title: "Potsy: the family app that keeps house plants alive", about: "Potsy tells your family when each plant needs water, warns of frost and heat, and finds out what's wrong. Free and open source, on your own accounts.",
    other: "Italiano", menu: { what: "What it does", install: "Install", update: "Updates", skip: "Skip to what it does", label: "On this page", get: "Get Potsy" },
    get: "Get Potsy, free", hint: "Scroll: the night passes", touch: "Touch a stone to see what would have saved it.", hero: ["They were loved.", "They died anyway."],
    allBack: "They are all back, and it's morning. Now yours.", saved: "Scroll: what saved them",
    plants: {
      lemon: { name: "Lemon tree", why: ["One night", "at −3°."], saved: "A warning at three in the afternoon: you bring it in before the frost.", head: ["−3° tonight.", "Bring it in."], text: "Frost and strong heat come with a warning, while there's still time.", note: ["−3° tonight", "Bring in the lemon tree"] },
      basil: { name: "Basil", why: ["Watered by Mum.", "And Dad.", "And Mum again."], saved: "One tap and everyone knows: nobody waters the basil twice.", head: ["Dad already did it.", "Everyone knows."], text: "One tap and the whole family sees it. Nobody waters the basil twice.", note: ["Basil: watered", "By Dad, just now"] },
      cactus: { name: "Cactus", why: ["Loved", "too much."], saved: "Potsy asks about it only when its pot is really dry.", head: ["It isn't thirsty.", "Put the can down."], text: "Potsy learns how fast each pot dries, and only asks when it's time.", note: ["Cactus: nothing to do", "Look at it again in 3 weeks"] },
      ficus: { name: "Ficus", why: ["We were", "in Sardinia."], saved: "You say when you leave, and Potsy says who won't last.", head: ["Two weeks away.", "Nobody died."], text: "Say when you leave: Potsy tells you who won't last, and what to do first.", note: ["Before you leave", "Water the ficus on Friday evening"] },
    },
    can: "Water the cactus anyway", day: { head: ["They all", "came back."], text: "Four plants, one app, the whole family." },
    today: { head: ["This is all it asks", "of you each day."], text: "Try it: touch Watered three times.", places: ["Balcony", "Living room"], said: (s) => `Done, in ${s} ${s === 1 ? "second" : "seconds"}.`, family: "The whole family can see it.", again: "Start over", later: "In 3 weeks", label: "Potsy on a phone" },
    more: [["Names a plant", "from its photo"], ["Yellow leaves?", "It finds the cause"], ["When to repot,", "prune and sow"], ["What's poisonous", "for cats and dogs"], ["Works without", "a network"], ["All your data", "in one file"], ["iPhone, Android", "and computer"], ["Speaks", "15 languages"]],
    yours: {
      head: ["And the one", "you lost?"], text: "Write its name here. It never leaves this page.", field: "Its name", what: "What happened?",
      causes: [["Too much water", "Potsy learns how fast each pot dries, and asks only when it's time. When in doubt it says: feel the soil first."], ["No water", "One reminder a day, at the time you choose, and only if someone is thirsty. Whoever is at home does it, and the others know."], ["The cold", "A warning in the afternoon, while there's still time to bring it in, and only for the plants that would suffer."], ["I never knew", "You touch what you see: yellow leaves, dry tips, spots. Potsy finds the cause and says what to do."]],
      next: (name) => `Start again with ${name}`, it: "a new one",
    },
    install: {
      tag: "Yours",
      head: ["Start again", "with one pot."], with: "with {name}.", text: "Free, with no card to give. It runs on your own accounts, so your family's data stays yours.", go: "Fork it on GitHub", need: "You need a GitHub account and a Cloudflare account. Both are free.",
      steps: [["Fork it on GitHub", "One button makes your own copy."], ["Connect it to Cloudflare", "Choose your copy, and give it this deploy command. It builds Potsy and gives you an address."], ["Open it and invite", "A link for each one in the family."]], open: "Open Cloudflare", copy: "Copy", copied: "Copied", guide: "Every step in detail",
    },
    update: { head: ["New version?", "Two clicks."], text: "Potsy tells you when one is out. Your plants stay as they are.", card: ["Potsy {next} is out", "What is new, and how to update"], steps: ["Open your copy on GitHub.", "Press Sync fork, then Update branch.", "Cloudflare does the rest, in a few minutes."], news: "What's new", versions: { "0.1.0": "The first version for everybody." } },
    last: { head: ["Keep this", "one empty."], text: "Potsy tells your family when each plant needs water." },
    foot: { by: "Created by", star: "Give it a star, if it saved a plant", licence: "MIT licence", language: "Italiano" },
  },
  it: {
    app: app(it),
    title: "Potsy: l'app di famiglia che tiene in vita le piante", about: "Potsy dice alla famiglia quando ogni pianta ha sete, avvisa di gelo e caldo e scopre cosa non va. Gratis, aperta a tutti, sui tuoi account.",
    other: "English", menu: { what: "Cosa fa", install: "Installa", update: "Novità", skip: "Vai a cosa fa", label: "In questa pagina", get: "Prendi Potsy" },
    get: "Prendi Potsy, è gratis", hint: "Scorri: la notte passa", touch: "Tocca una lapide e scopri cosa l'avrebbe salvata.", hero: ["Erano amate.", "Morte lo stesso."],
    allBack: "Sono tornate tutte, ed è mattina. Ora tocca alle tue.", saved: "Scorri: cosa le ha salvate",
    plants: {
      lemon: { name: "Limone", why: ["Una notte", "a −3°."], saved: "Un avviso alle tre del pomeriggio: lo porti dentro prima del gelo.", head: ["Stanotte −3°.", "Portalo dentro."], text: "Gelo e caldo forte arrivano con un avviso, quando sei ancora in tempo.", note: ["Stanotte −3°", "Porta dentro il limone"] },
      basil: { name: "Basilico", why: ["Acqua da mamma.", "E da papà.", "E ancora mamma."], saved: "Un tocco e lo sanno tutti: nessuno annaffia il basilico due volte.", head: ["L'ha già fatto papà.", "Lo sanno tutti."], text: "Un tocco e lo vede tutta la famiglia. Nessuno annaffia il basilico due volte.", note: ["Basilico: annaffiato", "Da papà, adesso"] },
      cactus: { name: "Cactus", why: ["Amato", "troppo."], saved: "Potsy te lo chiede solo quando il suo vaso è asciutto davvero.", head: ["Non ha sete.", "Posa quell'acqua."], text: "Potsy impara quanto ci mette ogni vaso ad asciugarsi, e chiede solo quando è ora.", note: ["Cactus: niente da fare", "Riguardalo tra 3 settimane"] },
      ficus: { name: "Ficus", why: ["Eravamo", "in Sardegna."], saved: "Dici quando parti, e Potsy ti dice chi non resiste.", head: ["Via due settimane.", "Tutte vive."], text: "Di' quando parti: Potsy ti dice chi non resiste, e cosa fare prima.", note: ["Prima di partire", "Annaffia il ficus venerdì sera"] },
    },
    can: "Annaffia lo stesso il cactus", day: { head: ["Sono tornate", "tutte."], text: "Quattro piante, un'app, tutta la famiglia." },
    today: { head: ["Ogni giorno", "ti chiede solo questo."], text: "Prova: tocca Annaffiata tre volte.", places: ["Balcone", "Sala"], said: (s) => `Fatto, in ${s} ${s === 1 ? "secondo" : "secondi"}.`, family: "Lo vede tutta la famiglia.", again: "Ricomincia", later: "Tra 3 settimane", label: "Potsy su un telefono" },
    more: [["Riconosce le piante", "da una foto"], ["Foglie gialle?", "Trova la causa"], ["Quando rinvasare,", "potare e seminare"], ["Cosa è velenoso", "per cani e gatti"], ["Funziona", "senza rete"], ["Tutti i tuoi dati", "in un solo file"], ["iPhone, Android", "e computer"], ["Parla", "15 lingue"]],
    yours: {
      head: ["E quella", "che hai perso tu?"], text: "Scrivi qui il suo nome. Non esce da questa pagina.", field: "Il suo nome", what: "Cosa è successo?",
      causes: [["Troppa acqua", "Potsy impara quanto ci mette ogni vaso ad asciugarsi, e chiede solo quando è ora. Nel dubbio dice: prima tocca la terra."], ["Poca acqua", "Un avviso al giorno, all'ora che scegli, e solo se qualcuna ha sete. La annaffia chi è in casa, e gli altri lo sanno."], ["Il freddo", "Un avviso nel pomeriggio, quando sei ancora in tempo a portarla dentro, e solo per le piante che soffrirebbero."], ["Mai saputo", "Tocchi quello che vedi: foglie gialle, punte secche, macchie. Potsy trova la causa e dice cosa fare."]],
      next: (name) => `Ricomincia con ${name}`, it: "una nuova",
    },
    install: {
      tag: "La tua",
      head: ["Ricomincia", "da un vaso."], with: "con {name}.", text: "Gratis, senza dare una carta. Gira sui tuoi account, quindi i dati della famiglia restano tuoi.", go: "Fai il fork su GitHub", need: "Servono un account GitHub e un account Cloudflare. Sono gratis tutti e due.",
      steps: [["Fai il fork su GitHub", "Un pulsante crea la tua copia."], ["Collegala a Cloudflare", "Scegli la tua copia, e dai questo comando di deploy. Costruisce Potsy e ti dà un indirizzo."], ["Aprila e invita", "Un link per ognuno della famiglia."]], open: "Apri Cloudflare", copy: "Copia", copied: "Copiato", guide: "Tutti i passi nel dettaglio",
    },
    update: { head: ["Nuova versione?", "Due clic."], text: "Te lo dice Potsy quando esce. Le tue piante restano come sono.", card: ["È uscito Potsy {next}", "Cosa c'è di nuovo e come aggiornare"], steps: ["Apri la tua copia su GitHub.", "Premi Sync fork, poi Update branch.", "Al resto pensa Cloudflare, in pochi minuti."], news: "Novità", versions: { "0.1.0": "La prima versione per tutti." } },
    last: { head: ["Questa", "lasciala vuota."], text: "Potsy dice alla famiglia quando ogni pianta ha sete." },
    foot: { by: "Creata da", star: "Metti una stella, se ti ha salvato una pianta", licence: "Licenza MIT", language: "English" },
  },
}
