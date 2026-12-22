// Pure HTML -> facts extraction (no network). Only what a page states is returned; nothing is guessed.
const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ', '&ndash;': '-', '&mdash;': '-', '&rsquo;': "'", '&lsquo;': "'", '&ldquo;': '"', '&rdquo;': '"', '&hellip;': '...' };
const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&[a-z#0-9]+;/gi, (m) => ENT[m.toLowerCase()] ?? ' ');
const squash = (s) => s.replace(/\s+/g, ' ').trim();

export function visibleText(html) {
  return squash(decode(html
    .replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|br|section|article|address)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\n\s*/g, '\n'));
}

const meta = (html, name) => {
  const re = new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*>`, 'i');
  const tag = re.exec(html)?.[0];
  const c = tag && /content=["']([^"']*)["']/i.exec(tag);
  return c ? squash(decode(c[1])) : null;
};

export const PHONE_RX = /(?:\+?91[\s-]?)?(?:\(?0\d{2,4}\)?[\s-]?\d{6,8}|[6-9]\d{4}[\s-]?\d{5}|[6-9]\d{9})/g;
const GENERIC_MAIL = /^(example|test|you|name|email|your|user|someone|john|jane|admin@wordpress|wordpress@)/i;

export function cleanPhones(list) {
  const seen = new Set(); const out = [];
  for (const raw of list) {
    const d = raw.replace(/\D/g, '').replace(/^0091/, '91');
    const national = d.length === 12 && d.startsWith('91') ? d.slice(2) : d.startsWith('0') ? d.slice(1) : d;
    if (national.length < 8 || national.length > 11) continue;
    if (/^(\d)\1{7,}$/.test(national)) continue;
    if (seen.has(national)) continue;
    seen.add(national); out.push(squash(raw));
  }
  return out;
}

function jsonLd(html) {
  const out = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1].trim());
      const walk = (n) => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { out.push(n); if (n['@graph']) walk(n['@graph']); } };
      walk(j);
    } catch { /* invalid JSON-LD: ignore */ }
  }
  return out.filter((n) => /Organization|NGO|LocalBusiness|Place|NonprofitOrganization|CivicStructure/i.test([].concat(n['@type'] ?? []).join(' ')));
}

export function extractPage(html, url) {
  const title = squash(decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? ''));
  const text = visibleText(html);
  const heads = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map((m) => squash(decode(m[1].replace(/<[^>]+>/g, ' ')))).filter((h) => h.length > 2 && h.length < 120).slice(0, 25);
  const tel = [...html.matchAll(/href=["']tel:([^"']+)["']/gi)].map((m) => decodeURIComponent(m[1]));
  const mail = [...html.matchAll(/href=["']mailto:([^"'?]+)/gi)].map((m) => decodeURIComponent(m[1]).trim());
  const wa = [...html.matchAll(/(?:wa\.me\/|api\.whatsapp\.com\/send\/?\?(?:[^"']*&)?phone=|whatsapp:\/\/send\?phone=)(\d{10,15})/gi)].map((m) => m[1]);
  const textMails = [...text.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)].map((m) => m[0]).filter((e) => !/\.(png|jpe?g|gif|svg|webp)$/i.test(e));
  const ld = jsonLd(html).map((n) => ({
    name: n.name, description: n.description, telephone: n.telephone, email: n.email, foundingDate: n.foundingDate,
    address: typeof n.address === 'object' ? [n.address.streetAddress, n.address.addressLocality, n.address.addressRegion, n.address.postalCode].filter(Boolean).join(', ') : n.address,
    pin: typeof n.address === 'object' ? n.address.postalCode : null, sameAs: n.sameAs,
  }));
  const social = {};
  for (const m of html.matchAll(/href=["'](https?:\/\/(?:www\.)?(facebook|instagram|youtube|twitter|x|linkedin)\.com\/[^"'#?\s]+)/gi)) {
    const k = m[2].toLowerCase() === 'x' ? 'twitter' : m[2].toLowerCase();
    if (!social[k] && !/sharer|share\?|intent|plugins|tr\?|login/i.test(m[1])) social[k] = m[1];
  }
  const labelled = (rx) => { const m = rx.exec(text); return m ? squash(m[1]).slice(0, 160) : null; };
  const reg = labelled(/(?:registration|regd?\.?|registered)\s*(?:no\.?|number|#)\s*[:\-]?\s*([A-Z0-9][A-Za-z0-9/\-.]{3,30})/i);
  const darpan = labelled(/(?:NGO\s*)?Darpan\s*(?:Unique\s*)?(?:ID|No\.?)\s*[:\-]?\s*([A-Z]{2}\/\d{4}\/\d{5,8})/i);
  const certs = [];
  if (/\b12\s?A\b/i.test(text)) certs.push('12A');
  if (/\b80\s?G\b/i.test(text)) certs.push('80G');
  if (/\bFCRA\b/.test(text)) certs.push('FCRA');
  const pins = [...text.matchAll(/\b[1-8]\d{5}\b/g)].map((m) => m[0]);
  const addrBlock = (() => {
    const m = /(?:^|\n)\s*(?:address|office|registered office|head ?office|our address)\s*[:\-]?\s*\n?([^\n]{15,220})/i.exec(text);
    return m ? squash(m[1]) : null;
  })();
  const phoneText = [...text.matchAll(PHONE_RX)].map((m) => m[0]);
  const lower = text.toLowerCase();
  const help = {
    volunteer: /(become a volunteer|volunteer with us|volunteer opportunit|join (?:us )?as (?:a )?volunteer|volunteers? (?:are )?(?:welcome|needed|wanted)|volunteer registration|internship)/i.test(text),
    services: /(pro[- ]?bono|professional volunteers?|skill(?:s|ed)? (?:volunteer|based)|offer your (?:skills|expertise|services)|doctors? (?:can )?volunteer)/i.test(text),
    goods: /(donate (?:your |some )?(?:old |green )?(?:fodder|grass|clothes|books|food|grain|fodder|blankets|goods|items|toys|medicines)|in[- ]kind (?:donation|support)|donation of (?:clothes|books|food|grain|fodder)|(?:green )?fodder (?:donation|seva)|gau[- ]?grass)/i.test(text),
    donate: /(donate|donation|contribute|support us|give)/i.test(lower) && /(80\s?g|bank|upi|qr|donate now|ways to donate|how to donate|dan\b|daan)/i.test(text),
  };
  const dateStr = meta(html, 'article:modified_time') ?? meta(html, 'og:updated_time');
  return {
    url, title, metaDescription: meta(html, 'description') ?? meta(html, 'og:description'), ogSiteName: meta(html, 'og:site_name'),
    headings: heads, text: text.slice(0, 5000), tel, mail, wa, textMails, phoneText: phoneText.slice(0, 15), ld, social,
    reg, darpan, certs, pins: [...new Set(pins)].slice(0, 5), addrBlock, help, modified: dateStr, chars: text.length,
  };
}

const LINK_RX = /about|who-we|our-story|mission|vision|contact|reach-us|volunteer|get-involved|join|how-to-help|ways-to|help|support-us|donat|programme|program|our-work|what-we-do|activit|initiative|project|registration|legal|transparency|trust|gaushala|seva/i;
export function discoverLinks(html, base) {
  const origin = new URL(base);
  const scored = new Map();
  for (const m of html.matchAll(/<a\s[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,160}?)<\/a>/gi)) {
    let u;
    try { u = new URL(decode(m[1]), base); } catch { continue; }
    if (u.host.replace(/^www\./, '') !== origin.host.replace(/^www\./, '') || !/^https?:$/.test(u.protocol)) continue;
    if (/\.(pdf|jpe?g|png|gif|zip|docx?|xlsx?|mp4|mp3)$/i.test(u.pathname)) continue;
    const label = squash(decode(m[2].replace(/<[^>]+>/g, ' ')));
    if (!LINK_RX.test(u.pathname + ' ' + label)) continue;
    const s = (/contact|reach/i.test(u.pathname + label) ? 5 : 0) + (/about|who-we|mission|story/i.test(u.pathname + label) ? 4 : 0) + (/volunteer|get-involved|join|how-to-help|ways/i.test(u.pathname + label) ? 3 : 0) + (/work|programme|program|activit|project|initiative/i.test(u.pathname + label) ? 2 : 0) + (/registration|legal|transparency/i.test(u.pathname + label) ? 1 : 0);
    u.hash = '';
    scored.set(u.toString(), Math.max(s, scored.get(u.toString()) ?? 0));
  }
  return [...scored.entries()].sort((a, b) => b[1] - a[1]).map(([u]) => u).slice(0, 8);
}

/** Merge page-level findings; each value keeps the URL of the page that stated it. */
export function mergeFindings(pages) {
  const f = { phones: [], emails: [], whatsapp: [], reg: null, darpan: null, certs: [], address: null, pins: [], social: {}, help: {}, description_inputs: [], logoLd: null, foundingYear: null };
  const add = (arr, value, url) => { if (value && !arr.some((x) => x.value === value)) arr.push({ value, url }); };
  const domainOf = (u) => new URL(u).host.replace(/^www\./, '');
  for (const p of pages) {
    for (const t of cleanPhones(p.tel)) add(f.phones, t, p.url);
    for (const j of p.ld) for (const t of cleanPhones([].concat(j.telephone ?? []).map(String))) add(f.phones, t, p.url);
    if (/contact|reach/i.test(p.url) || p === pages[0]) for (const t of cleanPhones(p.phoneText)) if (!f.phones.some((x) => x.value === t)) f.phones.push({ value: t, url: p.url, weak: true });
    for (const e of [...p.mail, ...p.textMails, ...p.ld.flatMap((j) => [].concat(j.email ?? []).map(String))]) {
      const email = e.toLowerCase().trim();
      if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && !GENERIC_MAIL.test(email) && !/(sentry|wixpress|cloudflare|godaddy|domain\.com|example\.)/i.test(email)) add(f.emails, email, p.url);
    }
    for (const w of p.wa) add(f.whatsapp, w, p.url);
    if (!f.reg && p.reg) f.reg = { value: p.reg, url: p.url };
    if (!f.darpan && p.darpan) f.darpan = { value: p.darpan, url: p.url };
    for (const c of p.certs) if (!f.certs.some((x) => x.value === c)) f.certs.push({ value: c, url: p.url });
    for (const j of p.ld) if (!f.address && j.address && String(j.address).length > 12) f.address = { value: squash(String(j.address)), url: p.url };
    if (!f.address && p.addrBlock && /contact|about|^https?:\/\/[^/]+\/?$/i.test(p.url)) f.address = { value: p.addrBlock, url: p.url, weak: true };
    for (const pin of p.pins) if (!f.pins.includes(pin)) f.pins.push(pin);
    for (const [k, v] of Object.entries(p.social)) f.social[k] ??= v;
    for (const [k, v] of Object.entries(p.help)) if (v && !f.help[k]) f.help[k] = p.url;
    if (!f.foundingYear) for (const j of p.ld) { const y = /^(\d{4})/.exec(String(j.foundingDate ?? ''))?.[1]; if (y) f.foundingYear = { value: Number(y), url: p.url }; }
  }
  // text for the description step: meta description + the about page's opening text
  const about = pages.find((p) => /about|who-we|mission|story/i.test(p.url)) ?? pages[0];
  if (pages[0]) f.description_inputs.push({ kind: 'home', url: pages[0].url, title: pages[0].title, meta: pages[0].metaDescription, headings: pages[0].headings.slice(0, 12), text: pages[0].text.slice(0, 1200) });
  if (about && about !== pages[0]) f.description_inputs.push({ kind: 'about', url: about.url, title: about.title, meta: about.metaDescription, headings: about.headings.slice(0, 12), text: about.text.slice(0, 1800) });
  const work = pages.find((p) => /work|programme|program|activit|project|initiative/i.test(p.url));
  if (work) f.description_inputs.push({ kind: 'work', url: work.url, title: work.title, meta: work.metaDescription, headings: work.headings.slice(0, 15), text: work.text.slice(0, 1500) });
  return f;
}
