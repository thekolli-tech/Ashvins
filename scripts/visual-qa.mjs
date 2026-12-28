import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = path.resolve('artifacts/visual-qa');
fs.mkdirSync(OUT_DIR, { recursive: true });

const MOBILE_BASE = 'http://localhost:8081';
const ADMIN_BASE = 'http://localhost:5173';
const PHARMACY_BASE = 'http://localhost:5174';
const API_HEALTH = 'http://localhost:3000/api/v1/health';

const MOBILE_ROUTES = [
  { name: '01-welcome', path: '/welcome' },
  { name: '02-phone', path: '/phone' },
  { name: '03-otp', path: '/otp' },
  { name: '04-onboarding', path: '/onboarding' },
  { name: '05-patient-home', path: '/home' },
  { name: '06-patient-today', path: '/today' },
  { name: '07-patient-medicines', path: '/medicines' },
  { name: '08-patient-appointments', path: '/appointments' },
  { name: '09-patient-vault', path: '/vault' },
  { name: '10-patient-jiva', path: '/skydive' },
  { name: '11-patient-permissions', path: '/permissions' },
  { name: '12-guardian-home', path: '/(guardian)/home' },
  { name: '13-guardian-checkins', path: '/(guardian)/checkins' },
  { name: '14-guardian-care-plan', path: '/(guardian)/care-plan' },
];

async function waitForUrl(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 800));
  }
  return false;
}

async function run() {
  const report = {
    timestamp: new Date().toISOString(),
    servers: {},
    captures: [],
    consoleErrors: [],
    pageErrors: [],
    overflowIssues: [],
  };

  for (const [label, url] of [
    ['api', API_HEALTH],
    ['admin', ADMIN_BASE],
    ['pharmacy', PHARMACY_BASE],
    ['mobile', MOBILE_BASE],
  ]) {
    report.servers[label] = await waitForUrl(url);
    console.log(`Server ${label} (${url}): ${report.servers[label] ? 'READY' : 'UNREACHABLE'}`);
  }

  const browser = await chromium.launch({ headless: true });

  // 1. Mobile viewports (light & dark on 390x844, plus 360x800 and 412x915 key checks)
  const captureMobileSet = async (label, viewport, dark = false, routes = MOBILE_ROUTES) => {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();

    if (dark) {
      await page.addInitScript(() => {
        window.localStorage.setItem('jiya-one-theme-mode', 'dark');
      });
    } else {
      await page.addInitScript(() => {
        window.localStorage.setItem('jiya-one-theme-mode', 'light');
      });
    }

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore expected 401 when unauthenticated preview hits protected endpoints
        if (!text.includes('401') && !text.includes('Failed to fetch') && !text.includes('ERR_CONNECTION_REFUSED')) {
          report.consoleErrors.push({ label, text });
        }
      }
    });
    page.on('pageerror', (err) => {
      report.pageErrors.push({ label, text: String(err) });
    });

    for (const r of routes) {
      const targetUrl = `${MOBILE_BASE}${r.path}`;
      try {
        await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 20000 });
        await page.waitForTimeout(700);
        const overflow = await page.evaluate(() => {
          return {
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
          };
        });
        if (overflow.scrollWidth > overflow.clientWidth + 2) {
          report.overflowIssues.push({
            label,
            route: r.path,
            ...overflow,
          });
        }
        const file = path.join(OUT_DIR, `${label}-${r.name}.png`);
        await page.screenshot({ path: file, fullPage: true });
        report.captures.push(path.relative(process.cwd(), file));
      } catch (err) {
        console.warn(`Failed ${label} ${r.path}: ${err.message}`);
      }
    }
    await context.close();
  };

  if (report.servers.mobile) {
    await captureMobileSet('mobile-390-light', { width: 390, height: 844 }, false);
    await captureMobileSet('mobile-390-dark', { width: 390, height: 844 }, true, [
      MOBILE_ROUTES[0],
      MOBILE_ROUTES[4],
      MOBILE_ROUTES[5],
      MOBILE_ROUTES[9],
      MOBILE_ROUTES[11],
    ]);
    await captureMobileSet('mobile-360-light', { width: 360, height: 800 }, false, [
      MOBILE_ROUTES[0],
      MOBILE_ROUTES[4],
      MOBILE_ROUTES[6],
    ]);
    await captureMobileSet('mobile-412-light', { width: 412, height: 915 }, false, [
      MOBILE_ROUTES[0],
      MOBILE_ROUTES[4],
    ]);
  }

  // 2. Admin portal (desktop & tablet)
  if (report.servers.admin) {
    for (const [label, viewport] of [
      ['admin-desktop', { width: 1440, height: 900 }],
      ['admin-tablet', { width: 768, height: 1024 }],
    ]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      await page.goto(ADMIN_BASE, { waitUntil: 'networkidle', timeout: 20000 });
      await page.waitForTimeout(500);
      for (const nav of ['Dashboard', 'Partner Verification', 'Users & Roles', 'Audit Logs', 'Security & RLS']) {
        const btn = page.getByRole('button', { name: new RegExp(nav, 'i') }).first();
        if (await btn.isVisible().catch(() => false)) {
          await btn.click();
          await page.waitForTimeout(300);
        }
        const safe = nav.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const file = path.join(OUT_DIR, `${label}-${safe}.png`);
        await page.screenshot({ path: file, fullPage: true });
        report.captures.push(path.relative(process.cwd(), file));
      }
      await context.close();
    }
  }

  // 3. Pharmacy portal (desktop & tablet)
  if (report.servers.pharmacy) {
    for (const [label, viewport] of [
      ['pharmacy-desktop', { width: 1440, height: 900 }],
      ['pharmacy-tablet', { width: 768, height: 1024 }],
    ]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      await page.goto(PHARMACY_BASE, { waitUntil: 'networkidle', timeout: 20000 });
      await page.waitForTimeout(500);
      for (const nav of ['Overview', 'Refill Requests', 'Inventory & Stock', 'Store Profile']) {
        const btn = page.getByRole('button', { name: new RegExp(nav, 'i') }).first();
        if (await btn.isVisible().catch(() => false)) {
          await btn.click();
          await page.waitForTimeout(300);
        }
        const safe = nav.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const file = path.join(OUT_DIR, `${label}-${safe}.png`);
        await page.screenshot({ path: file, fullPage: true });
        report.captures.push(path.relative(process.cwd(), file));
      }
      await context.close();
    }
  }

  await browser.close();

  const reportPath = path.join(OUT_DIR, 'qa-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`\nCaptured ${report.captures.length} screenshots -> ${OUT_DIR}`);
  console.log(`Overflow issues: ${report.overflowIssues.length}`);
  console.log(`Console errors: ${report.consoleErrors.length}`);
  console.log(`Page errors: ${report.pageErrors.length}`);
  if (report.overflowIssues.length) console.log('OVERFLOW:', JSON.stringify(report.overflowIssues));
  if (report.pageErrors.length) console.log('PAGE_ERRORS:', JSON.stringify(report.pageErrors));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
