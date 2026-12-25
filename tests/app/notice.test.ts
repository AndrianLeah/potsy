import { expect, test } from "vitest"
import { noticeOf } from "../../src/notice.ts"

const said = { title: "Un'occhiata alle piante?", body: "L'ora che hai scelto: 18:30", lang: "it", data: { count: 3, sent: 5 } }
const shown = { title: said.title, count: 3, options: { body: said.body, lang: "it", tag: "day", renotify: true, icon: "/icons/192.png", data: { count: 3, sent: 5 } } }

test("a message reads the same as plain text and in Apple's form", () => {
  expect(noticeOf({ data: { json: () => ({ web_push: 8030, notification: said }) } })).toEqual(shown)
  expect(noticeOf({ data: null, notification: said })).toEqual(shown)
})
test("a message that cannot be read still shows something: a phone takes reminders away from an app that stays silent", () => {
  const plain = { title: "Vasetto", count: 0 }
  expect(noticeOf({ data: { json: () => { throw new Error("not JSON") } } })).toMatchObject(plain)
  expect(noticeOf({ data: { json: () => null } })).toMatchObject(plain)
  expect(noticeOf({ data: null })).toMatchObject(plain)
})
