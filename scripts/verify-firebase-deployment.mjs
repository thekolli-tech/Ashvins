#!/usr/bin/env node
/**
 * Repeatable Firebase deployment verification for JIYA ONE.
 * Verifies live Render readiness, x-request-id, fail-closed auth, and Vercel env key names.
 * Never prints secret values.
 */
import { execSync } from 'node:child_process';

const API_BASE = process.env.JIYA_ONE_API_BASE ?? 'https://jiya-one-api.onrender.com/api/v1';

async function checkEndpoint(label, url, options = {}) {
  const res = await fetch(url, options);
  const hasReqId = Boolean(res.headers.get('x-request-id'));
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  console.log(`[HTTP ${res.status}] ${label} | x-request-id=${hasReqId}`);
  return { status: res.status, hasReqId, body };
}

async function main() {
  let failures = 0;

  // 1. Liveness
  const h = await checkEndpoint('GET /health', `${API_BASE}/health`);
  if (h.status !== 200 || h.body?.status !== 'ok' || !h.hasReqId) {
    console.log('[FAIL] /health did not return 200 ok with x-request-id');
    failures++;
  }

  // 2. Readiness
  const r = await checkEndpoint('GET /health/ready', `${API_BASE}/health/ready`);
  console.log('  dependencies:', JSON.stringify(r.body?.dependencies ?? {}));
  if (r.status !== 200 || r.body?.dependencies?.database !== 'connected') {
    console.log('[FAIL] database is not connected');
    failures++;
  }
  if (r.body?.dependencies?.firebase !== 'configured') {
    console.log('[PENDING] firebase is not yet configured on Render (expected: "configured")');
    failures++;
  }

  // 3. Unauthenticated protected route must return 401
  const u = await checkEndpoint('GET /health-documents (unauth)', `${API_BASE}/health-documents`);
  if (u.status !== 401) {
    console.log(`[FAIL] expected 401 for unauthenticated request, got ${u.status}`);
    failures++;
  }

  // 4. Invalid Bearer token must fail closed (401 when configured, 503 when unconfigured)
  const inv = await checkEndpoint('GET /health-documents (invalid Bearer)', `${API_BASE}/health-documents`, {
    headers: { Authorization: 'Bearer invalid.jwt.token.placeholder' },
  });
  if (inv.status !== 401 && inv.status !== 503) {
    console.log(`[FAIL] expected 401 or 503 for invalid Bearer token, got ${inv.status}`);
    failures++;
  } else {
    console.log(`[PASS] invalid Bearer token failed closed with HTTP ${inv.status}`);
  }

  // 5. Vercel public env key names (values never printed)
  try {
    const out = execSync('vercel env ls --project ashvins', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    for (const k of [
      'EXPO_PUBLIC_API_BASE_URL',
      'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
      'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
      'EXPO_PUBLIC_FIREBASE_API_KEY',
    ]) {
      if (out.includes(k)) console.log(`[PASS] Vercel env ${k} present`);
      else {
        console.log(`[PENDING] Vercel env ${k} missing`);
        failures++;
      }
    }
  } catch {
    console.log('[INFO] Vercel CLI check skipped (not linked or unavailable)');
  }

  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Verification script error:', err.message);
  process.exit(1);
});
