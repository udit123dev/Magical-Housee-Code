# Magical Housee Android test wrapper

This is a Trusted Web Activity for `https://magicalhousee.com/` using package ID `com.magicalhousee.game`. It targets Android API 36, requires Android 7.0 (API 24) or newer, and requests no native notification permission. The web app still requires an internet connection.

## Local test artifacts

- Signed test bundle: `../outputs/Magical-Housee-test-signed.aab` (ignored by Git)
- Signed device-test APK: `../outputs/Magical-Housee-device-test.apk` (ignored by Git)
- Test upload key and password: `.local/` (ignored by Git)

The test bundle was built with Gradle and signed with the local test key. `jarsigner -verify` returned `jar verified.` The device-test APK passed Android `apksigner verify` with v2/v3 signatures. These signatures are **not** Google's Play App Signing signature. Keep `.local/` private and backed up if this key is ever selected as an upload key. The wrapper has not yet been installed and exercised on a physical Android device.

## Build

Use JDK 17 and Android SDK with platform API 36. Bubblewrap installed local copies on the development computer under `C:\Users\HELLO\.bubblewrap`. From this directory:

```powershell
$env:JAVA_HOME = 'C:\Users\HELLO\.bubblewrap\jdk\jdk-17.0.11+9'
$env:ANDROID_HOME = 'C:\Users\HELLO\.bubblewrap\android_sdk'
.\gradlew.bat bundleRelease --console=plain --no-daemon
```

Gradle's `app-release.aab` is unsigned until a publisher-controlled upload key signs it. Do not upload that unsigned file. Do not put passwords in command history or commit keystores.

## Domain verification

The site has a Digital Asset Links file for the local test key at `/.well-known/assetlinks.json`. For the version downloaded from Google Play, add the **Play App Signing** SHA-256 fingerprint from Play Console's App integrity page to that file and redeploy the site. The Play signing certificate may differ from the local upload key. Without the matching fingerprint, Android opens the site as a Custom Tab rather than a verified Trusted Web Activity.

## Release gate

This source and test bundle are for preparation and device testing. They have not been submitted to Play. The previous developer-account termination and the relationship with the proposed publisher must be resolved with Google Play before using another person's console for this app. The final publisher must review the listing and declarations in `../play-store/STORE_LISTING.md`, run the required closed test, and control the signing key.
