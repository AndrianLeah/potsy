import { env } from "cloudflare:workers"
import { expect, test } from "vitest"
import { every } from "../../server/families.ts"
import { learn, listen, unsaid } from "./guard.ts"

test("every table with a family is known, also one that is made tomorrow", async () => {
  await env.DB.prepare("CREATE TABLE tomorrow (id TEXT, home TEXT)").run()
  await learn(env.DB, env.PHOTOS)
  expect(unsaid("SELECT id FROM tomorrow")).toHaveLength(1)
  for (const t of ["home", "member", "place", "plant", "answer", "invite", "told", "weather", "warning", "photo"]) expect([t, unsaid(`DELETE FROM ${t}`).length]).toEqual([t, 1])
  expect(unsaid("DELETE FROM session")).toEqual([])
})

test("a statement has to say its family for every table it reads or writes", () => {
  for (const good of [
    "SELECT id FROM plant WHERE home = ? AND removed = 0",
    "UPDATE home SET rev = (SELECT rev FROM counter), town = ? WHERE id = ?",
    "SELECT a.kind FROM plant p JOIN answer a ON a.plant = p.id AND a.home = p.home WHERE p.home = ?",
    "INSERT INTO answer (home, id, rev) SELECT ?, ?, (SELECT rev FROM counter) WHERE EXISTS (SELECT 1 FROM plant WHERE id = ? AND home = ?)",
    "DELETE FROM session WHERE hash = ?",
    "SELECT 'FROM plant' AS text FROM counter",
  ]) expect([good, unsaid(good)]).toEqual([good, []])

  for (const bad of [
    "SELECT id FROM plant WHERE removed = 0",
    "UPDATE home SET hardness = ?",
    "UPDATE home SET rev = (SELECT rev FROM counter WHERE id = ?), hardness = ?",
    "DELETE FROM photo WHERE id = ?",
    "SELECT a.kind FROM plant p JOIN answer a ON a.plant = p.id WHERE p.home = ?",
    "INSERT INTO answer (id, rev) VALUES (?, ?)",
    "INSERT INTO answer (home, id) SELECT ?, ? WHERE EXISTS (SELECT 1 FROM plant WHERE id = ?)",
    "SELECT id FROM place WHERE home = ? UNION SELECT id FROM plant",
  ]) expect([bad, unsaid(bad).length]).toEqual([bad, 1])
})

test("what the tests ask themselves is not heard", async () => {
  const heard: string[] = [], stop = listen(env.DB, (sql) => heard.push(sql))
  await env.DB.prepare("SELECT id FROM plant").all()
  stop()
  expect(heard).toEqual([])
})

test("a statement that is about all families says why, for each of its parts", () => {
  expect(unsaid(`SELECT id FROM plant ${every("the copy of the night")}`)).toEqual([])
  expect(unsaid(`SELECT id FROM plant WHERE place IN (SELECT id FROM place) ${every("the copy of the night")}`)).toEqual(["SELECT id FROM place"])
  expect(unsaid(`SELECT id FROM plant ${every("")}`)).toHaveLength(1)
})
