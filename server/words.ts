// The messages speak the language of whoever gets them, with the same sentences as the app.
import type { Lang } from "../shared/langs.ts"
import de from "../src/words/de.ts"
import en from "../src/words/en.ts"
import es from "../src/words/es.ts"
import fr from "../src/words/fr.ts"
import it, { type Words } from "../src/words/it.ts"
import ja from "../src/words/ja.ts"
import ko from "../src/words/ko.ts"
import nl from "../src/words/nl.ts"
import pl from "../src/words/pl.ts"
import ptBR from "../src/words/pt-BR.ts"
import ru from "../src/words/ru.ts"
import tr from "../src/words/tr.ts"
import uk from "../src/words/uk.ts"
import zhHans from "../src/words/zh-Hans.ts"
import zhHant from "../src/words/zh-Hant.ts"

const WORDS: Record<Lang, Words> = { it, en, es, "pt-BR": ptBR, fr, de, nl, pl, tr, ru, uk, ja, ko, "zh-Hans": zhHans, "zh-Hant": zhHant }
export const wordsOf = (lang: Lang): Words => WORDS[lang] ?? en
