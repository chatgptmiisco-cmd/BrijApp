// Loads each page at several viewport/DPR combinations, scrolls to trigger lazy images, and reports for every <img>:
// which file the browser chose, its natural size, its rendered size and the sharpness ratio natural / (rendered x DPR).
// A ratio >= 1 means a device pixel per image pixel or better (sharp). Run: node scripts/image-audit.mjs [base]
import puppeteer from 'puppeteer-core';
const base = process.argv[2] ?? 'http://localhost:3100';
const pages = ['/', '/hi/', '/credits/'];
const configs = [['desktop 1440@1x', 1440, 900, 1], ['desktop 1440@2x', 1440, 900, 2], ['tablet 820@2x', 820, 1180, 2], ['phone 390@3x', 390, 844, 3], ['wide 2560@1x', 2560, 1440, 1]];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
let bad = 0;
for (const [name, w, h, dpr] of configs) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: dpr });
  const fails = []; p.on('requestfailed', (r) => fails.push(r.url())); p.on('response', (r) => r.status() >= 400 && fails.push(r.status() + ' ' + r.url()));
  for (const path of pages) {
    await p.goto(base + path, { waitUntil: 'networkidle0' });
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += 500) { await p.evaluate((yy) => (window.__lenis ? window.__lenis.scrollTo(yy, { immediate: true }) : window.scrollTo(0, yy)), y); await new Promise((r) => setTimeout(r, 120)); }
    await new Promise((r) => setTimeout(r, 800));
    const imgs = await p.evaluate(() => [...document.querySelectorAll('img')].filter((i) => i.currentSrc.includes('/photos/')).map((i) => {
      const r = i.getBoundingClientRect(); const cs = getComputedStyle(i);
      const aspect = i.naturalWidth / i.naturalHeight;
      // object-fit: cover paints the image at least as large as the box in both directions
      const paintedCssW = Math.max(r.width, r.height * aspect);
      return { src: i.currentSrc.split('/photos/')[1], ok: i.complete && i.naturalWidth > 0, paintedCssW, hidden: r.width === 0 || cs.visibility === 'hidden', blurred: cs.filter.includes('blur'), box: `${Math.round(r.width)}x${Math.round(r.height)}` };
    }));
    const seen = new Map(); for (const i of imgs) seen.set(i.src, i);
    for (const i of seen.values()) {
      if (i.blurred) continue; // decorative blurred atmosphere, not meant to be sharp
      const px = +i.src.match(/-(\d+)\.(avif|webp)$/)[1]; // real pixel width of the chosen file
      const sharp = px / (i.paintedCssW * dpr);
      const flag = !i.ok ? 'BROKEN' : (sharp < 0.9 && !i.hidden ? 'SOFT' : 'ok');
      if (flag !== 'ok') bad++;
      if (flag !== 'ok' || process.env.VERBOSE) console.log(`${name} ${path} ${flag} ${i.src} file ${px}px painted ${Math.round(i.paintedCssW)}css x${dpr} => ${sharp.toFixed(2)}`);
    }
    console.log(`${name} ${path}: ${seen.size} distinct photos, failed requests ${fails.length}`);
  }
  await p.close();
}
console.log(bad ? `${bad} issues` : 'no soft or broken images');
await b.close();
