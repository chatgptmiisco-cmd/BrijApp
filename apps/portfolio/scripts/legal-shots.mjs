import puppeteer from 'puppeteer-core';
const base = process.argv[2] ?? 'http://localhost:3100';
const paths = ['/privacy/', '/terms/', '/child-safety/', '/delete-account/', '/hi/privacy/', '/hi/delete-account/'];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const [name, w, h] of [['desktop', 1440, 900], ['phone', 390, 844]]) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h });
  const errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('requestfailed', (r) => errs.push(r.url()));
  for (const path of paths) {
    const res = await p.goto(base + path, { waitUntil: 'networkidle0' });
    const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    console.log(name, path, res.status(), 'overflow', ov, 'errors', errs.length);
    await p.screenshot({ path: `shots/legal-${name}-${path.replace(/\//g, '_')}.png`, fullPage: path.includes('delete') || name === 'phone' ? false : false });
  }
  await p.goto(base + '/', { waitUntil: 'networkidle0' });
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await new Promise(r => setTimeout(r, 800));
  await p.screenshot({ path: `shots/legal-${name}-footer.png` });
}
await b.close();
