export interface Env {
  DB: D1Database
  PHOTOS: D1Database
  ASSETS: Fetcher
  /** Typed once by the owner to create the home. */
  SETUP_CODE: string
  VAPID_PUBLIC: string
  VAPID_PRIVATE: string
}
