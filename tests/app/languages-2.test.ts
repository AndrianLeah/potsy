import { LANGS } from "../../shared/langs.ts"
import { everyScreen } from "./every.ts"

everyScreen(LANGS.filter((_, i) => i % 2 === 1))
