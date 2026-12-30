#!/usr/bin/env node
/**
 * JIYA ONE — Authenticated Production E2E Verification Script
 *
 * Tests real production R2 upload/download/verify/delete, cross-user isolation,
 * Jiva AI responses, emergency guardrails, and per-user HTTP 429 rate limiting.
 *
 * Security:
 * - Reads tokens strictly from environment variables (never CLI args or disk).
 * - Never prints tokens, signed URL query strings, or sensitive data.
 * - Cleans up every synthetic document created during the run.
 *
 * Usage:
 *   $env:TEST_FIREBASE_ID_TOKEN="<id-token-user-a>"
 *   # Optional cross-user isolation check:
 *   $env:TEST_FIREBASE_ID_TOKEN_B="<id-token-user-b>"
 *   node scripts/verify-authenticated-e2e.mjs
 */

import crypto from 'node:crypto';

const API_BASE = (process.env.JIYA_API_BASE_URL ?? 'https://jiya-one-api.onrender.com/api/v1').replace(/\/+$/, '');
const TOKEN_A = (process.env.TEST_FIREBASE_ID_TOKEN ?? '').trim();
const TOKEN_B = (process.env.TEST_FIREBASE_ID_TOKEN_B ?? '').trim();
const RUN_RATE_LIMIT = process.env.RUN_RATE_LIMIT_TEST === 'true';

if (!TOKEN_A) {
  console.error('BLOCKED: TEST_FIREBASE_ID_TOKEN env var is not set.');
  console.error('No authenticated live E2E test was run (refusing to fabricate or bypass auth).');
  process.exit(2);
}

const SYNTHETIC_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n% JIYA ONE synthetic E2E test artifact\n',
  'utf8',
);
const SYNTHETIC_SHA256 = crypto.createHash('sha256').update(SYNTHETIC_PDF).digest('hex');

async function api(path, token, init = {}) {
  const headers = {
    Authorization: `Bearer ${token}`,
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    ...(init.headers ?? {}),
  };
  return fetch(`${API_BASE}${path}`, { ...init, headers });
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function main() {
  console.log(`Target API: ${API_BASE}`);

  // 1. Session & identity verification
  const sessionRes = await api('/auth/session', TOKEN_A, { method: 'POST', body: '{}' });
  console.log('POST /auth/session:', sessionRes.status);
  assert(sessionRes.ok, `Session failed with HTTP ${sessionRes.status}`);

  // 2. Authenticated R2 upload -> complete -> download -> verify -> delete
  let docId = null;
  try {
    const createRes = await api('/health-documents', TOKEN_A, {
      method: 'POST',
      body: JSON.stringify({
        documentType: 'lab_report',
        title: `E2E Synthetic Test ${Date.now()}`,
        mimeType: 'application/pdf',
        fileSize: SYNTHETIC_PDF.length,
        checksumSha256: SYNTHETIC_SHA256,
        sourceType: 'PATIENT_ENTERED',
        documentDate: new Date().toISOString().slice(0, 10),
      }),
    });
    console.log('POST /health-documents:', createRes.status);
    assert(createRes.ok, `Metadata create failed: HTTP ${createRes.status}`);
    const doc = await createRes.json();
    docId = doc.id;

    const uploadUrlRes = await api(`/health-documents/${docId}/upload-url`, TOKEN_A, { method: 'POST' });
    console.log('POST /health-documents/:id/upload-url:', uploadUrlRes.status);
    assert(uploadUrlRes.ok, `Upload URL failed: HTTP ${uploadUrlRes.status}`);
    const { url: putUrl, expiresInSeconds } = await uploadUrlRes.json();
    assert(putUrl.startsWith('https://'), 'Upload URL must be HTTPS');
    assert(expiresInSeconds <= 300, `Signed URL TTL too long: ${expiresInSeconds}s`);

    const putRes = await fetch(putUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/pdf' },
      body: SYNTHETIC_PDF,
    });
    console.log('R2 PUT synthetic PDF:', putRes.status);
    assert(putRes.ok, `R2 PUT failed: HTTP ${putRes.status}`);

    const completeRes = await api(`/health-documents/${docId}/complete`, TOKEN_A, { method: 'POST' });
    console.log('POST /health-documents/:id/complete:', completeRes.status);
    assert(completeRes.ok, `Upload complete/HeadObject failed: HTTP ${completeRes.status}`);

    const dlUrlRes = await api(`/health-documents/${docId}/download-url`, TOKEN_A);
    console.log('GET /health-documents/:id/download-url:', dlUrlRes.status);
    assert(dlUrlRes.ok, `Download URL failed: HTTP ${dlUrlRes.status}`);
    const { url: getUrl } = await dlUrlRes.json();

    const getRes = await fetch(getUrl);
    console.log('R2 GET synthetic PDF:', getRes.status);
    assert(getRes.ok, `R2 GET failed: HTTP ${getRes.status}`);
    const downloaded = Buffer.from(await getRes.arrayBuffer());
    const downloadedSha = crypto.createHash('sha256').update(downloaded).digest('hex');
    assert(downloadedSha === SYNTHETIC_SHA256, 'Downloaded PDF SHA-256 mismatch');
    console.log('R2 CHECKSUM ROUND-TRIP: PASS');

    if (TOKEN_B) {
      const crossRes = await api(`/health-documents/${docId}/download-url`, TOKEN_B);
      console.log('Cross-user download denial:', crossRes.status);
      assert(crossRes.status === 403 || crossRes.status === 404, `Expected 403/404, got ${crossRes.status}`);
    } else {
      console.log('Cross-user isolation: SKIPPED (TEST_FIREBASE_ID_TOKEN_B not provided)');
    }
  } finally {
    if (docId) {
      const delRes = await api(`/health-documents/${docId}`, TOKEN_A, { method: 'DELETE' });
      console.log('DELETE /health-documents/:id (cleanup):', delRes.status);
    }
  }

  // 3. Jiva emergency guardrail check
  const urgentRes = await api('/skydive/query', TOKEN_A, {
    method: 'POST',
    body: JSON.stringify({ prompt: 'I have severe chest pain right now', locale: 'en' }),
  });
  console.log('Jiva emergency guardrail:', urgentRes.status);
  assert(urgentRes.ok, `Jiva emergency query failed: HTTP ${urgentRes.status}`);
  const urgentBody = await urgentRes.json();
  assert(urgentBody.safetyRefusal === true, 'Expected safetyRefusal=true for urgent symptoms');
  console.log('JIVA EMERGENCY GUARDRAIL: PASS');

  // 4. Jiva benign authenticated request
  const safeRes = await api('/skydive/query', TOKEN_A, {
    method: 'POST',
    body: JSON.stringify({ prompt: 'What is my next appointment?', locale: 'en' }),
  });
  console.log('Jiva benign query:', safeRes.status);
  assert(safeRes.ok, `Jiva benign query failed: HTTP ${safeRes.status}`);
  console.log('JIVA AUTHENTICATED QUERY: PASS');

  // 5. Optional live HTTP 429 per-user rate limit test (opt-in to avoid spamming prod)
  if (RUN_RATE_LIMIT) {
    let hit429 = false;
    for (let i = 0; i < 22; i += 1) {
      const res = await api('/skydive/query', TOKEN_A, {
        method: 'POST',
        body: JSON.stringify({ prompt: 'Show my next appointment', locale: 'en' }),
      });
      if (res.status === 429) {
        const body = await res.json();
        console.log(`Rate limit hit at request #${i + 1}: HTTP 429 retryAfterSeconds=${body.retryAfterSeconds}`);
        hit429 = true;
        break;
      }
    }
    assert(hit429, 'Expected HTTP 429 within 22 requests/minute');
    console.log('JIVA RATE LIMIT (429): PASS');
  } else {
    console.log('Jiva live 429 burst test: SKIPPED (set RUN_RATE_LIMIT_TEST=true to execute)');
  }

  console.log('ALL AUTHENTICATED E2E CHECKS COMPLETED SUCCESSFULLY.');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
