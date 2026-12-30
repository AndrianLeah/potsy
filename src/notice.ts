/** What comes with a message, for the worker: which it is, and what can be answered from it. */
export interface Data { /** Which one it is about; a message of before several families says none, and the server takes that for the first. */ family?: string; tag?: string; count?: number; sent?: number; plants?: string[]; all?: string; later?: string }
interface Said { title?: string; body?: string | null; lang?: string; data?: Data | null }
/** A message as it reaches the worker: Android gives the text, an iPhone a notification it has already read. */
export interface Arrived { data: { json(): unknown } | null; notification?: Said | null }

/** What to show. Never nothing: phones take reminders away from an app that stays silent. */
export function noticeOf(e: Arrived): { title: string; count: number | undefined; options: NotificationOptions & { renotify: boolean; actions: { action: string; title: string }[] } } {
  let said: Said | null | undefined = e.notification
  try { said ??= (e.data?.json() as { notification?: Said } | null)?.notification } catch { /* not ours: the plain one below */ }
  const { tag = "day", count, all, later } = said?.data ?? {}
  return {
    title: said?.title || "Potsy", count,
    // the same tag: one of each kind at a time on the phone; renotify: it makes itself heard even if yesterday's is still there
    options: {
      body: said?.body ?? "", lang: said?.lang ?? "", tag, renotify: true, icon: "/icons/192.png", data: said?.data ?? null,
      actions: [["all", all], ["later", later]].flatMap(([action, title]) => (title ? [{ action: action!, title }] : [])),
    },
  }
}
