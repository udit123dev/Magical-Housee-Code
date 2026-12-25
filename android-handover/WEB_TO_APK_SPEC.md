# Magical Housee — Web-to-Android conversion specification

## Architecture and conversion choice

The live API origin is https://magicalhousee.com/api. Both the web client and Android use the same Supabase identity and server-side Cloudflare Worker D1 data. Do not reproduce ticket validation, recall scheduling, wallet awards, event passes or admin operations in the mobile client.

The existing android/ folder is a Trusted Web Activity (TWA) targeting the website. It is the most direct UI-preserving conversion and keeps website authentication, layout, assets and updates. Alternatively implement an edge-to-edge native Android app in Kotlin with Material 3, using the following API contract. Use JDK 17, existing applicationId com.magicalhousee.game, minimum API 24 and target API 36 as the included project specifies. Review the current Play target policy before submission.

## Auth and links

Use the public configuration template in this folder. Get actual public settings from GET /api/auth/config; never place admin credentials or secrets into an app build.
For native OAuth use Supabase PKCE through Chrome Custom Tabs, with redirect com.magicalhousee.game://auth/callback. Register that exact redirect in Supabase Auth > URL Configuration and declare a browsable activity intent filter with scheme com.magicalhousee.game, host auth and path /callback. Verify callback scheme/host/path and flow state; exchange the authorization code using the persisted PKCE verifier. Store session/refresh tokens in platform-protected encrypted storage, avoid logs, and clear them at sign-out. TWA uses the existing HTTPS sign-in redirect and browser session. Raw embedded WebView OAuth is unsuitable. On Android use verified HTTPS App Links for room and referral invitations. The existing public/.well-known/assetlinks.json has a test fingerprint. Preserve it until the authorized release certificate is known, then merge the release Play App Signing SHA-256 into the fingerprint array using assetlinks.template.json. Verify both apex and www hosts and use the same package name in the manifest.

## API wire contract

JSON except where noted. Public endpoints need no access token. Other endpoints require Authorization: Bearer <supabase_access_token> from the signed-in SDK session. Never accept client roles, balances or winner declarations. Native requests may omit browser Origin; web mutations need the same-origin Origin. Admin /api/game requests also send X-Housee-App: admin and require verified allowlist identity. Direct native HTTPS requests are not subject to browser CORS; browsers use the same-site API gateway.

Common errors: JSON {"error":"message"} with 400 invalid data, 401 unauthenticated, 403 unauthorized, 404 missing, 409 conflict, 410 expired room, 413 too large, 415 unsupported format, 429 rate limited (Retry-After seconds), 503 transient. Respect Retry-After, use exponential backoff and fetch current state before retrying a mutation after timeout. Never retry an already accepted claim or deduct coins locally. Binary endpoints may return plain-text errors.

Types (source of truth: app/engine.ts, app/stored-match-history.ts, app/game-store.ts, and app/api routes):
- Ticket: {id:string,cells:(number|null)[][],marks:number[],powers:number[],disqualified:boolean,disqualificationReason?:string,claimCalled?:number[],claimAt?:number}; 3 rows of 9 with 15 populated cells.
- Winner: {id,name,avatar,title?,ticket:Ticket,payout:number,ticketNumber?}.
- Player: {id,name,avatar,coins,playerXp,lifetimeXp?,giftPoints,seen,referral,publicId?,eventPasses?,weeklyXp?,xpWeek?,email?,phone?,mobileNumber?,joinedAt?,restrictedAt?,selectedTitle?,unlockedTitles?,coinHistory?,dailyClaims?,challengeClaims?,weeklyPassClaims?,activity?}; own profile only, admin may see authorized records. Never expose privateContact ciphertext or backend-only fields.
- Round: {id,mode,price,limit,host,created,starts,status,called:number[],tickets:Ticket[],members,winner?,winners?,claimPaused?,progressNotice?,xpEarned?,ended?}; server omits future recall order for players. Modes online, power, room, room-power, event; statuses waiting, playing, finished.
- Event: {id,name,start,end,price,prizeCoins?,mode,maxTickets,posterUrl?,description?,minPlayers?,maxPlayers?,countdownSeconds?,breakSeconds?,roundLimit?,pausedAt?,stoppedAt?}.
- Match detail: {id,date,mode,price,tickets,purchasedTickets,called,prizeCoins?,winner?,winners,winnerTicket,payout,won,spent,passCount,xp?,outcome,allDisqualified}. Match summary excludes ticket grid/calls/winner objects; adds winnerNames.
- Timestamp fields are epoch milliseconds; reports use IST. Optional properties may be missing or null.

| Method and path | Request | Response |
|---|---|---|
| GET /auth/config (public) | none | {enabled:boolean,url?:string,publishableKey?:string,facebookEnabled?:boolean} |
| GET /ads/config (public) | none | {unit:string|null} |
| GET /room (public) | code=16 uppercase alphanumeric | {room:{id,mode,price,limit,hostName,players}} |
| GET /game | compact=1 optional; admin scope/search optional, room optional | serverNow, player, online, round, events, activeEvent, ranking, eligibility, weeklyChallenges, admin, stats (admin only), history (admin), optional compact; adminRedirect possible |
| POST /game | JSON action object; examples below | same state as GET, or fastRound result for marks/power/claim |
| GET /call | round=game ID | {round,status,callLimit,starts,called,claimPaused,progressNotice,winner,winners,xpEarned?,xpSettled?,tickets?,ended,requestReceivedAt,serverNow} |
| GET /lobby | round=game ID | {round,status,host,memberIds,roomReady,roomSignalSeq,roomSignals} or {round,removed} |
| GET /online | none | {players:[{name,avatar}],total} |
| GET /profile-stats | none | {matches,wins,tickets,highestReward,powerWins} |
| GET /match-history | days=7 or 30, offset, search, outcome; or id | {matches,stats:{played,won,lost,coinsWon},total,hasMore} or {round:MatchDetail} |
| GET /admin-dashboard (admin) | none | registered,coins,passes,xp,online,newToday,live,upcoming,completedToday,trend:[{date,regular,events}],updatedAt |
| GET /admin-event-overview (admin) | id=event UUID | event participant/round/waiting/playing/completion aggregate; source route defines current aggregate fields |
| GET /admin-match-export (admin) | from/to=YYYY-MM-DD, mode=all/regular/event, eventId, player, sheets=comma-separated 0-6 | XLSX binary attachment |
| GET /admin-lifetime-report (admin) | optional player=public ID | XLSX binary attachment |
| GET /event-poster (public) | id=UUID | JPEG/PNG/WebP binary |
| POST /event-poster (admin) | raw image bytes, MIME image/jpeg, image/png, image/webp, <=900 KB | {url} |
| GET /account-deletion | none | {status:string|null} or admin {requests:[{player_id,requested_at,completed_at}]} |
| POST /account-deletion | {confirmation:"DELETE"} | {requested:true} |
| PATCH /account-deletion (admin) | {playerId:string,confirmed:true} | {completed:true} |

The /game action object requires an action string. The existing client app/ui.tsx and app/api-request.ts define every supported request payload; use those as the executable contract when porting. Examples:
```json
{"action":"join","mode":"room","price":5,"count":1,"limit":1}
{"action":"join","room":"EXISTING_ROOM_ID","mode":"room","price":5,"count":1}
{"action":"mark","round":"MATCH_ID","ticket":"TICKET_ID","number":58}
{"action":"marks","round":"MATCH_ID","changes":[{"ticket":"TICKET_ID","number":58}]}
{"action":"claim","round":"MATCH_ID","ticket":"TICKET_ID","marks":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]}
```
Labels and marks are illustrative only. Actions include profile, mobile, spin, redeemPass, dailyClaim, claimWeeklyChallenge, equipTitle, join, leave, return, start, roomReady, roomStartRequest, roomRemove, heartbeat, marks, mark, power, claim, adminPlayerHistory, restrictPlayer, wallet, event, updateEvent and deleteEvent. Do not expose staff actions to ordinary users. Claim freezes during validation, resumes after rejection, ends on accepted called number. Rate limits: 12 claims, 15 entry actions, 120 other mutations per account per 30 seconds.

## Screen and behavior mapping

| Web screen | Android experience |
|---|---|
| Home | Red/gold theme, profile/wallet/online/music/logo header, weekly marquee, four mode circles, practice, redeem and follow controls, Spin/Tasks and links |
| Sign-in / sign-up | Chrome Custom Tabs OAuth, loading state, profile creation, admin-only redirect |
| Online / power / private room entry | Coin denominations, ticket count/max, available balance, join/create tabs, room code/link, minimum two players |
| Room lobby | Room ID and share, player avatar/readiness, ready/wait, host start request, start gating and removal/rejoin; reconnect to existing ticket |
| Event selection | Event schedule/banner/prize/pass rules, entry/check eligibility, event lobby/round |
| Playing | Called number and recent history, progress ring, notices, caller language and mute, compact chart in 1–90 order, 1–5 ticket grids with visible stars, claim and feedback. Pause/stop based on authoritative server status, never extrapolate call values |
| Result/history | Winner, payout, XP, original ticket grid, errors, recall order, replay/home; history 7/30 days and detail |
| Profile | Avatar/title levels, XP, wallet, passes, wins, game stats, achievements, referral share, transaction history, edit, player ID, delete, logout |
| Spin, tasks, redeem | Preserve audio and animation timing, reward states, progress, pass exchange and actual server confirmation |
| Practice | Guided/free solo play independent of multiplayer entry and coins |
| About/follow/legal | Social and mail links, privacy, terms, how-to-play, contact and account deletion |
| Administrator | Separate role-gated console only if required by owner; no baked administrator identity |

Use responsive edge-to-edge Material 3 layout with safe window insets, accessible targets, readable ticket marks, adaptive portrait/landscape, TalkBack labels and reduced-motion support. Preserve app colors/art and business logic. Loading indicators must guard double taps, distinguish transient error and empty states, handle socket/network loss and rejoin from server state. Use foreground polling for caller state via /call and room readiness via /lobby; halt or reduce polling when backgrounded, restore on resume. Do not make background calls or display media notifications for short sound effects. Handle back navigation and confirmation for leaving a live round, native share sheets with room/referral HTTPS links, incoming links and external intents for WhatsApp/Instagram/Telegram/mail/phone. Reject malformed/untrusted incoming links. Use Android channels for optional notifications with user consent; push delivery is future backend work, no current push endpoint. Do not implement fictional push registration.

## CI and distribution

The repository already includes android/ Gradle scripts. Create .github/workflows/build-android.yml in the authorized publisher repository: trigger pull requests/debug build and manually approved release; use ubuntu-latest, checkout, JDK 17, Android SDK platform 36/build tools and pinned Gradle compatible with android/gradle/wrapper/gradle-wrapper.properties. If wrapper JAR is absent, use gradle/actions/setup-gradle with the matching pinned version and invoke gradle -p android :app:assembleDebug and :app:bundleRelease. Use the release signing configuration only in protected release jobs with a temporary keystore decoded from an encrypted GitHub secret, passwords passed via environment, deleted at cleanup. Upload APK/AAB as artifacts, verify signing and package/version before release. Use short-lived, least-privilege credentials; avoid printing passwords. This package provides workflow instructions; release CI must be configured by the publisher with its own signing credentials and verified before use.

Keep one persistent applicationId com.magicalhousee.game; increase versionCode for each release. Use Play App Signing and retain the upload key securely. Verify app links using the Play signing certificate. Privacy policy https://magicalhousee.com/privacy, terms https://magicalhousee.com/terms, account deletion https://magicalhousee.com/delete-account. Deletion is requested through verified account, blocked during active round, completed by authorized staff and Auth deletion procedure. Data Safety disclosures must reflect actual collection of identity/contact (when supplied), activity, gameplay/wallet events, diagnostics and advertising data where applicable, processing by Supabase and hosting/ads providers, encrypted transport, account deletion and retention. Verify SDK behavior and current Play requirements before submission. Resolve publisher eligibility with Google Play before publishing.

No private keys, service-role keys, encryption keys or admin credentials in public/mobile source, APK/AAB, Git history or handover. Treat app code and public config as inspectable; secrets only on the backend. Do not include player record exports in development archives. Check final APK/AAB contents and network traffic on test devices.
