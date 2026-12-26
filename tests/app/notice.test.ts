import { expect, test } from "vitest"
import { noticeOf } from "../../src/notice.ts"

const data = { count: 2, sent: 5, tag: "day", plants: ["a", "b"], all: "Tutte annaffiate", later: "Più tardi" }
const said = { title: "2 piante da controllare", body: "Basilico e Menta", lang: "it", data }
const shown = { title: said.title, count: 2, options: { body: said.body, lang: "it", tag: "day", renotify: true, icon: "/icons/192.png", data, actions: [{ action: "all", title: "Tutte annaffiate" }, { action: "later", title: "Più tardi" }] } }

test("a message reads the same as plain text and in Apple's form", () => {
  expect(noticeOf({ data: { json: () => ({ web_push: 8030, notification: said }) } })).toEqual(shown)
  expect(noticeOf({ data: null, notification: said })).toEqual(shown)
})
test("a message that cannot be read still shows something: a phone takes reminders away from an app that stays silent", () => {
  const plain = { title: "Potsy", count: undefined, options: { tag: "day", actions: [] } }
  expect(noticeOf({ data: { json: () => { throw new Error("not JSON") } } })).toMatchObject(plain)
  expect(noticeOf({ data: { json: () => null } })).toMatchObject(plain)
  expect(noticeOf({ data: null })).toMatchObject(plain)
})
test("a warning of frost has a place of its own, nothing to answer, and leaves the number on the icon", () => {
  const frost = { title: "Stanotte 1 °C", body: "Porta dentro o copri: Basilico", lang: "it", data: { tag: "weather", sent: 5 } }
  expect(noticeOf({ data: null, notification: frost })).toMatchObject({ count: undefined, options: { tag: "weather", actions: [] } })
})
