/** Which Potsy this is, "1.2.0": the version in package.json. */
declare const __MINE__: string
/** Kew's list in small files: their folder, the first genus of each, and the family of the genera of the common plants. Filled in by vite.config.ts. */
declare const __SPECIES__: { at: string; first: string[]; kin: Record<string, string> }
