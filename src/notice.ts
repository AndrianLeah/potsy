interface Said { title?: string; body?: string | null; lang?: string; data?: { count?: number; sent?: number } | null }
/** A message as it reaches the worker: Android gives the text, an iPhone a notification it has already read. */
export interface Arrived { data: { json(): unknown } | null; notification?: Said | null }

/** What to show. Never nothing: phones take reminders away from an app that stays silent. */
export function noticeOf(e: Arrived): { title: string; count: number; options: NotificationOptions & { renotify: boolean } } {
  let said: Said | null | undefined = e.notification
  try { said ??= (e.data?.json() as { notification?: Said } | null)?.notification } catch { /* not ours: the plain one below */ }
  return {
    title: said?.title || "Vasetto", count: said?.data?.count ?? 0,
    // the same tag: one reminder at a time on the phone; renotify: it makes itself heard even if yesterday's is still there
    options: { body: said?.body ?? "", lang: said?.lang ?? "", tag: "day", renotify: true, icon: "/icons/192.png", data: said?.data ?? null },
  }
}
