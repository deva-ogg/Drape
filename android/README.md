# Drape for Android

The Android app opens [Drape](https://drape-wardrobe-theta.vercel.app/) in a [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start) using AndroidX Browser. It requires Android 7.0 or newer and a web browser. Use a recent version of Chrome for the full-screen experience. If the browser cannot open a trusted session, Drape uses a browser tab.

The launcher opens a fixed HTTPS address. The browser handles sign-in, photo selection, and site storage. A connection is needed for first use, synced wardrobes, and Discover. The browser can reuse the existing Drape session on a shared device.

## Building a release

Use JDK 17, Gradle 8.9 and the Android 35 platform. Open this directory as an Android Studio project, or run `gradle assembleRelease` here. Sign the unsigned APK with the original release key using Android Studio or [apksigner](https://developer.android.com/tools/apksigner). Keep the keystore and passwords outside the repository.

Increase `versionCode` for each Android update. Check the final artifact with `apksigner verify --verbose --print-certs` and `zipalign -c -v 4`. The [domain association](../web/.well-known/assetlinks.json) must contain the application ID and the public SHA-256 certificate fingerprint. Check the [live association](https://drape-wardrobe-theta.vercel.app/.well-known/assetlinks.json) after deploying.

For a fork, change the package ID, launcher URL, site statement, and domain association together. Publish only your own certificate fingerprint on your domain.
