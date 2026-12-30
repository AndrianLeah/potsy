// What the phone and the server call the things of one family.
/** The family of the setup code. Whoever names none means this one: every app of before there were several. */
export const FIRST = "home"
/** What is kept or shown once for each family. The first one goes on under the names of before, so nothing has to move on the phones. At most 24 characters of the others: a message's topic takes 32 in all. */
export const ownName = (what: string, family: string): string => (family === FIRST ? what : `${what}-${family.replaceAll("-", "").slice(0, 24)}`)
