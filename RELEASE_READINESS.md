# Magical Housee: Play Store and one-million-account readiness

Status: **not ready for a Play Store release or a one-million-player claim**.

## Publishing gate

The owner reported that the original Google Play developer account was terminated and its appeal was denied. Google says a terminated developer cannot publish new apps and should not register another related Play Console account. Do not purchase a new account under `magicalhousee.1@gmail.com` as a workaround. Resume Play submission only if Google reinstates the original account or explicitly authorizes a different account in writing.

Official guidance: [Google Play account termination](https://support.google.com/googleplay/android-developer/answer/9023898).

## Product-policy gate

Keep Game Coins usable only inside Magical Housee. Do not convert ad-earned coins, ticket spending, random wins, or game performance into Amazon vouchers or other real-world prizes. Google AdMob prohibits gift cards as rewarded-ad rewards, including rewards indirectly convertible into them. Google Play also restricts real-money games and chance-based rewards with real-world value. Any future promotion needs a separate policy and legal review before development.

Official guidance: [AdMob rewarded-ad policy](https://support.google.com/admob/answer/7313578), [Google Play games and contests policy](https://support.google.com/googleplay/android-developer/answer/18258653).

## Current capacity finding

The immediate target is **10,000 simultaneous online players**. This target is **not certified**. The November 12 client change reduced ordinary home polling from every 2 seconds to every 15 seconds, active-round polling to every 5 seconds, and stopped polling hidden tabs. Public player refreshes no longer issue six admin-only SQL queries. A local SQLite test verifies bounded reads with 10,000 registered profiles; it does not simulate 10,000 live connections or Cloudflare D1 throughput.

At 10,000 visible home clients, 15-second polling alone means about 667 game API reads per second. At 10,000 active-round clients, 5-second polling alone means about 2,000 reads per second, plus number-change refreshes and player actions. Every read still invokes several D1 queries, and presence updates and all game actions still contend on one global version row. A 10,000-player launch must wait for a per-round/per-wallet write design, a lower-cost read path, and a staged load test in an isolated production-like environment with observed latency, failures, and D1 usage.

The November 2026 storage cutover moved player profiles, rounds, memberships, events, account links, and admin wallet audits into indexed D1 tables. The legacy `game_state.data` row is now `{}` in production. Local tests covered atomic migration, stale-write rollback, bounded player reads, and indexed player-name search. New rooms cap participants at 100 so one round does not approach D1's 2 MB row limit.

This removes the original single-row *size* limit. It does **not** establish one-million-player traffic capacity. Mutations still use one small global compare-and-swap version row, which can contend under many simultaneous writes. The database also has an overall size limit, and the current player coin history remains embedded in each player row. No million-account data set or realistic peak-traffic test has passed yet.

Official guidance: [Cloudflare D1 limits and single-database throughput](https://developers.cloudflare.com/d1/platform/limits/).

## Required service design

1. Move the current per-player coin-history cache into an append-only, idempotent ledger with unique operation IDs. Keep all balance changes server-validated and transactional. Do not trust client-reported ad completion, ticket results, or balances.
2. Replace the remaining global version clock with per-room and per-wallet coordination. Matchmaking and number calls must be coordinated per room. Persist outcomes and wallet changes transactionally; design replay and recovery.
3. Separate read traffic from mutation traffic. Serve static assets from the edge, rate-limit authentication and game actions, and move analytics and noncritical notifications off the game request path. Measure database row reads/writes, room latency, error rate, and queue depth.
4. Keep public player sign-in and `/admin` server-side role checks under security review. Add multi-factor authentication for administrators, rate limits, and abuse monitoring before a large promotion.
5. Before a larger launch, verify normalized player and round counts against a database backup, exercise point-in-time recovery, and establish a rollback procedure for future schema changes. The November cutover used one atomic transaction; it did not include a dual-write verification window.

## Android release path after the publishing gate clears

Choose a package approach after the public player site and authentication work. A Trusted Web Activity can package the web app, but it needs a verified domain and Digital Asset Links; an Android App Bundle, current target API, signing, Play listing, privacy disclosures, content rating, and real-device testing are still required. Native Android packaging is an alternative if the product needs more offline or device features.

Official guidance: [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity), [Android App Bundle](https://developer.android.com/guide/app-bundle), [Play target API requirement](https://developer.android.com/google/play/requirements/target-sdk).

## Capacity acceptance gates

- Define the peak simultaneously active players, matches started per minute, average ticket count, and regions. One million *registered* accounts alone does not define request throughput.
- Run migration tests with at least one million synthetic profiles plus realistic tickets and history. Verify balance invariants, idempotency, referral limits, and data restoration from backup.
- Load-test realistic player journeys in stages, including sign-in, matchmaking, 4.5-second calls, ticket marking, and result settlement. Increase load until peak targets have measured latency and error-rate headroom. Do not claim one-million-user support before this passes.
- Run a closed beta on real Android devices and slower mobile networks before any production listing.
