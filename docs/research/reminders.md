# Reminders and offline use: installed web app vs native (checked 2026-12-25)

All facts from pages opened on 2026-12-25. "BCD" = MDN browser-compat-data 8.1.14 (2026-12-17), https://unpkg.com/@mdn/browser-compat-data/data.json.

## Bottom line

- A closed web app cannot reliably fire its own reminder on iPhone or Android: **a server must push** (confirmed).
- Web push works on both, free: Cloudflare Workers Free + a WebCrypto library. No Apple Developer Program needed.
- Android only: a Capacitor APK gives true offline local notifications at no cost (ADB or a free limited-distribution account).
- iPhone: no free durable native route (7-day signing, or 99 USD/year).

## 1. iPhone / iPad

Current version: **iOS 27.3.1, 21 Dec 2026** (iPadOS 26.7.5 for older iPads). https://support.apple.com/en-us/100100

| Topic | Fact | Quote | Source |
|---|---|---|---|
| Web push | iOS 16.4+, Home Screen web apps only | "Notifications are supported in web apps saved to the home screen." | BCD api.PushManager |
| Permission | Only from a tap | "in response to direct user interaction" (2023-02-16) | https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ |
| No silent push | A push not shown loses the permission | "If you don't, Safari revokes the push notification permission" | https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers |
| Cost | No Apple program needed | "You don't need to join the Apple Developer Program" | same |
| Declarative Web Push | iOS/iPadOS 18.4+. No service worker needed to show the notification, no silent-push penalty, can set the badge | "there is no penalty for service workers failing to display" (2025-03-27) | https://webkit.org/blog/16535/meet-declarative-web-push/ |
| Declarative and ITP | Removing the service worker does not drop the subscription | "will not affect the associated push subscription" | same |
| Badges | Badging API 16.4+, Home Screen apps; user can disable in Notification settings | "Home Screen web apps on iOS and iPadOS 16.4 now support" | https://webkit.org/blog/13878/... |
| Focus | Integrates with Focus | "integrate with Focus" | same |
| Time Sensitive | **Not found** for web apps. Native `timeSensitive` level exists; Apple's web push page lists only TTL, Topic, Urgency; Safari 27 notes show nothing | "breaks through system notification controls" (native) | https://developer.apple.com/documentation/usernotifications/unnotificationinterruptionlevel/timesensitive |
| Safari 27.x | No new push feature found in 27.0 to 27.3 notes (keyword search of the notes) | | https://developer.apple.com/documentation/safari-release-notes/safari-27-release-notes , .../safari-27_3-release-notes |

**Reliability** (WebKit's tracker, status read via its REST API):

| Bug | Status | Summary title |
|---|---|---|
| https://bugs.webkit.org/show_bug.cgi?id=273063 | NEW (last change 2024-07-30) | "webPush subscription becomes invalid for few users" |
| https://bugs.webkit.org/show_bug.cgi?id=268797 | NEW (last change 2026-12-09) | "notificationclick events in serviceworkers not firing" |

No rate or statistics on dropped subscriptions: **not found**. Design answer: check and re-register the subscription at every launch, delete on 404/410, use the declarative format.

**EU / Italy:** the 2024 removal of Home Screen web apps was reversed: Apple "will continue to offer the existing Home Screen web apps capability in the EU" (https://digital-markets-act.ec.europa.eu/citizens-and-whistleblower-portal/eu-citizens-qa_en). A 2026 change for web apps: not found.

**Install**
- No install prompt: `beforeinstallprompt` unsupported in Safari iOS (BCD). Share > Add to Home Screen.
- iOS 26+: "every website added to the Home Screen opens as a web app" by default; user can switch off "Open as Web App" (2025-09-15). https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
- Third-party iOS browsers may offer Add to Home Screen since 16.4 (https://webkit.org/blog/13878/...).

**Storage**
- Safari tabs: 7-day cap on script-written data: "after seven days of Safari use without user interaction" (2020-03-24).
- Home Screen apps are not subject to Safari's counter: "have their own counter of days of use". https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/
- Quota about 60% of disk per origin, same as browser; eviction on overall quota, storage pressure, inactivity (2023-08-10). https://webkit.org/blog/14403/updates-to-storage-policy/
- `navigator.storage.persist()` 15.2+ (BCD); granted by heuristics, being a Home Screen app is one (same WebKit page).
- So: data is not wiped by the 7-day rule if the app is used, but keep the server as the source of truth.

**Background APIs** (BCD)

| API | Safari iOS | Chrome Android | Samsung Internet |
|---|---|---|---|
| Background Sync | no | 49 | 5.0 |
| Periodic Background Sync | no | 80 | 13.0 |
| Notification Triggers | no (not in BCD) | not launched | not found |
| Badging (`setAppBadge`) | 16.4 (Home Screen) | no | no |
| Install prompt event | no | 44 | 5.0 |
| Declarative (`window.pushManager`) | 18.4 | no | no |

**Camera and passkeys**
- `<input capture>` iOS 10+, `getUserMedia` iOS 11+ (BCD).
- Open bug: live camera permission is asked again at every launch of a Home Screen app: https://bugs.webkit.org/show_bug.cgi?id=327237 (NEW, 2026-12-21). `<input type=file capture>` is the simpler route for plant photos (inference, untested).
- Passkeys: WebAuthn in Safari iOS 13+ (BCD). An official statement specific to Home Screen apps: **not found**; test on a device.

## 2. Android (Chrome, Samsung Internet)

| Topic | Fact | Source |
|---|---|---|
| Push when closed | "wake up the appropriate Android app... regardless of whether the app is closed" | https://web.dev/articles/push-notifications-faq |
| TTL | Required; seconds kept by the push service; 0 = now or dropped | https://web.dev/articles/push-notifications-web-push-protocol |
| Urgency | very-low, low, normal (default), high; used to save battery, "waking up for important messages when battery is low" | same |
| Doze (FCM) | Normal priority "may be delayed... until the device exits doze"; high is delivered immediately | https://firebase.google.com/docs/cloud-messaging/android-message-priority |
| Doze for web push | Use `Urgency: high` for reminders. An official Chrome statement mapping Urgency to FCM priority: **not found** | |
| Apple also | "To attempt to deliver the notification immediately, specify high"; TTL storage 30 days or fewer | Apple web push page above |
| Samsung battery saving | Third-party: Samsung puts apps to sleep and alarms stop; web push delay figures not found | https://dontkillmyapp.com/samsung |
| Permission revocation | Chrome removes permission only for low-engagement, high-volume sites; "does not revoke notifications for any installed web apps" | https://blog.google/chromium/automatic-notification-permission/ |
| Install prompt | Needs HTTPS, manifest (name, 192+512 icons, start_url, display), one tap and 30 s of viewing | https://web.dev/articles/install-criteria |
| WebAPK | Chrome on GMS devices; Samsung Internet only on Samsung devices; else a shortcut | https://web.dev/learn/pwa/installation |
| Periodic sync | Installed apps only, frequency set by engagement; "timing of synchronizations are not controlled by developers" | https://developer.chrome.com/docs/capabilities/periodic-background-sync |
| Notification Triggers / `showTrigger` | Origin trial complete, "Launch Not started" (page last updated 2019-10-24; Chrome Status entry last updated 2022-09-13) | https://developer.chrome.com/docs/web-platform/notification-triggers , https://chromestatus.com/api/v0/features/5133150283890688 |

## 3. Verdict: "a closed web app cannot schedule its own notification"

**True on both, end of 2026.** iOS has none of the three background APIs. Chrome never launched Notification Triggers; Periodic Background Sync exists but its timing is not controllable, so it is not a reminder clock. A server must push (or use a calendar app's alarms, section 6).

Offline otherwise works in both: a service worker can cache the app and data can live in IndexedDB; only the reminder needs the network (at delivery time).

## 4. Native routes and cost

| Route | Cost and limit | Quote | Source |
|---|---|---|---|
| Apple free account | Profiles last 7 days; 3 devices, 3 apps per device, 10 App IDs | "will expire 7 days from issuance" | https://developer.apple.com/support/compare-memberships/ |
| Apple Developer Program | 99 USD per year | "99 USD per membership year" | https://developer.apple.com/programs/whats-included/ |
| TestFlight (paid program) | Each build 90 days | "test a build for up to 90 days" | https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/ |
| Google Play | 25 USD once | "US$25 one-time registration fee" | https://support.google.com/googleplay/android-developer/answer/6112435 |
| Play personal accounts | Closed test, 12 testers for 14 days, before production | "minimum of 12 testers" | https://support.google.com/googleplay/android-developer/answer/14151465 |

**Android developer verification**
- Enforced since 30 Sep 2026 in Brazil, Indonesia, Singapore, Thailand (participating stores). "Our global rollout will begin in January 2027" (seven distributors: Play, Galaxy Store, Honor, Oppo, Xiaomi, Transsion, Vivo); coverage of all sources and countries "over several months" (2026-11-19). https://developer.android.com/blog/posts/android-developer-verification-2027
- Italy/Europe specific date: **not found**.
- Limited distribution account: free, no government ID, **up to 50 devices**; needs Google account, 2-step verification, Google payments profile; each device authorised by a code/QR. https://support.google.com/android-developer-console/answer/17131204 (older pages say 20).
- ADB: "Apps installed using ADB won't require verification." Unregistered APKs also installable through a one-time "advanced flow". https://developer.android.com/developer-verification/guides/faq

**Capacitor**
- Current major **9** (@capacitor/core 9.2.1): https://registry.npmjs.org/@capacitor/core/latest
- Needs Node 24+, Android Studio 2026.1.4+ (Xcode 27 for iOS): https://capacitorjs.com/docs/getting-started/environment-setup ; minSdk 26, targetSdk 37: https://capacitorjs.com/docs/updating/9-0
- Wrapping Vue 3: install core + CLI, `npx cap init`, webDir = build folder, `npx cap add android`, `npx cap sync`. https://capacitorjs.com/docs/getting-started
- Local Notifications (https://capacitorjs.com/docs/apis/local-notifications): schedules on the device, offline.
  - Android 12+: "won't be exact unless this permission is added" (SCHEDULE_EXACT_ALARM, user can revoke). USE_EXACT_ALARM is auto-granted but limited to alarm/calendar-type uses under Play policy (https://developer.android.com/develop/background-work/services/alarms). Plant care does not need exact times.
  - Doze: use `allowWhileIdle: true` (max once per 9 min per app). Repeating schedules are "best-effort in Doze": schedule individual dates.

**Would an Android wrap give true offline reminders for free? Yes**, with ADB or a limited-distribution account. Catches: rebuild and reinstall to update; reminders are scheduled per device, so a change made by one person reaches another phone only when that app next opens (or via push); battery managers (Samsung) can interfere. Whether web push works inside the Capacitor WebView was not checked.

## 5. Web push from a Cloudflare Worker

Free plan: 100,000 requests/day, **10 ms CPU** per request and per Cron Trigger, 50 subrequests, 5 cron triggers. "Waiting on network requests... does not count toward CPU time." https://developers.cloudflare.com/workers/platform/limits/

| Library (npm registry) | Latest | Published | Downloads, week to 12-24 |
|---|---|---|---|
| @block65/webcrypto-web-push (MIT) | 2.0.0 | 2026-09-03 | 704,550 |
| @pushforge/builder (MIT) | 2.0.5 | 2026-04-23 | 131,882 |
| @mmmike/web-push (MIT) | 1.5.1 | 2026-12-25 | 19,671 |
| web-push (Node original) | 4.0.0 | 2026-11-06 | 14,956,210 |

URLs: https://registry.npmjs.org/@block65/webcrypto-web-push (etc.). block65 says it is "compatible with Node, Cloudflare Workers, Bun and Deno", with a Workers example and e2e tests against real push services: https://github.com/block65/webcrypto-web-push . web-push 4.0.0 on Workers: not checked.

**CPU:** no published Workers figure found. Local measurement (not workerd): the WebCrypto operations of one push (ECDH keygen + derive, 3 HKDF, AES-GCM 512 B, ECDSA sign) took **about 0.7 ms CPU** (Node 22.21.1, Ryzen 5 7600, 500 iterations). So 3 to 6 devices fit in 10 ms with probably little margin at 6 to 10; measure in the real Worker. Ways to stay under: reuse the VAPID JWT per push origin (Apple: refresh at most hourly, expiry at most 1 day), one digest notification per device, split sends over cron runs.

Apple endpoint needs: VAPID `sub` a URL or `mailto:`, payload up to 4 KB, outbound access to `*.push.apple.com` (Apple page above).

## 6. Fallbacks

### ICS subscription

| | Apple Calendar | Google Calendar |
|---|---|---|
| Refresh | User-chosen on Mac (Auto-refresh menu) https://support.apple.com/guide/calendar/refresh-calendars-icl1024/mac ; iPhone interval for subscriptions: **not found** officially | No official interval found; reported 12 to 24 h, no manual refresh (third party) https://github.com/MatyasMayer/Chronos/issues/55 |
| Alarms in the feed | iPhone has an "Event Alerts" on/off per subscribed calendar https://support.apple.com/guide/iphone/iph3d1110d4/ios ; Mac has "Ignore alerts" https://support.apple.com/guide/calendar/manage-notifications-icl624fd1912/mac . That VALARM in a subscribed feed fires on iPhone: **not confirmed** | Reported: "alarms are dropped there too" (third party, unverified) same GitHub issue |

Treat ICS as a visible agenda, not the alarm, until tested on real devices.

### Other free channels

| Channel | Needs | Limits | Source |
|---|---|---|---|
| Telegram bot | Each person installs Telegram and messages the bot first; Worker + cron sends | "Bots can't start conversations with users"; free, about 1 msg/s per chat, 30/s broadcast | https://core.telegram.org/bots , https://core.telegram.org/bots/faq |
| ntfy.sh | ntfy app on each phone, subscribed topic (topic name acts as password) | 250 messages/day; scheduled delivery up to 3 days ahead | https://docs.ntfy.sh/publish/ |
| Email, Cloudflare | Domain on Cloudflare (Email Routing), verified destination addresses | Free to verified addresses | https://developers.cloudflare.com/email-service/platform/pricing/ |
| Email, Resend | Account; verified domain | 100/day, 3,000/month | https://resend.com/docs/knowledge-base/account-quotas-and-limits |

The Workers-side cron is itself the scheduler for all of these. ntfy's 3-day delayed delivery could bridge a server outage, not replace it.

## Seen on real phones and services

| When | What | Outcome |
|---|---|---|
| 2026-12-26 | The 18:30 reminder on an iPhone, app on the Home Screen | It seems to have arrived (the owner's words; the minute was not noted) |
| 2026-12-26 | The same reminder on the Android phone | The phone is registered and the server counts that evening as done for it; whether it was shown is not known. To look at again on the next one |
| 2026-12-26 | Our own message through Google's real service to a computer's Chrome, with throwaway keys and made-up plants | Accepted, and shown after 0.3 s |
| 2026-12-26 | The same, in the first seconds after registering | In 2 of 4 tries Google answered "gone" (410), then "sent", and back again, for up to about 6 s. So a phone is not forgotten for this in its first hour (`server/clock.ts`) |
| 2026-12-26 | The Android phone stood in the server with five addresses | Two parts of the app, or two of its windows, that register at the same moment get two addresses, and only the last one works (seen again in a computer's Chrome). Now the app registers once at a time and the server keeps one address for each device |

On Android a reminder also leaves the phone by itself: when the app is opened and nothing is left to do, for example because someone else has answered.

## Not confirmed (test on devices)

- Time Sensitive / Focus break-through for web push.
- Real-world miss rate of iOS web push; delay on the family's Android phones under battery saving.
- Passkeys inside an iOS Home Screen app.
- ICS alarms firing from a subscribed feed (both calendars); refresh intervals.
- Actual Worker CPU per push; that of a run with nothing to send is in [README.md](README.md).
- Date when developer verification applies to every install source in Italy.
