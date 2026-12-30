import { Controller, Get, Header } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../modules/auth/decorators';

const SHARED_STYLES = `
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 0; padding: 0; background: #F6F7F9; color: #16181D; line-height: 1.65; }
  main { max-width: 760px; margin: 32px auto; background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 18px; padding: 36px 28px; box-sizing: border-box; }
  h1 { margin: 0 0 6px; font-size: 28px; letter-spacing: -0.02em; }
  .meta { color: #5F6672; font-size: 14px; margin-bottom: 24px; }
  h2 { font-size: 18px; margin-top: 28px; margin-bottom: 8px; }
  p, li { font-size: 15px; color: #2B303A; }
  ul { padding-left: 20px; }
  .notice { background: #FFF4EC; border: 1px solid #FFD4B3; border-radius: 12px; padding: 14px 16px; margin: 18px 0; font-size: 14.5px; }
  footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #E5E7EB; font-size: 13px; color: #5F6672; }
  a { color: #D95300; text-decoration: none; }
  a:hover { text-decoration: underline; }
`;

function renderPage(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} — JIYA ONE</title>
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <main>
    ${bodyHtml}
    <footer>
      <strong>JIYA ONE</strong> · Care, connected. · Operated by Genemax IT Solution Private Limited.<br />
      <a href="/api/v1/legal/privacy">Privacy Policy</a> · <a href="/api/v1/legal/terms">Terms of Service</a>
    </footer>
  </main>
</body>
</html>`;
}

@ApiTags('legal')
@Controller('legal')
export class LegalController {
  @Public()
  @Get('privacy')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @ApiOperation({ summary: 'Standalone public Privacy Policy for JIYA ONE' })
  getPrivacyPolicy(): string {
    return renderPage(
      'Privacy Policy',
      `
      <h1>Privacy Policy</h1>
      <div class="meta">JIYA ONE (Genemax IT Solution Private Limited) · Effective date: 30 December 2026</div>

      <p>JIYA ONE ("we", "our") is a care-coordination platform designed to help patients, families, and authorized healthcare partners organize medication reminders, appointments, and private health records.</p>

      <h2>1. Information We Collect</h2>
      <ul>
        <li><strong>Account &amp; Identity:</strong> Verified mobile phone number, display name, preferred language, timezone, and account role.</li>
        <li><strong>Optional Care Profile:</strong> Date of birth, accessibility preferences, and optional emergency contact details provided by the user.</li>
        <li><strong>Care Records:</strong> Patient-entered or provider-issued medicine schedules, reminder actions, appointment records, and daily check-ins.</li>
        <li><strong>Health Vault Files:</strong> Documents you choose to upload (PDF, PNG, JPEG, WebP up to 10 MB), along with metadata and SHA-256 checksums.</li>
        <li><strong>Device &amp; Security Metadata:</strong> Device platform, push notification registration tokens, consent records, and append-only audit logs.</li>
      </ul>

      <h2>2. How We Use &amp; Share Information</h2>
      <ul>
        <li>We use your data solely to operate JIYA ONE's care-coordination features, send reminders you configure, and enforce access permissions you explicitly grant.</li>
        <li>We do <strong>not</strong> sell your personal or health information.</li>
        <li>Family guardians and partners can access only the categories of data you explicitly consent to share, and you can revoke access at any time.</li>
      </ul>

      <h2>3. Storage, Security &amp; Privacy Safeguards</h2>
      <ul>
        <li><strong>Database Isolation:</strong> Records are stored in PostgreSQL with Row-Level Security (RLS) enforced using a restricted runtime database role.</li>
        <li><strong>Private Document Storage:</strong> Health Vault documents are stored in private Cloudflare R2 object storage with no public bucket URLs. Uploads and downloads use short-lived signed URLs (maximum 5 minutes).</li>
        <li><strong>Authentication:</strong> Phone sign-in is secured with Firebase Authentication and server-side ID-token verification including revocation checks.</li>
        <li><strong>Lock-Screen Privacy:</strong> Reminder and push notifications use generic <em>Jiya One</em> text without displaying medicine names, dosages, or medical details on the lock screen.</li>
      </ul>

      <h2>4. AI Companion (Jiva) Processing</h2>
      <p>When you ask Jiva a question, only the authorized context snippets relevant to your request are sent to our configured AI provider (OpenAI) under strict request timeouts and token limits. Jiva does not diagnose, prescribe, or modify medication instructions.</p>

      <h2>5. Retention &amp; Your Rights</h2>
      <ul>
        <li>You may review, update, revoke sharing consent for, or delete your Health Vault documents and active sessions inside JIYA ONE.</li>
        <li>Audit logs may be retained as required for security, integrity, and dispute resolution.</li>
        <li>To request account or data deletion assistance, contact your JIYA ONE pilot coordinator or Genemax IT Solution Private Limited support.</li>
      </ul>

      <div class="notice">
        <strong>Emergency Notice:</strong> JIYA ONE is not an emergency service. For chest pain, breathing difficulty, or any medical emergency in India, call <strong>108</strong> or <strong>112</strong> immediately or visit the nearest hospital.
      </div>
      `,
    );
  }

  @Public()
  @Get('terms')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @ApiOperation({ summary: 'Standalone public Terms of Service for JIYA ONE' })
  getTermsOfService(): string {
    return renderPage(
      'Terms of Service',
      `
      <h1>Terms of Service</h1>
      <div class="meta">JIYA ONE (Genemax IT Solution Private Limited) · Effective date: 30 December 2026</div>

      <p>By accessing or using the JIYA ONE mobile application or related services, you agree to these Terms of Service.</p>

      <h2>1. Care Coordination Only — Not Medical Advice</h2>
      <div class="notice">
        JIYA ONE and its AI companion <strong>Jiva</strong> are care-coordination tools only. They do <strong>not</strong> provide medical diagnoses, prescriptions, dosage adjustments, or medicine substitutions, and they do not replace qualified healthcare professionals or emergency services. For urgent symptoms in India, call <strong>108</strong> or <strong>112</strong> immediately.
      </div>

      <h2>2. Eligibility, Accounts &amp; Security</h2>
      <ul>
        <li>You are responsible for maintaining access to your registered phone number and keeping your device secure.</li>
        <li>You agree to provide accurate information when creating a patient, guardian, pharmacy, or healthcare provider profile.</li>
        <li>We may suspend accounts that attempt unauthorized access, bypass security controls, or misuse the service.</li>
      </ul>

      <h2>3. Consent &amp; Shared Access</h2>
      <ul>
        <li>Patients control who can view their care data through explicit consent grants and may revoke access at any time.</li>
        <li>Guardians and healthcare partners must access patient data strictly for authorized care-coordination purposes.</li>
        <li>Missed reminders are recorded as missed alerts only and are never treated as definitive proof that a dose was skipped.</li>
      </ul>

      <h2>4. Health Vault Uploads</h2>
      <p>You retain ownership of documents you upload to your Health Vault. Only upload lawful files you have the right to store and share (PDF, PNG, JPEG, or WebP up to 10 MB).</p>

      <h2>5. Service Availability &amp; Software Updates</h2>
      <p>We strive to keep JIYA ONE reliable, but uninterrupted availability cannot be guaranteed. In-app updates on Android are downloaded over HTTPS, checked for checksum and package integrity, and handed off to Android's standard package installer (which may require your approval).</p>

      <h2>6. Limitation of Liability</h2>
      <p>To the maximum extent permitted by applicable law, Genemax IT Solution Private Limited is not liable for indirect or consequential damages arising from reliance on reminders, AI explanations, or temporary service outages. These terms are governed by the laws of India.</p>

      <h2>7. Changes to These Terms</h2>
      <p>We may update these terms as JIYA ONE evolves. Continued use after updates are published constitutes acceptance of the revised terms.</p>
      `,
    );
  }
}
