# Magical Housee — developer handover

Source revision `cc36ba1` (private staging repository). This is the latest full web application, server APIs, database schema/migrations, Android Trusted Web Activity wrapper, app artwork/audio and Play Store assets. It is a staging revision. Active production at magicalhousee.com is managed separately.

## Run locally

1. Install Node.js 22.13+ (Node 24 is also supported), npm and Git. Extract the entire archive, then open a terminal in the extracted folder.
2. Run `npm ci` or `npm run install:ci`.
3. Run `npm run build`, `npx tsc --noEmit` and `npm run lint`.
4. Run `npm run dev` for local development or `npm start` for the built local Worker. The commands print the local URL. Guest practice mode works without an account. Multiplayer requires the separately configured Supabase authentication and D1 bindings.

## Source map

- `app/` — player UI, admin UI, game engine, API routes, authentication and ticket validation.
- `public/` — app icons, artwork, avatars, audio, caller clips, web manifest, service worker.
- `db/`, `drizzle/` — database definition and migrations.
- `scripts/` — builds, regression tests and staging deployment preparation.
- `worker/`, `functions/` — Cloudflare Worker configuration and optional Pages gateway.
- `android/` — Android Studio/Gradle source for the web app wrapper.
- `android-handover/`, `play-store/` — public configuration templates, Android handover and store assets.

## Hosting and database configuration

The verified isolated staging deployment uses Cloudflare Workers, D1 SQLite and Supabase Auth. The GitHub staging repository is connected to a separate Worker. The source contains the existing staging deployment's non-secret configuration; for an independent developer environment create a new D1 database and a separate Supabase project, then replace the staging Worker name, D1 ID and Supabase project values with your own. The deployment preparation script has an explicit staging binding check; update it only to match your independently approved test database. Apply the SQL files under `drizzle/` in numerical order to an empty database. Avoid any production data or domain changes.

Configure the runtime in Cloudflare Worker Settings > Variables and Secrets:

- `DB`: your own D1 binding.
- `SUPABASE_URL`: your Supabase project HTTPS URL.
- `SUPABASE_PUBLISHABLE_KEY`: public browser key from that same project.
- `SUPABASE_PLAYER_AUTH_ENABLED=true`.
- `TRUST_SITES_IDENTITY_HEADERS=false` outside the managed Sites environment.
- `PLAYER_CONTACT_ENCRYPTION_KEY`: fresh private 32-byte Base64 key for a new empty database, set as an encrypted runtime secret. For existing encrypted data the owner must retain the matching key.
- `FACEBOOK_LOGIN_ENABLED=false` unless configured and tested.
- `STAGING_EMAIL_AUTH_ENABLED=false` unless explicitly configuring the existing isolated test-account flow. Its source is restricted to the original staging Supabase project and two test accounts. For your own environment use Google OAuth, configured in your own Supabase Auth provider and allowed redirect URLs. Private OAuth credentials stay in the provider dashboard.

Git-connected Worker build: `npm run build && node scripts/prepare-staging-worker.mjs`; deploy command: `npx wrangler deploy --config dist/server/wrangler.json`. Before deployment verify the script and bindings point only to the intended separate environment. This archive does not transfer ownership or give access to the user's Cloudflare, GitHub, Supabase, live domain or public staging player accounts. The owner can grant appropriate scoped access separately.

## Android build

Open `android/` in Android Studio using JDK 17 and Android SDK platform 36. Review `android/README.md`, `android-handover/WEB_TO_APK_SPEC.md` and `play-store/STORE_LISTING.md`. Run `gradlew.bat bundleRelease` on Windows or `./gradlew bundleRelease` on macOS/Linux. The publisher must use their own protected upload key and correctly configure Digital Asset Links, package identity and signing before distribution. The wrapper currently targets magicalhousee.com; change its test URL to an approved staging site for device testing.

## Verification status

At revision cc36ba1, TypeScript and application build passed, ESLint reported 0 errors, 0 warnings and 0 suppressed findings across 162 files. Local regression fixtures passed with 100 and 1,000 concurrent event joins and duplicate Event Pass debit protection. A previous hosted staging revision successfully completed an authenticated two-player round and froze recall on the submitted number on both sessions. Final hosted regression testing on cc36ba1 and hosted large-event testing were still pending at packaging time. No production data or DNS was modified during staging work.

## Private items excluded

No database exports, login credentials, production API secrets, contact encryption keys, Android signing keys, `.env` files with real secrets, installed dependencies, Git history or build output are included. Use `.env.example` and `worker/.dev.vars.example` as templates. The source includes the known publishable staging key, which is a public client identifier, not a secret. Keep the archive private and share it only with your intended developer.
