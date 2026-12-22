// Visual test: opens the built site in Chrome at desktop, tablet and phone sizes, scrolls through it and saves screenshots.
// Usage: node scripts/shots.mjs [baseUrl] [path]   (needs the site served, e.g. `npm run start`)
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:3100';
const PATH = process.argv[3] ?? '/';
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SIZES = [
  { name: 'desktop', width: 1440, height: 900, mobile: false },
  { name: 'tablet', width: 820, height: 1180, mobile: true },
  { name: 'phone', width: 390, height: 844, mobile: true },
];
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const tag = PATH.includes('hi') ? 'hi-' : '';
mkdirSync('shots', { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
const report = [];
for (const s of SIZES) {
  if (only && !only.includes(s.name)) continue;
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', (r) => errors.push('request failed: ' + r.url()));
  await page.setViewport({ width: s.width, height: s.height, deviceScaleFactor: 1, isMobile: s.mobile, hasTouch: s.mobile });
  await page.goto(BASE + PATH, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 3200));
  let y = 0, n = 0;
  const total = async () => page.evaluate(() => document.documentElement.scrollHeight);
  const step = Math.round(s.height * 0.8);
  while (y < (await total()) + 1 && n < 80) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await new Promise((r) => setTimeout(r, 900));
    await page.screenshot({ path: `shots/${tag}${s.name}-${String(n).padStart(2, '0')}.png` });
    y += step; n++;
  }
  const over = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, h: document.documentElement.scrollHeight }));
  report.push({ size: s.name, shots: n, overflowX: over.sw > over.cw, scrollWidth: over.sw, clientWidth: over.cw, pageHeight: over.h, errors: [...new Set(errors)].slice(0, 8) });
  await page.close();
}
await browser.close();
console.log(JSON.stringify(report, null, 2));
