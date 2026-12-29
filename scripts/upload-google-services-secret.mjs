#!/usr/bin/env node
/**
 * Encrypts & uploads apps/mobile/android/app/google-services.json to GitHub Actions
 * as GOOGLE_SERVICES_JSON_B64 without ever printing its contents.
 *
 * Requires:
 *   - apps/mobile/android/app/google-services.json present locally (Git-ignored)
 *   - Git credential manager authenticated for github.com
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const GS_PATH = path.resolve('apps/mobile/android/app/google-services.json');
const REPO = 'thekolli-tech/Ashvins';
const SECRET_NAME = 'GOOGLE_SERVICES_JSON_B64';

if (!fs.existsSync(GS_PATH)) {
  console.error(`[MISSING] ${GS_PATH} not found.`);
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(GS_PATH, 'utf8'));
if (raw?.project_info?.project_id !== 'jiya-one') {
  console.error('[FAIL] project_id does not match "jiya-one".');
  process.exit(1);
}
const pkgs = (raw?.client ?? [])
  .map((c) => c?.client_info?.android_client_info?.package_name)
  .filter(Boolean);
if (!pkgs.includes('com.genemax.ghealth')) {
  console.error('[FAIL] package_name "com.genemax.ghealth" not found in google-services.json.');
  process.exit(1);
}

const credOut = execSync('git credential fill', {
  input: 'protocol=https\nhost=github.com\n\n',
  encoding: 'utf8',
});
const tok = credOut
  .split(/\r?\n/)
  .find((l) => l.startsWith('password='))
  ?.slice('password='.length)
  .trim();
if (!tok) {
  console.error('[FAIL] No GitHub token available from git credential helper.');
  process.exit(1);
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jiya-gs-'));
try {
  execSync('npm init -y', { cwd: tmpDir, stdio: 'ignore' });
  execSync('npm install --silent libsodium-wrappers', { cwd: tmpDir, stdio: 'ignore' });
  const sodium = (await import(`file://${path.join(tmpDir, 'node_modules/libsodium-wrappers/dist/modules-esm/libsodium-wrappers.mjs').replace(/\\/g, '/')}`)).default;
  await sodium.ready;

  const hdr = {
    'User-Agent': 'jiya-one-gs-uploader',
    Authorization: `Bearer ${tok}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
  const pkRes = await fetch(`https://api.github.com/repos/${REPO}/actions/secrets/public-key`, { headers: hdr });
  if (!pkRes.ok) throw new Error(`public-key HTTP ${pkRes.status}`);
  const { key_id, key } = await pkRes.json();

  const b64 = fs.readFileSync(GS_PATH).toString('base64');
  const enc = sodium.crypto_box_seal(
    sodium.from_string(b64),
    sodium.from_base64(key, sodium.base64_variants.ORIGINAL),
  );
  const putRes = await fetch(`https://api.github.com/repos/${REPO}/actions/secrets/${SECRET_NAME}`, {
    method: 'PUT',
    headers: hdr,
    body: JSON.stringify({ encrypted_value: sodium.to_base64(enc, sodium.base64_variants.ORIGINAL), key_id }),
  });
  if (!putRes.ok) throw new Error(`PUT ${SECRET_NAME} HTTP ${putRes.status}`);
  console.log(`[PASS] Uploaded ${SECRET_NAME} securely (HTTP ${putRes.status}, value never printed).`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
