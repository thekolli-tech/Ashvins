# JIYA ONE — Zero-Downtime Firebase Service-Account Key Rotation Runbook

**Project:** `jiya-one` (Project number: `799542288943`)  
**Service Account:** `firebase-adminsdk-fbsvc@jiya-one.iam.gserviceaccount.com` (Unique ID: `105181060458117330062`)  
**Render Service:** `jiya-one-api` (`srv-dcp3514ipgvc739dpn7g`)  
**Current Active Key ID (to rotate before broad launch):** `65fc90ef3f6f672f2fa52455f98b3bd5a10943e9`  
**Previously Revoked Key ID:** `db7d2dbd6344ea1e95964b48607ffa927639f8f2` (deleted `2026-12-30`)

> **Strict Security Rule:** Never paste a service-account JSON file or private key into chat, tickets, email, Git, or terminal logs.

---

## Step 1 — Create Replacement Key (Keep Old Key Active)
1. Open Google Cloud Console → **IAM & Admin → Service Accounts → Keys**:  
   `https://console.cloud.google.com/iam-admin/serviceaccounts/details/105181060458117330062/keys?project=jiya-one`
2. Click **Add key → Create new key → JSON**.
3. Save the JSON file temporarily to your local machine.
4. **Do NOT delete `65fc90ef3f6f672f2fa52455f98b3bd5a10943e9` yet.**

## Step 2 — Update Render (Masked Field Only)
1. Open Render **Environment**:  
   `https://dashboard.render.com/web/srv-dcp3514ipgvc739dpn7g/env`
2. Click **Edit**.
3. Update **only** `FIREBASE_PRIVATE_KEY` with the exact `private_key` string from the new JSON file (`FIREBASE_PROJECT_ID` and `FIREBASE_CLIENT_EMAIL` remain unchanged; literal `\n` escapes are handled automatically by the API).
4. Click **Save, rebuild, and deploy** and wait until the new deployment reports **Deploy succeeded | Live**.

## Step 3 — Verify Production Before Revoking Old Key
Run (no secrets required):
```powershell
node -e "(async()=>{const b='https://jiya-one-api.onrender.com/api/v1';console.log('health', (await fetch(b+'/health')).status);const r=await fetch(b+'/health/ready');console.log('ready',r.status,await r.text());const x=await fetch(b+'/health-documents',{headers:{Authorization:'Bearer invalid.fake.jwt.token.long.enough.to.reach.firebase.admin'}});console.log('invalid-bearer',x.status);})()"
```
Expected:
- `health` → **`200`**
- `ready` → **`200`** with `database: "connected"` and **`firebase: "configured"`**
- `invalid-bearer` → **`401`** (not `503`)

## Step 4 — Revoke Old Key & Delete Local Files
1. Only after Step 3 passes, return to the **Keys** tab in Google Cloud Console and **delete `65fc90ef3f6f672f2fa52455f98b3bd5a10943e9`**.
2. Confirm only the **new** key ID remains **Active**.
3. Re-run Step 3 once to verify zero downtime.
4. Permanently delete the downloaded JSON key file(s) from your local machine (and empty Recycle Bin).
5. Record the rotation date, new Render deployment ID, and revoked key ID in [MASTER_DEVELOPMENT_TRACKER.md](./MASTER_DEVELOPMENT_TRACKER.md).
