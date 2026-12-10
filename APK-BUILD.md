# BELLnBUY Android APK

This branch contains an isolated Capacitor Android wrapper for the live BELLnBUY storefront.

- App name: BELLnBUY
- Application ID: com.bellnbuy.app
- Launcher artwork: generated from the existing `public/favicon.svg`
- Storefront URL: https://bellnbuy.site.je
- APK builds are produced by `.github/workflows/build-android-apk.yml` and uploaded as the `BELLnBUY-Android-APK` workflow artifact.

The wrapper build does not modify the storefront source, Supabase schema, or InfinityFree deployment branch.
