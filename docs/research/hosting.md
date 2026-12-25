# Free hosting for the houseplant app (checked 2026-12-25)

All from pages opened on 2026-12-25. Quotes are short fragments. "Page date" is the page's own last-modified date. Pages were mostly read through a summarising fetch tool; key phrases were re-checked against the raw HTML.

## Bottom line

- **Cloudflare Workers Free + D1** covers server, database and nightly job. Photos fit as D1 blobs with no card.
- **R2** needs a subscription checkout with a payment method, even inside the free tier.
- **Sign-in without email costs:** invitation link + passkey, or Cloudflare Access one-time PIN (but Zero Trust onboarding asks for payment details).
- **Own domain:** not needed for workers.dev, passkeys or Access; needed for Cloudflare email sending.
- **Llama 3.2 / Llama 4 vision:** licence excludes EU-domiciled individuals (end users of a product excepted). Pick another vision model.

## 1. Cloudflare Workers Free

| Item | Free value | Source (page date) | Quote |
|---|---|---|---|
| Requests | 100,000/day, reset 00:00 UTC | [limits](https://developers.cloudflare.com/workers/platform/limits/) (2026-12-22) | "100,000" |
| Over the request limit | Error 1027, or route "fail open" skips the Worker; no charge | same | "Error 1027" |
| CPU per request | 10 ms | same | "10 ms" |
| Cron Triggers | 5 per account, UTC, 10 ms CPU each run | same; [cron](https://developers.cloudflare.com/workers/configuration/cron-triggers/) | "10 ms" |
| Subrequests | 50 per request (1,000 to Cloudflare services) | limits | "50" |
| Static assets | requests free and unlimited; 20,000 files, 25 MiB each; uploaded at deploy | [pricing](https://developers.cloudflare.com/workers/platform/pricing/) (2026-12-21), limits, [assets](https://developers.cloudflare.com/workers/static-assets/) | "free and unlimited" |
| D1 databases | 10; 500 MB each; 5 GB total | [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) (2026-12-23) | "500 MB" |
| D1 max row / string / BLOB | 2,000,000 bytes | same | "2,000,000 bytes" |
| D1 Time Travel | 7 days | same | "7 days" |
| D1 rows | 5,000,000 read, 100,000 written per day; over it, queries error until 00:00 UTC | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) (2026-10-30) | "5 million" |
| D1 future | free plan promised to stay | [D1 FAQ](https://developers.cloudflare.com/d1/reference/faq/) | "will always include" |
| KV | 100,000 reads, 1,000 writes (different keys), 1 write/s per key, 1 GB, 25 MiB value | [KV limits](https://developers.cloudflare.com/kv/platform/limits/) (2026-10-30) | "1 GB" |
| Durable Objects | 100,000 req/day, 13,000 GB-s/day, SQLite backend only | pricing | "SQLite" |
| Queues | 10,000 operations/day, 24 h retention | pricing | "10,000" |
| Workflows | shares 100,000 req/day; 3,000 steps/day; 1 GB-month | pricing | "3,000" |
| Workers AI | 10,000 Neurons/day; then error (Free cannot pay overage) | [AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) (2026-12-23) | "10,000 Neurons per day" |
| Card for Workers/D1/KV | marketing page says none | [workers.cloudflare.com](https://workers.cloudflare.com/) | "no credit card required" |

**Vision models** (tagged "Vision: Yes" in the [Workers AI docs dump](https://developers.cloudflare.com/workers-ai/llms-full.txt)):

- Usable on Free (no paid-plan note found): `clairic`, `clairic-flash`, `clef`, `clef-flash`, `clef-omni`, `gemma-4-26b-a4b-it` ($0.10/M in, $0.30/M out), `llama-3.2-11b-vision-instruct`, `llama-4-scout`, `moondream3.1-9B-A2B` ($0.30 / $1.00), `qwen3.8-27b` ($0.45 / $3.20), `apertus-v1.5-8b`. All draw on the same 10,000 Neurons.
- Paid only: `deepseek-v4.1-flash` (two versions), `inkling-2-small`.
- EU: [Llama 3.2 use policy](https://raw.githubusercontent.com/meta-llama/llama-models/main/models/llama3_2/USE_POLICY.md) and [Llama 4 use policy](https://raw.githubusercontent.com/meta-llama/llama-models/main/models/llama4/USE_POLICY.md): multimodal rights "are not being granted to you" for EU-domiciled individuals and companies; end users of a product are excepted.
- How many photo identifications 10,000 Neurons buy: not computed, not tested. Plant-recognition quality: not tested.

## 2. R2 and where to keep 1-2 GB of photos

**R2 card:** yes in practice.
- R2 needs a subscription: "Complete the checkout flow" ([get started](https://developers.cloudflare.com/r2/get-started/)).
- "payment method is required to purchase" Cloudflare products ([billing profile](https://developers.cloudflare.com/billing/create-billing-profile/)); PayPal is listed besides cards ([billing policy](https://developers.cloudflare.com/billing/billing-policy/)).
- Activating R2/Zero Trust from CLI needs a billing profile with a "payment method on file" ([changelog](https://developers.cloudflare.com/changelog/post/2026-11-25-activate-pay-as-you-go-cli-mcp/), 2026-11-25).
- The [R2 product page](https://www.cloudflare.com/developer-platform/products/r2/) says "no credit card required": a generic banner that conflicts with the above. Not tried in a real account.
- Free tier: 10 GB-month, 1M class A, 10M class B ops, free egress, Standard storage only ([pricing](https://developers.cloudflare.com/r2/pricing/), 2026-12-15). Over it: billed, not blocked.

| No-card option | Holds 1-2 GB? | Catch | Source |
|---|---|---|---|
| D1 blobs | Yes: 5 GB total, but 500 MB per DB, so 3-5 photo DBs for 2 GB | row max 2 MB: compress on device; Time Travel only 7 days | [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) |
| KV | Only up to 1 GB | 1,000 writes/day | [KV limits](https://developers.cloudflare.com/kv/platform/limits/) |
| Static assets | Capacity yes (20,000 x 25 MiB) | only via redeploy, not a runtime upload store; public unless routed through the Worker (`run_worker_first`) | [assets](https://developers.cloudflare.com/workers/static-assets/) |
| Cloudflare Images Free | **No storage** | only transforms (5,000 unique/month, then error 9422); "access to storage in Images" is paid | [Images pricing](https://developers.cloudflare.com/images/pricing/) (2026-12-08) |
| Private GitHub repo | Fits under the 10 GB recommendation | recommended file max 1 MB; history keeps deleted photos; see section 4 | [repo limits](https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits) |

Arithmetic, not a source: at about 200 KB per photo, 2 GB is about 10,000 photos.

## 3. Sleeping, deletion, alternatives

No inactivity pause or deletion rule for D1 or KV was found in the pages read (not a written guarantee).

| Service | Inactivity rule | Storage (free) | Card | Scheduled jobs | Change in last 18 months | Sources |
|---|---|---|---|---|---|---|
| Cloudflare D1 | none found | 5 GB (500 MB/DB) | no (banner) | 5 crons | - | section 1 |
| Supabase | "paused after 1 week of inactivity"; restorable 1 year; 2 active projects | 500 MB DB, 1 GB files, 5 GB egress | not found | Cron exists; plan tier not stated | bought Turso (2026-10-02) | [pricing](https://supabase.com/pricing), [pausing](https://supabase.com/docs/guides/platform/free-project-pausing), [cron](https://supabase.com/docs/guides/cron) |
| Neon | compute sleeps after 5 min; no project pause for inactivity | 1 GB/project (20 GB total), 100 CU-h/project | "no credit card required" | not stated | not found | [pricing](https://neon.com/pricing) |
| Turso | CLI docs: archived "after 10 days of inactivity" (manual unarchive; docs page may be old) | 5 GB, 100 DBs, 500M reads, 10M writes/month, 1-day restore | "no credit card required" | not found | Supabase acquisition: "nothing changes" for users | [pricing](https://turso.tech/pricing), [unarchive](https://docs.turso.tech/cli/group/unarchive), [announcement](https://supabase.com/blog/supabase-is-acquiring-turso) |
| Firebase Spark | none found | Firestore 1 GiB, 50K reads, 20K writes, 20K deletes/day; **no Cloud Storage** | "No payment method needed" | no Cloud Functions (deploy needs Blaze) | Storage needs Blaze since 2026-02-03 | [pricing](https://firebase.google.com/pricing), [storage FAQ](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024), [functions](https://firebase.google.com/docs/functions/get-started) |
| Appwrite Cloud | paused after 7 days without **development** activity (app users do not count as stated); deleted after 90 days paused | 2 GB files, 750K executions, 5 GB bandwidth, 2 projects | not found | schedules every 60 min or more; stop while paused | pausing added 2026-02-20; deletion 2026-06-29 | [pricing](https://appwrite.io/pricing.md), [pause](https://appwrite.io/changelog/entry/2026-02-20-1), [deletion](https://appwrite.io/changelog/entry/2026-06-29) |
| PocketHost | - | **no free tier listed**: $9.99/instance/month, $59.99/year | - | - | pricing changed | [pricing](https://pockethost.io/pricing) |
| Deno Deploy | **being shut down** (banner: April 2027; blog: six months from 2026-10-09) | KV 1 GiB; 1M requests/month | not confirmed | `Deno.cron` | sunset announced | [pricing](https://deno.com/deploy/pricing), [announcement](https://deno.com/blog/cloudflare) |
| Oracle Always Free | idle VM reclaimed (7 days with p95 CPU <20%, network <20%, A1 memory <20%); account idle 30+ days may be terminated | 200 GB block, 20 GB object | **yes**, credit/debit card | own VM: cron | A1 halved to 2 OCPU/12 GB (InfoQ: 2026-06-15, unannounced) | [resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), [FAQ](https://www.oracle.com/cloud/free/faq/), [InfoQ](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/) |

## 4. GitHub repository as database or backup

| Fact | Value | Source |
|---|---|---|
| REST limit | 5,000/h per user; App installation 5,000/h (up to 12,500) | [rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) |
| Content creation | about 80/min, 500/h | same |
| Contents API | full features up to 1 MB; 1-100 MB raw/object only; over 100 MB unsupported | [contents](https://docs.github.com/en/rest/repos/contents) |
| Parallel writes | "concurrent requests will conflict" (409 listed): write serially, retry with fresh SHA | same |
| Repo limits | `.git` 10 GB recommended; file 1 MB recommended, 100 MB hard; push 2 GB; about 6 pushes/min | [repo limits](https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits) |
| Terms | no explicit ban on data storage found; "significantly excessive" use can be throttled or suspended (section 9); abusive API use can be suspended (ToS section H) | [AUP](https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies), [ToS](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service) |
| CDN | Actions and Codespaces must not be used as a CDN | [additional terms](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features) |
| Backups | "Git is not designed to serve as a backup tool" (said in the large-files page) | [large files](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github) |
| 60-day rule | scheduled workflows disabled in a **public** repo after "no repository activity ... 60 days"; private not mentioned. A Worker cron avoids it | [workflows](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows) |
| Tokens | fine-grained PAT can be non-expiring (default 30 days); App installation token lasts 1 hour | [PAT](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens), [App token](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app) |

**Verdict (judgement):** poor as the live database (serial writes, hourly caps). Reasonable as a second, off-Cloudflare nightly text export (one commit a night) from a Worker cron to a private repo. Watch the 10 ms CPU limit on large exports. Photos in git only grow.

## 5. Sign-in, email, domain

| Fact | Detail | Source |
|---|---|---|
| Access free | 50 users, $0; logs 24 h | [plans](https://www.cloudflare.com/plans/zero-trust-services/) |
| Access card | Free plan still asks payment details: "you will not be charged" | [setup](https://developers.cloudflare.com/cloudflare-one/setup/) |
| Access on workers.dev | works without own domain | [Workers + Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) (2026-11-02) |
| One-time PIN | emailed by Cloudflare to allowed addresses; expires in 10 min | [OTP](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/) |
| Email from a Worker, Free | "verified destination addresses only" (enough for 3 verified family addresses) | [email pricing](https://developers.cloudflare.com/email-service/platform/pricing/) (2026-11-24), [limits](https://developers.cloudflare.com/email-service/platform/limits/) |
| Email needs domain | "You must be using Cloudflare DNS": own domain (domain registration costs money) | [send emails](https://developers.cloudflare.com/email-service/get-started/send-emails/) |
| workers.dev and passkeys | `workers.dev` is on the Public Suffix List, so RP ID = your full `name.account.workers.dev` host | [PSL](https://publicsuffix.org/list/public_suffix_list.dat), [RP ID](https://web.dev/articles/webauthn-rp-id) |
| Passkey OS support | iOS 16+, Android 9+ (installed web apps not mentioned) | [passkeys.dev](https://passkeys.dev/device-support/) (2026-09-21) |
| iPhone web push | iOS 16.4+, only for Home Screen web apps, permission on a tap, no Apple developer account | [WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) (2023-02-16) |

**Judgement, not sourced:**
- Invitation links need no service: single-use random token with expiry, stored hashed in D1, shared over any chat; opening it registers a passkey.
- Passkeys are bound to the hostname: renaming the Worker or moving to an own domain later means re-enrolling.
- Web push needs HTTPS and a service worker, so workers.dev should work; not confirmed by a page.

## Not confirmed

- Passkeys inside an installed (Home Screen) web app on iPhone and Android: no official page found. Test on the real phones.
- Web push on a workers.dev host: no explicit statement.
- R2 and Zero Trust card prompt: from docs, not tried in an account. Whether a PayPal-only profile is accepted for R2: not tested.
- Card requirement for Supabase, Appwrite, Deno free plans.
- Whether Turso still archives free databases today.
- A written "never deleted when idle" promise for D1/KV.
- Whether the 60-day workflow rule applies to private repos.
