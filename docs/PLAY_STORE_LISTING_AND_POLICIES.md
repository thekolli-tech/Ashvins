# JIYA ONE — Google Play Store Listing & Policy Declarations (`v1.0.0`, `versionCode: 22`)

**Developer:** Genemax IT Solution Private Limited · **Package:** `com.genemax.ghealth`  
**Target SDK:** `35` (Android 15) · **Min SDK:** `24` (Android 7.0)  
**Privacy Policy URL:** `https://jiya-one-api.onrender.com/api/v1/legal/privacy`  
**Terms of Service URL:** `https://jiya-one-api.onrender.com/api/v1/legal/terms`

---

## 1. Store Listing Copy
- **App Title (30 chars max):** `JIYA ONE`
- **Short Description (80 chars max):** `Care, connected. Medicine reminders, Health Vault & family care coordination.`
- **Category:** `Health & Fitness` *(or `Medical` — owner confirmation recommended)*
- **Full Description:**
  > JIYA ONE (powered by Genemax) helps patients, seniors, and family caregivers stay organized every day.
  >
  > • Exact offline-capable medicine reminders with a clear 12-hour AM/PM clock and lock-screen privacy.
  > • Private Health Vault for prescriptions and medical reports using encrypted cloud storage with consent-based sharing.
  > • Guardian & Family coordination so trusted loved ones stay informed only with explicit permission — revoke access anytime.
  > • Jiva AI care companion to explain app features, organize visits, and prepare questions for doctor appointments.
  > • Appointment tracking and unified care timeline.
  >
  > **Important Notice:** JIYA ONE and Jiva do not diagnose medical conditions, prescribe medicines, recommend dosage changes, or provide emergency response services. Always consult a licensed healthcare professional for medical advice, and call local emergency services (108 or 112 in India) immediately in an emergency.

## 2. Policy & Compliance Declarations (Prepare for Play Console Review — Owner Sign-Off Required)

| Declaration | Value / Disclosure |
| :--- | :--- |
| **Ads** | `No` — app does not contain ads. |
| **Target Audience** | `18+` (adults and family caregivers; not designed for children under 13). |
| **Content Rating** | IARC questionnaire — Medical/Health utility, no violence/gambling/UGC public feed. |
| **Government Affiliation** | `No` — independent product by Genemax IT Solution Private Limited. |
| **Health Apps Declaration** | Select **Medication & treatment management**, **Healthcare services & management**, and **Disease management / care coordination** *(do NOT select Medical Device / Diagnosis / Emergency Response)*. |
| **Encryption in Transit** | `Yes` — HTTPS/TLS enforced across Render API, Firebase, and Cloudflare R2. |
| **Data Collected** | Phone number, name, optional email (Auth/Account); health records, appointments, medicine plans (App functionality, encrypted, user-owned); FCM push token (Notifications). |
| **Data Shared with Third Parties** | Processed by authorized infrastructure providers only (Neon PostgreSQL, Render, Google Firebase, Cloudflare R2, OpenAI for Jiva inference). Zero sale of personal data. |
| **Account Deletion** | Users must be able to request account & associated data deletion via in-app Support / Privacy email *(owner must confirm live public deletion URL prior to Play submission)*. |
| **App Access Instructions** | Provide dedicated reviewer test phone & instructions inside Play Console **App access** (*never commit test OTPs in Git*). |

## 3. Sensitive Permissions Declared
- `POST_NOTIFICATIONS` — medicine reminders & care notifications (user-requested at runtime on Android 13+).
- `SCHEDULE_EXACT_ALARM` — exact-time medicine alarms (user-enabled in Android Settings on Android 12+; app explains why).
- `RECEIVE_BOOT_COMPLETED` — restores scheduled medicine reminders after device reboot.
- `android:allowBackup="false"` — prevents unencrypted OS cloud backup of local reminder data.

## 4. Remaining Play Console Owner Actions
1. Confirm **Developer Account** identity verification & **Play App Signing** enrollment in Google Play Console.
2. Upload **`jiya-one-v1.0.0-build22.aab`** from GitHub Release **`v1.0.0`** to **Internal Testing** track.
3. Upload **512×512 PNG icon**, **1024×500 PNG feature graphic**, and **min. 2 phone screenshots** captured from the real `v1.0.0` app UI.
4. Provide verified company support email & public account deletion URL, and complete owner sign-off on Data Safety & Health Apps declarations.
