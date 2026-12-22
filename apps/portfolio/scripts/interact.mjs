// Interaction and reduced-motion checks against the served site. Prints PASS/FAIL lines.
import puppeteer from 'puppeteer-core';
const BASE = process.argv[2] ?? 'http://localhost:3100';
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
const out = [];
const check = (name, ok, extra = '') => out.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  (' + extra + ')' : ''}`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// --- desktop
let page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await page.goto(BASE + '/', { waitUntil: 'networkidle0' });
await wait(2500);
check('nav is transparent at the top', await page.$eval('header', (h) => !h.className.includes('bg-ivory/92')));
await page.evaluate(() => window.scrollTo(0, 600)); await wait(800);
check('nav turns solid after scrolling', await page.$eval('header', (h) => h.className.includes('bg-ivory/92')));

// pinned discover section: pin spacer exists and the track moves sideways
const x0 = await page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('#explore [data-panel]').parentElement).transform).m41);
const top = await page.evaluate(() => document.querySelector('#explore').getBoundingClientRect().top + scrollY);
await page.evaluate((t) => window.scrollTo(0, t + 1200), top); await wait(1200);
const x1 = await page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('#explore [data-panel]').parentElement).transform).m41);
check('discover track slides sideways while pinned', x1 < x0 - 200, `x ${Math.round(x0)} -> ${Math.round(x1)}`);

// features: active phone changes with scroll
const ftop = await page.evaluate(() => document.querySelector('#features').getBoundingClientRect().top + scrollY);
const activeAt = async (y) => { await page.evaluate((v) => window.scrollTo(0, v), y); await wait(1100); return page.evaluate(() => [...document.querySelectorAll('#features nav[aria-label] button')].findIndex((b) => b.getAttribute('aria-current') === 'true')); };
const a1 = await activeAt(ftop + 400), a2 = await activeAt(ftop + 400 + 2 * 790), a3 = await activeAt(ftop + 400 + 5 * 790);
check('feature phone follows the scroll', a1 < a2 && a2 < a3, `active ${a1} -> ${a2} -> ${a3}`);
await page.evaluate(() => document.querySelectorAll('#features nav[aria-label] button')[7].click()); await wait(1800);
check('feature dots jump to a feature', (await page.evaluate(() => [...document.querySelectorAll('#features nav[aria-label] button')].findIndex((b) => b.getAttribute('aria-current') === 'true'))) >= 6);

// shravan: choosing a story changes the title
const stop = await page.evaluate(() => document.querySelector('#shravan').getBoundingClientRect().top + scrollY);
await page.evaluate((t) => window.scrollTo(0, t), stop); await wait(900);
await page.evaluate(() => [...document.querySelectorAll('#shravan ul button')][1].click()); await wait(400);
check('shravan story chooser works', (await page.$eval('#shravan .font-display.mt-1', (e) => e.textContent)) === 'Mansi Ganga');

// heritage: tab selection
const htop = await page.evaluate(() => document.querySelector('#heritage').getBoundingClientRect().top + scrollY);
await page.evaluate((t) => window.scrollTo(0, t), htop); await wait(900);
await page.evaluate(() => document.querySelectorAll('#heritage [role=tab]')[5].click()); await wait(400);
check('heritage tabs switch (routes note shown)', await page.evaluate(() => document.querySelector('#heritage-panel').textContent.includes('21 km')));

// language link
check('Hindi link present', await page.evaluate(() => !!document.querySelector('a[href="/hi/"]')));
await page.close();

// --- phone: menu
page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await page.goto(BASE + '/', { waitUntil: 'networkidle0' }); await wait(1500);
await page.click('button[aria-label="Menu"]'); await wait(700);
check('phone menu opens', await page.$eval('button[aria-expanded]', (b) => b.getAttribute('aria-expanded') === 'true'));
const links = await page.$$eval('header ul a', (as) => as.map((a) => a.getAttribute('href')));
check('phone menu has 5 links', links.filter(Boolean).length >= 5, links.join(','));
await page.close();

// --- reduced motion: content visible, nothing pinned
page = await browser.newPage();
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.setViewport({ width: 1440, height: 900 });
await page.goto(BASE + '/', { waitUntil: 'networkidle0' }); await wait(1200);
const rm = await page.evaluate(() => ({
  pinned: !!document.querySelector('[data-pinned]'),
  heroH1: getComputedStyle(document.querySelector('h1 .word-mask > span')).opacity,
  lenis: document.documentElement.classList.contains('lenis'),
  hidden: [...document.querySelectorAll('[data-reveal]')].filter((e) => getComputedStyle(e).opacity === '0').length,
  floaty: getComputedStyle(document.querySelector('.floaty')).animationName,
}));
check('reduced motion: no pinning, no smooth scroll, text visible, no float', !rm.pinned && !rm.lenis && rm.heroH1 === '1' && rm.hidden === 0 && rm.floaty === 'none', JSON.stringify(rm));
await page.close();
await browser.close();
console.log(out.join('\n'));
