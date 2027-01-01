# JIYA ONE — DPDP Act 2023 & Clinical Safety Approval Checklist (`RD-12`)

**Company:** Genemax IT Solution Private Limited · **Product:** JIYA ONE (*Care, connected.*) · **AI Companion:** Jiva  
**Status:** **PREPARED FOR EXTERNAL REVIEW — NOT LEGALLY OR CLINICALLY CERTIFIED**

> **Notice:** Nothing in this document constitutes legal advice, DPDP compliance certification, or clinical safety sign-off. Every row below requires review and dated approval by a qualified legal counsel / DPO or licensed clinical advisor.

---

## 1. DPDP Act 2023 Data Processing Inventory
| Data Category | Storage | Encryption / Isolation | Retention / Deletion | Counsel Review |
| :--- | :--- | :--- | :--- | :---: |
| User identity (`users`, `user_roles`) | Neon PostgreSQL (`ghealth`) | TLS in transit; RBAC + RLS | Active account lifecycle; deletion flow pending final retention policy | `[ ] Pending` |
| Patient profiles & appointments | Neon PostgreSQL (`ghealth`) | `ENABLE` + `FORCE RLS` (`ghealth_app`) | User-owned; cross-user denied | `[ ] Pending` |
| Medicine plans & reminders | Neon + Android local `ReminderStore` | RLS on server; `android:allowBackup="false"` | Cleared on logout/uninstall | `[ ] Pending` |
| Health Vault documents | Private Cloudflare R2 | Zero public URLs; 300s SigV4 signed URLs; SHA-256 | Deleted from DB + R2 on user delete | `[ ] Pending` |
| Provider verification documents | Private Cloudflare R2 | `FORCE RLS` (`0007`); short-lived presigned URLs | Retained per partner audit policy | `[ ] Pending` |
| Audit & consent ledger | Neon PostgreSQL (`ghealth`) | Append-only triggers; secret redaction | Immutable audit history | `[ ] Pending` |
| Jiva AI prompts | Render / Vercel → OpenAI API | No raw patient records sent on guest requests | Session-only chat (no persistent transcript table yet) | `[ ] Pending` |

## 2. Vendor & Sub-Processor Inventory
- **Neon** (PostgreSQL database hosting — `ep-floral-block-brzj0x2l / ghealth`)
- **Render** (NestJS backend hosting — `jiya-one-api`)
- **Vercel** (Patient/Guardian, Admin & Pharmacy+Provider web hosting)
- **Google Firebase** (Auth & FCM push notifications — *excluded from this sprint's modification scope*)
- **Cloudflare R2** (Private document object storage)
- **OpenAI** (Jiva AI natural-language inference)

## 3. Clinical Safety Review Checklist (Requires Licensed Clinical Advisor)
- `[ ]` Confirm emergency keyword triggers (`chest pain`, `difficulty breathing`, `stroke`, `unconscious`, `severe bleeding`, `suicide`, `heart attack`, `overdose`) and `108 / 112` guidance.
- `[ ]` Confirm refusal wording for diagnosis requests, dosage changes, and medicine substitutions.
- `[ ]` Confirm non-diagnostic disclaimers on Jiva chat, Health Vault, and medicine reminders.
- `[ ]` Confirm clinical escalation workflow for missed high-priority reminders (`CareAlertsService` → `EscalationWorkerService`).

## 4. Required Operational Owner Actions (External to Engineering)
- `[ ]` Appoint Grievance Officer / Data Protection contact and publish email/address in `/legal/privacy`.
- `[ ]` Approve final data-retention & account-deletion SLA.
- `[ ]` Sign off on breach-notification escalation timeline (72-hour readiness target).
- `[ ]` Sign off on clinical safety disclaimers & emergency messaging.
