/** The form of a word that goes with a number, by the language's own rules. Languages with two forms need only `one` and `few`. */
export function forms(lang: string) {
  const rules = new Intl.PluralRules(lang)
  return (n: number, one: string, few: string, many = few) => { const r = rules.select(n); return r === "one" ? one : r === "few" ? few : many }
}
