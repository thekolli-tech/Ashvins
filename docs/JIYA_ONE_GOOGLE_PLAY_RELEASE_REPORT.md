# JIYA ONE — Google Play Store Final Release Report

**Release Date:** `2027-01-01`  
**Product:** **JIYA ONE** (*Care, connected.*) · **Developer:** Genemax IT Solution Private Limited  
**Package:** `com.genemax.ghealth` · **Version:** **`1.0.0` (`versionCode: 22`)**  
**Target SDK:** **`35`** (Android 15 — bumped from `34` to satisfy Google Play requirement) · **Min SDK:** `24`  
**Workflow Run:** **`53103161802`** (`Android Release APK (Linux)` — **`completed` / `success`**, `2027-01-01T07:00:03Z`)  
**Release Tag / Commit:** **`v1.0.0`** @ **`aeef37c`** (`main` assets commit **`f0588c8`**)

## Final Result

**`A. READY FOR PLAY STORE UPLOAD`**

*(Play Console account upload could not be executed autonomously because no Google Play Console credentials or authorized browser session are connected.)*

---

## 1. Production-Signed Release Artifacts

| Artifact | Filename | Size (Bytes) | Verified SHA-256 | Download URL |
| :--- | :--- | :---: | :--- | :--- |
| **Google Play App Bundle (`.aab`)** | **`jiya-one-v1.0.0-build22.aab`** | `35,121,306` | **`c9dfd0ec299366f6265b8ec4fa34d63b423d93c71e99f113ef2829e98a9c0a07`** | https://github.com/thekolli-tech/Ashvins/releases/download/v1.0.0/jiya-one-v1.0.0-build22.aab |
| **Direct-Install APK (`.apk`)** | **`jiya-one-v1.0.0-build22.apk`** | `68,547,604` | **`71267d36e4f310fa374cffb5f30925b16d4010edebaf4ac3e722ac4e05c8a78f`** | https://github.com/thekolli-tech/Ashvins/releases/download/v1.0.0/jiya-one-v1.0.0-build22.apk |
| **Checksums** | `SHA256SUMS.txt` | `188` | `60cc9714fa6680a623f60cce3f6721765aa7b210f3b48279c80be6a8287d16b9` | https://github.com/thekolli-tech/Ashvins/releases/download/v1.0.0/SHA256SUMS.txt |
| **In-App Update Manifest** | `version-manifest.json` | `409` | `cb3fe8a42efcbefca48614f54cf92ce57d7a0398cf7f49f6d40dfca1c0b05366` | https://github.com/thekolli-tech/Ashvins/releases/latest/download/version-manifest.json |

- **Signing Verification:** Built with `REQUIRE_PROD_SIGNING=true` (`CN=Jiya One` production release keystore decoded securely into runner temp; `apksigner` & `jarsigner` verified; `aapt2` verified `com.genemax.ghealth` / `Jiya One` with zero legacy `ashvins` branding).
- **Mandatory Clean Update Included:** [UpdatePrompt.tsx](../apps/mobile/src/components/UpdatePrompt.tsx) (`c8f4645`: blocking modal, no `Later`, no technical clutter, silent SHA-256 verification).

---

## 2. Play Store Listing Assets & Policy Pack
- **App Icon (512×512 PNG):** [icon-512x512.png](./play-store-assets/icon-512x512.png) (`186,825` B)
- **Feature Graphic (1024×500 PNG):** [feature-graphic-1024x500.png](./play-store-assets/feature-graphic-1024x500.png) (`426,943` B)
- **Listing Copy, Data Safety, Health Apps & Permissions:** [PLAY_STORE_LISTING_AND_POLICIES.md](./PLAY_STORE_LISTING_AND_POLICIES.md)
- **Privacy Policy URL (live `HTTP 200`):** `https://jiya-one-api.onrender.com/api/v1/legal/privacy`
- **Terms of Service URL (live `HTTP 200`):** `https://jiya-one-api.onrender.com/api/v1/legal/terms`
- **Automated Test Evidence:** `@g-health/mobile` `typecheck` **PASS**, `lint` **PASS**, Jest **`12/12` (`53/53` PASS)** · `@g-health/api` **`26/26` (`90/90` PASS)** · `@g-health/database` `schema.spec.ts` **`8/8` PASS**.

---

## 3. Exact Remaining Owner Actions for Play Console Submission
1. Sign in to **Google Play Console**, verify developer account identity & **Play App Signing** for `com.genemax.ghealth`.
2. Upload **`jiya-one-v1.0.0-build22.aab`** to the **Internal Testing** track.
3. Upload `icon-512x512.png`, `feature-graphic-1024x500.png`, and **minimum 2 phone screenshots** captured from the real `v1.0.0` app UI.
4. Provide verified company support email, public **account deletion URL**, and reviewer test phone instructions under **App access**.
5. Complete owner sign-off on **Data Safety** and **Health Apps** declarations (per [PLAY_STORE_LISTING_AND_POLICIES.md](./PLAY_STORE_LISTING_AND_POLICIES.md)) and DPDP/clinical review (`RD-12`).
6. *(Previously excluded items unchanged: `RD-02`/`RD-06`, `RD-04`, `RD-07`, `RD-09`, `RD-10`/`RD-11`.)*
