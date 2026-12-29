#!/usr/bin/env node
/**
 * Privacy-safe Firebase configuration validator for JIYA ONE.
 * Never prints API keys, private keys, client emails, or raw JSON contents.
 *
 * Usage:
 *   node scripts/validate-firebase-config.mjs
 *   node scripts/validate-firebase-config.mjs --service-account C:/path/to/sa.json
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const EXPECTED_PROJECT_ID = 'jiya-one';
const EXPECTED_PACKAGE = 'com.genemax.ghealth';
const GS_PATH = path.resolve('apps/mobile/android/app/google-services.json');

const args = process.argv.slice(2);
const saFlagIdx = args.indexOf('--service-account');
const saPath = saFlagIdx >= 0 ? args[saFlagIdx + 1] : undefined;

let ok = true;
const pass = (label, detail = '') => console.log(`[PASS] ${label}${detail ? ` — ${detail}` : ''}`);
const fail = (label, detail = '') => {
  ok = false;
  console.log(`[MISSING/FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
};

// 1. google-services.json
if (!fs.existsSync(GS_PATH)) {
  fail('google-services.json', `Not found at ${GS_PATH}`);
} else {
  try {
    const raw = JSON.parse(fs.readFileSync(GS_PATH, 'utf8'));
    const projectId = raw?.project_info?.project_id;
    const pkgs = Array.isArray(raw?.client)
      ? raw.client.map((c) => c?.client_info?.android_client_info?.package_name).filter(Boolean)
      : [];

    if (projectId === EXPECTED_PROJECT_ID) {
      pass('google-services.json project_id', `matches "${EXPECTED_PROJECT_ID}"`);
    } else {
      fail('google-services.json project_id', `expected "${EXPECTED_PROJECT_ID}", got "${projectId ?? 'none'}"`);
    }

    if (pkgs.includes(EXPECTED_PACKAGE)) {
      pass('google-services.json package_name', `contains "${EXPECTED_PACKAGE}"`);
    } else {
      fail('google-services.json package_name', `expected "${EXPECTED_PACKAGE}"`);
    }

    try {
      execSync('git check-ignore -q apps/mobile/android/app/google-services.json');
      pass('google-services.json git-ignored', 'strictly ignored by .gitignore');
    } catch {
      fail('google-services.json git-ignored', 'NOT ignored — add to .gitignore immediately');
    }
  } catch {
    fail('google-services.json', 'Invalid JSON format');
  }
}

// 2. Optional service-account JSON check (no values printed)
if (saPath) {
  const resolved = path.resolve(saPath);
  if (!fs.existsSync(resolved)) {
    fail('Service account JSON', 'File not found');
  } else {
    try {
      const sa = JSON.parse(fs.readFileSync(resolved, 'utf8'));
      if (sa?.type === 'service_account') pass('Service account type', 'service_account');
      else fail('Service account type', 'expected "service_account"');

      if (sa?.project_id === EXPECTED_PROJECT_ID) pass('Service account project_id', `matches "${EXPECTED_PROJECT_ID}"`);
      else fail('Service account project_id', `expected "${EXPECTED_PROJECT_ID}"`);

      if (typeof sa?.client_email === 'string' && sa.client_email.includes('@')) {
        pass('Service account client_email', 'present & formatted (value hidden)');
      } else {
        fail('Service account client_email', 'missing or malformed');
      }

      if (
        typeof sa?.private_key === 'string' &&
        sa.private_key.includes('BEGIN PRIVATE KEY') &&
        sa.private_key.includes('END PRIVATE KEY')
      ) {
        pass('Service account private_key', 'valid PEM boundaries (value hidden)');
      } else {
        fail('Service account private_key', 'missing or malformed PEM');
      }
    } catch {
      fail('Service account JSON', 'Invalid JSON format');
    }
  }
} else {
  console.log('[INFO] Pass --service-account <path> to validate a downloaded Firebase Admin JSON locally.');
}

// 3. Local .env key-name check (values never read/printed)
const envPath = path.resolve('.env');
if (fs.existsSync(envPath)) {
  const keys = new Set(
    fs
      .readFileSync(envPath, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.match(/^([A-Z0-9_]+)=/)?.[1])
      .filter(Boolean),
  );
  for (const req of [
    'FIREBASE_PROJECT_ID',
    'FIREBASE_CLIENT_EMAIL',
    'FIREBASE_PRIVATE_KEY',
    'EXPO_PUBLIC_FIREBASE_API_KEY',
    'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
    'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  ]) {
    if (keys.has(req)) pass(`.env key ${req}`, 'present (value hidden)');
    else console.log(`[INFO] .env key ${req} — not set locally`);
  }
}

process.exit(ok ? 0 : 1);
