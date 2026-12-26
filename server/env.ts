export interface Env {
  DB: D1Database
  PHOTOS: D1Database
  ASSETS: Fetcher
  /** Typed once by the owner to create the home. */
  SETUP_CODE: string
  /** Pl@ntNet's, typed by the owner. Without it the names are searched or written by hand. */
  PLANTNET_KEY?: string
  /** Where the nightly copy goes, "owner/name", and the key that opens only that repository. Without them there is none. */
  COPY_REPO?: string
  COPY_KEY?: string
  VAPID_PUBLIC: string
  VAPID_PRIVATE: string
}
