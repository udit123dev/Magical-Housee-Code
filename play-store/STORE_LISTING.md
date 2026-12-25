# Magical Housee Play listing draft

This is preparation material. The verified Play Console owner must review every declaration against the final Android build and the live service before submission. Do not upload through an account related to a terminated developer account without written clearance from Google Play.

## Main store listing

- App name: **Magical Housee**
- Category: **Game / Board** (confirm the available Play Console category)
- Short description: **Play live Magical Housee rounds with friends and collect virtual coins.**
- Full description:

  Magical Housee brings live number-game rounds to your phone. Join an online round, play with powers, or create a room for friends. Follow the numbers from 1 to 90, mark your ticket, and claim when all 15 numbers are complete.

  Come back for daily tasks, streaks, a spin wheel, and special events. See your past rounds, ticket results, and virtual coin history in your profile.

  Game Coins, XP, tickets, and event rewards are for play inside Magical Housee only. They cannot be withdrawn or exchanged for money, gifts, or other real-world prizes. An internet connection and account sign-in are required.

- Support email: **magicalhousee.1@gmail.com** (confirm that the Play account owner can support users at this address)
- Website: **https://magicalhousee.com**
- Privacy policy: **https://magicalhousee.com/privacy**
- Terms: **https://magicalhousee.com/terms**

## Declarations to verify in Play Console

- App access: Google sign-in is needed for player accounts. Provide a working reviewer test account or approved access instructions. Admin access is restricted.
- Data safety: The service processes account identifiers, email, provider profile data, optional player-entered mobile number, player profile, game tickets/results, activity, referrals, and coin history. Supabase handles authentication; the site host stores game data. Review the actual Android wrapper, web app, analytics, and ad integrations before submitting the form.
- Ads: Review whether live rewarded or other ads are enabled in the version submitted. Declare ads accurately, including ads served by the web content inside the Android app.
- Content rating: Complete the questionnaire using the actual game and current ads. Do not assume a rating from this draft.
- Target audience: Confirm the intended ages and update the privacy and ad settings accordingly.
- App signing: Use Play App Signing and keep the upload key under the actual publisher's control. Do not commit a keystore or password.
- Screenshots: Capture real screens from the final Android build, including home, a live round, and a ticket/history view. Do not use mock screenshots to represent unavailable features.
- Test requirement: A new personal account generally needs a closed test with at least 12 opted-in testers for 14 continuous days, then a production-access application.

## Technical checks before upload

1. Build a release `.aab` targeting the current required API level.
2. Verify `https://magicalhousee.com/.well-known/assetlinks.json` contains the **Play App Signing** SHA-256 fingerprint for the final package, not only the local upload key.
3. Install the test build on at least two real Android devices and check Google sign-in, back navigation, audio, round timing, ticket marking, game results, and poor-network recovery.
4. Confirm that the Android app opens as a verified Trusted Web Activity and that all external links and authentication redirects return correctly.
5. Confirm that the Play Console owner has Google's written clearance for this publishing arrangement given the prior terminated account.
