// Tokyo Data Labs R1-R10 — single-file Cloudflare Worker (zero imports).
// Routes (actual names from r1-r5/src/server.mjs + r6-r10/src/server.mjs):
//   GET  /health
//   POST /r1/normalize /r2/parse /r3/landed-cost /r4/extract /r5/domain
//   POST /r6/email-domain /r7/metadata /r8/fx /r9/pdf /r10/audit
//   POST /mcp  MCP Streamable HTTP (JSON-RPC 2.0, no RapidAPI secret gate)
// Workers adaptations: R6 DNS-over-HTTPS (cloudflare-dns.com), R9
// DecompressionStream('deflate') for FlateDecode, R10 HTTPS fetch +
// crt.sh certificate-transparency lookup instead of node:tls (certificate
// expiry is null when CT lookup fails; never fabricated).
// Gate: set env RAPIDAPI_PROXY_SECRET (comma-separated allowed). When set,
// requests must send header x-rapidapi-proxy-secret. /health stays open.


// ---- shared util (merged r1-r5 + r6-r10 util, Buffer-free) ----
const toHalfWidth = s => String(s ?? '').replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/　/g, ' ');
const num = s => { const n = parseFloat(String(s).replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
function assertPublicUrl(u) {
  const url = new URL(u);
  if (!/^https?:$/.test(url.protocol)) throw new Error('only http/https URLs');
  const h = url.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') ||
      /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h) || h === '::1' || /^\[?f[cd]/i.test(h) || /^\[?fe80:/i.test(h))
    throw new Error('private/loopback URLs are blocked');
  return url;
}
async function fetchText(url, ms = 20000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, redirect: 'follow', headers: { 'user-agent': 'tokyo-data-labs/1.0 (+public-data-api)' } });
    const text = (await r.text()).slice(0, 2_000_000);
    return { status: r.status, headers: Object.fromEntries(r.headers), text, finalUrl: r.url };
  } finally { clearTimeout(t); }
}
async function fetchBuffer(url, ms = 25000, cap = 5_000_000) {
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) { // retry once: some hosts (e.g. w3.org) intermittently fail CF subrequests
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctl.signal, redirect: 'follow', headers: {
        'user-agent': 'Mozilla/5.0 (compatible; tokyo-data-labs/1.0; +public-data-api)',
        'accept': 'application/pdf,*/*;q=0.8' } });
      const buf = new Uint8Array(await r.arrayBuffer());
      if (buf.length > cap) throw new Error(`file too large (>${cap} bytes)`);
      return { status: r.status, headers: Object.fromEntries(r.headers), buffer: buf, finalUrl: r.url };
    } catch (e) { lastErr = e; if (/too large/.test(e.message)) throw e; }
    finally { clearTimeout(t); }
  }
  throw new Error(`upstream fetch failed after retry: ${lastErr && lastErr.message}`);
}
const stripTags = html => html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
const decodeEntities = s => String(s ?? '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).trim();
function metaTag(html, names) {
  for (const n of names) {
    const esc = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = html.match(new RegExp(`<meta[^>]+(?:name|property|itemprop)=["']${esc}["'][^>]*?content=["']([^"']*)["']`, 'i'))
      || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*?(?:name|property|itemprop)=["']${esc}["']`, 'i'));
    if (m) return decodeEntities(m[1]);
  }
  return null;
}
const withTimeout = (p, ms, label) => Promise.race([p,
  new Promise((_, rej) => setTimeout(() => rej(new Error(`${label} timeout after ${ms}ms`)), ms))]);
const latin1 = bytes => { let s=''; for (let i=0;i<bytes.length;i+=8192) s += String.fromCharCode(...bytes.subarray(i,i+8192)); return s; };


// ---- R1 ----
// R1 Japan Business & Data Normalizer
const ERAS = { '令和': 2018, '平成': 1988, '昭和': 1925, '大正': 1911, '明治': 1867 };
const POSTAL = [ // [prefixStart,prefixEnd,ja,en] first-3-digit ranges
 [1,9,'北海道','Hokkaido'],[10,19,'秋田県','Akita'],[20,29,'岩手県','Iwate'],[30,39,'青森県','Aomori'],[40,99,'北海道','Hokkaido'],
 [100,199,'東京都','Tokyo'],[200,259,'神奈川県','Kanagawa'],[260,299,'千葉県','Chiba'],[300,319,'茨城県','Ibaraki'],
 [320,329,'栃木県','Tochigi'],[330,369,'埼玉県','Saitama'],[370,379,'群馬県','Gunma'],[380,399,'長野県','Nagano'],
 [400,409,'山梨県','Yamanashi'],[410,439,'静岡県','Shizuoka'],[440,499,'愛知県','Aichi'],[500,509,'岐阜県','Gifu'],
 [510,519,'三重県','Mie'],[520,529,'滋賀県','Shiga'],[530,599,'大阪府','Osaka'],[600,629,'京都府','Kyoto'],
 [630,639,'奈良県','Nara'],[640,649,'和歌山県','Wakayama'],[650,679,'兵庫県','Hyogo'],[680,689,'鳥取県','Tottori'],
 [690,699,'島根県','Shimane'],[700,719,'岡山県','Okayama'],[720,739,'広島県','Hiroshima'],[740,759,'山口県','Yamaguchi'],
 [760,769,'香川県','Kagawa'],[770,779,'徳島県','Tokushima'],[780,789,'高知県','Kochi'],[790,799,'愛媛県','Ehime'],
 [800,839,'福岡県','Fukuoka'],[840,849,'佐賀県','Saga'],[850,859,'長崎県','Nagasaki'],[860,869,'熊本県','Kumamoto'],
 [870,879,'大分県','Oita'],[880,889,'宮崎県','Miyazaki'],[890,899,'鹿児島県','Kagoshima'],[900,907,'沖縄県','Okinawa'],
 [910,919,'福井県','Fukui'],[920,929,'石川県','Ishikawa'],[930,939,'富山県','Toyama'],[940,959,'新潟県','Niigata'],
 [960,979,'福島県','Fukushima'],[980,989,'宮城県','Miyagi'],[990,999,'山形県','Yamagata']];
const HOLIDAYS = {
 2025: ['01-01','01-13','02-11','02-23','02-24','03-20','04-29','05-03','05-04','05-05','05-06','07-21','08-11','09-15','09-23','10-13','11-03','11-23','11-24'],
 2026: ['01-01','01-12','02-11','02-23','03-20','04-29','05-03','05-04','05-05','05-06','07-20','08-11','09-21','09-22','09-23','10-12','11-03','11-23']};
const iso = d => d.toISOString().slice(0, 10);
function parseEraDate(s) {
  const t = toHalfWidth(s).replace(/\s/g, '');
  const m = t.match(/(令和|平成|昭和|大正|明治)(元|\d+)年(\d{1,2})月(\d{1,2})日/);
  if (!m) return null;
  const y = ERAS[m[1]] + (m[2] === '元' ? 1 : +m[2]);
  return `${y}-${String(+m[3]).padStart(2,'0')}-${String(+m[4]).padStart(2,'0')}`;
}
function parseJpyAmount(s) {
  const t = toHalfWidth(s).replace(/[,\s円¥]/g, '');
  let total = 0, matched = false;
  const oku = t.match(/([\d.]+)億/); if (oku) { total += num(oku[1]) * 1e8; matched = true; }
  const man = t.match(/([\d.]+)万/); if (man) { total += num(man[1]) * 1e4; matched = true; }
  const rest = t.replace(/[\d.]+億/, '').replace(/[\d.]+万/, '').match(/^([\d.]+)$/);
  if (rest) { total += num(rest[1]); matched = true; }
  return matched ? Math.round(total) : null;
}
function isBusinessDay(dateStr) {
  const d = new Date(dateStr + 'T00:00:00Z'); if (isNaN(d)) return null;
  const dow = d.getUTCDay(), list = HOLIDAYS[d.getUTCFullYear()];
  return { date: dateStr, dayOfWeek: dow, isWeekend: dow === 0 || dow === 6,
    isHoliday: list ? list.includes(dateStr.slice(5)) : null,
    isBusinessDay: dow !== 0 && dow !== 6 && !(list && list.includes(dateStr.slice(5))) };
}
function addBusinessDays(dateStr, n) {
  let d = new Date(dateStr + 'T00:00:00Z'); if (isNaN(d)) return null;
  let left = Math.abs(n); const step = n >= 0 ? 1 : -1;
  while (left > 0) { d = new Date(d.getTime() + step * 864e5); if (isBusinessDay(iso(d)).isBusinessDay) left--; }
  return iso(d);
}
function r1(input = {}) {
  const out = {};
  if (input.text != null) out.halfWidthText = toHalfWidth(input.text);
  if (input.eraDate) out.isoDate = parseEraDate(input.eraDate);
  if (input.amount) out.amountJpy = parseJpyAmount(input.amount);
  if (input.area) { const m = toHalfWidth(input.area).match(/([\d.]+)\s*(?:㎡|m2|m²|平米)/i); out.areaSqm = m ? num(m[1]) : null; }
  if (input.walk) { const m = toHalfWidth(input.walk).match(/(?:徒歩)?\s*(\d+)\s*分/); out.walkMinutes = m ? +m[1] : null; }
  if (input.postalCode) {
    const digits = toHalfWidth(input.postalCode).replace(/\D/g, '');
    if (digits.length === 7) {
      const p = +digits.slice(0, 3), hit = POSTAL.find(([a, b]) => p >= a && p <= b);
      out.postalCode = `${digits.slice(0,3)}-${digits.slice(3)}`;
      out.prefectureJa = hit?.[2] ?? null; out.prefectureEn = hit?.[3] ?? null;
    } else { out.postalCode = null; out.prefectureJa = null; out.prefectureEn = null; }
  }
  const date = input.date || out.isoDate;
  if (date) out.businessDay = isBusinessDay(date);
  if (date && Number.isInteger(input.businessDaysAdd)) out.addedBusinessDate = addBusinessDays(date, input.businessDaysAdd);
  if (!Object.keys(out).length) throw new Error('provide at least one of: text, eraDate, amount, area, walk, postalCode, date');
  return out;
}


// ---- R2 ----
// R2 Invoice & Receipt Structured JSON Parser (text input; PDF text extraction is R9)
const AMT = String.raw`[¥$€£]?\s*([\d,]+(?:\.\d{1,2})?)`;
function findAmt(lines, keys) {
  for (const line of lines) for (const k of keys)
    if (line.toLowerCase().includes(k)) { const m = line.match(new RegExp(AMT + String.raw`\s*(?:円|yen|usd|jpy)?\s*$`, 'i')) || line.match(new RegExp(AMT, 'i')); if (m) return num(m[1]); }
  return null;
}
function r2(input = {}) {
  const raw = String(input.text || '');
  if (raw.trim().length < 10) throw new Error('text is required (extracted invoice/receipt text, min 10 chars)');
  const text = toHalfWidth(raw);
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let date = null;
  let m = text.match(/(20\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
  if (m) date = `${m[1]}-${String(+m[2]).padStart(2,'0')}-${String(+m[3]).padStart(2,'0')}`;
  const currency = /¥|円|JPY/i.test(text) ? 'JPY' : /€|EUR/.test(text) ? 'EUR' : /£|GBP/.test(text) ? 'GBP' : /\$|USD/.test(text) ? 'USD' : null;
  const total = findAmt(lines, ['合計', '総額', 'お支払い', 'total due', 'grand total', 'total', '总计', '合计', '应付']);
  const subtotal = findAmt(lines, ['小計', '税抜', 'subtotal', '小计']);
  const tax = findAmt(lines, ['消費税', '税額', '内税', '外税', 'tax', 'vat', '税金']);
  const rateM = text.match(/(10|8|5|20|21|19|7|9)\s*%/);
  const invM = text.match(/(?:invoice|請求書|发票)\s*(?:no\.?|number|番号|号)?\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9\-]{2,})/i);
  const items = [];
  for (const line of lines) {
    const im = line.match(/^(.{2,60}?)\s+(?:x|×)?\s*(\d+)?\s*[¥$€£]?\s*([\d,]+(?:\.\d{1,2})?)\s*(?:円)?$/);
    if (im && !/合計|小計|消費税|total|subtotal|tax|vat/i.test(im[1]) && num(im[3]) > 0)
      items.push({ description: im[1].trim(), quantity: im[2] ? +im[2] : 1, amount: num(im[3]) });
  }
  return { merchant: lines[0]?.slice(0, 80) ?? null, invoiceNumber: invM?.[1] ?? null, date, currency,
    subtotal, tax, taxRatePercent: rateM ? +rateM[1] : null, total, lineItems: items.slice(0, 100),
    checks: { subtotalPlusTaxEqualsTotal: (subtotal != null && tax != null && total != null) ? Math.abs(subtotal + tax - total) < 1 : null } };
}


// ---- R3 ----
// R3 Cross-Border Landed Cost & Profit (estimates only, not tax advice)
const DUTY = { US: 0.025, GB: 0.03, DE: 0.04, FR: 0.04, EU: 0.04, JP: 0.03, AU: 0.05, CA: 0.04, CN: 0.08 };
const VAT = { US: 0, GB: 0.20, DE: 0.19, FR: 0.20, EU: 0.20, JP: 0.10, AU: 0.10, CA: 0.05, CN: 0.13 };
const PLATFORM = { amazon: { feeRate: 0.15, fixed: 0 }, ebay: { feeRate: 0.1325, fixed: 0.30 },
  shopify: { feeRate: 0.029, fixed: 0.30 }, etsy: { feeRate: 0.065, fixed: 0.20 }, none: { feeRate: 0, fixed: 0 } };
const round2 = n => Math.round(n * 100) / 100;
function r3(input = {}) {
  const { salePrice, cost, shipping = 0, destination = 'US', platform = 'amazon' } = input;
  if (!(salePrice > 0) || !(cost >= 0)) throw new Error('salePrice > 0 and cost >= 0 are required');
  const dest = String(destination).toUpperCase(), plat = PLATFORM[String(platform).toLowerCase()];
  if (!plat) throw new Error('platform must be amazon|ebay|shopify|etsy|none');
  if (!(dest in DUTY)) throw new Error('destination must be one of ' + Object.keys(DUTY).join(','));
  const dutyRate = input.dutyRate ?? DUTY[dest], vatRate = input.vatRate ?? VAT[dest];
  const customsValue = cost + shipping;
  const duty = customsValue * dutyRate;
  const importVat = (customsValue + duty) * vatRate; // DDP assumption: seller bears it
  const platformFee = salePrice * plat.feeRate + plat.fixed;
  const landedCost = cost + shipping + duty + importVat;
  const netProfit = salePrice - landedCost - platformFee;
  return { destination: dest, platform: String(platform).toLowerCase(), currency: input.currency || 'USD',
    salePrice: round2(salePrice), productCost: round2(cost), shipping: round2(shipping),
    dutyRate, duty: round2(duty), vatRate, importVatDdp: round2(importVat),
    platformFeeRate: plat.feeRate, platformFee: round2(platformFee),
    landedCost: round2(landedCost), netProfit: round2(netProfit),
    netMarginPercent: round2(netProfit / salePrice * 100), roiPercent: landedCost > 0 ? round2(netProfit / landedCost * 100) : null,
    breakEvenSalePrice: round2((landedCost + plat.fixed) / (1 - plat.feeRate)),
    disclaimer: 'Estimate with default duty/VAT rates; verify HS code, de-minimis and marketplace fees before pricing.' };
}


// ---- R4 ----
// R4 Clean Web-to-Markdown RAG Extractor (public URLs or supplied HTML)
const decode = s => stripTags(s || '');
function meta(html, names) {
  for (const n of names) {
    const m = html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${n}["'][^>]+content=["']([^"']*)["']`, 'i'))
      || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["']${n}["']`, 'i'));
    if (m) return decode(m[1]);
  } return null;
}
function htmlToMarkdown(html, baseUrl = '') {
  let h = html.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript|svg|iframe|form|nav|footer|header|aside)[\s\S]*?<\/\1>/gi, ' ');
  const art = h.match(/<article[\s\S]*?<\/article>/i) || h.match(/<main[\s\S]*?<\/main>/i);
  if (art) h = art[0];
  const links = [];
  h = h.replace(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, t) => {
    const label = decode(t); if (!label) return '';
    let abs = href; try { abs = new URL(href, baseUrl || 'https://example.invalid').href; } catch {}
    if (/^https?:/.test(abs)) links.push({ text: label.slice(0, 120), url: abs });
    return `[${label}](${abs})`;
  });
  h = h.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, t) => `\n\n${'#'.repeat(+n)} ${decode(t)}\n`)
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, t) => `\n- ${decode(t)}`)
    .replace(/<\/(p|div|section|tr|blockquote)>/gi, '\n\n').replace(/<br\s*\/?>/gi, '\n')
    .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, t) => `**${decode(t)}**`);
  const md = decode(h).replace(/\n{3,}/g, '\n\n').trim();
  return { markdown: md, links: links.slice(0, 100) };
}
async function r4(input = {}) {
  let html = input.html, finalUrl = input.url || null, status = null;
  if (!html) {
    if (!input.url) throw new Error('url or html is required');
    const got = await fetchText(assertPublicUrl(input.url).href);
    html = got.text; finalUrl = got.finalUrl; status = got.status;
    if (status >= 400) throw new Error(`upstream HTTP ${status}`);
  }
  const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '') || meta(html, ['og:title']);
  const { markdown, links } = htmlToMarkdown(html, finalUrl || '');
  const words = markdown.split(/\s+/).filter(Boolean).length;
  return { url: finalUrl, status, title, author: meta(html, ['author', 'article:author']),
    description: meta(html, ['description', 'og:description']), language: html.match(/<html[^>]+lang=["']([^"']+)["']/i)?.[1] ?? null,
    markdown: markdown.slice(0, 100000), wordCount: words, links };
}


// ---- R5 ----
// R5 B2B Domain Tech Stack & Public Contacts (homepage-published contacts only)
const SIGNS = [
 ['WordPress', /wp-content|wp-includes|wordpress/i], ['Shopify', /cdn\.shopify\.com|shopify/i],
 ['Next.js', /\/_next\/|__NEXT_DATA__/], ['Nuxt', /\/_nuxt\/|__NUXT__/], ['React', /react(?:-dom)?[.\-]/i],
 ['Vue', /vue(?:\.runtime)?[.\-]/i], ['Angular', /ng-version=/i], ['Wix', /wix\.com|wixstatic/i],
 ['Squarespace', /squarespace/i], ['Webflow', /webflow/i], ['Google Analytics', /gtag\(|google-analytics|G-[A-Z0-9]{6,}/],
 ['Google Tag Manager', /googletagmanager\.com/], ['Meta Pixel', /connect\.facebook\.net|fbq\(/],
 ['HubSpot', /hs-scripts|hubspot/i], ['Intercom', /intercom/i], ['Stripe', /js\.stripe\.com/],
 ['Cloudflare', /cloudflare/i], ['jQuery', /jquery[.\-]/i], ['Tailwind CSS', /tailwind/i]];
async function r5(input = {}) {
  let domain = String(input.domain || '').trim().replace(/^https?:\/\//, '').split('/')[0];
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) throw new Error('valid domain is required, e.g. example.com');
  let html = input.html, headers = input.headers || {}, finalUrl = `https://${domain}/`, status = null;
  if (!html) {
    const got = await fetchText(assertPublicUrl(finalUrl).href);
    html = got.text; headers = got.headers; finalUrl = got.finalUrl; status = got.status;
  }
  const hay = html + ' ' + JSON.stringify(headers);
  const techStack = SIGNS.filter(([, re]) => re.test(hay)).map(([n]) => n);
  if (/cloudflare/i.test(headers['server'] || '')) if (!techStack.includes('Cloudflare')) techStack.push('Cloudflare');
  const emails = [...new Set([...html.matchAll(/mailto:([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/gi)].map(m => m[1].toLowerCase()))]
    .filter(e => !/example\.|sentry|wixpress/.test(e)).slice(0, 20);
  const social = {};
  for (const [k, re] of Object.entries({ linkedin: /https?:\/\/(?:www\.)?linkedin\.com\/[^\s"'<>]+/i,
    x: /https?:\/\/(?:www\.)?(?:x|twitter)\.com\/[^\s"'<>]+/i, facebook: /https?:\/\/(?:www\.)?facebook\.com\/[^\s"'<>]+/i,
    instagram: /https?:\/\/(?:www\.)?instagram\.com\/[^\s"'<>]+/i, youtube: /https?:\/\/(?:www\.)?youtube\.com\/[^\s"'<>]+/i,
    github: /https?:\/\/(?:www\.)?github\.com\/[^\s"'<>]+/i })) { const m = html.match(re); if (m) social[k] = m[0]; }
  let securityTxt = null;
  if (!input.html) {
    try { const s = await fetchText(`https://${domain}/.well-known/security.txt`, 5000);
      if (s.status === 200 && /contact:/i.test(s.text)) securityTxt = { present: true, contact: s.text.match(/contact:\s*(\S+)/i)?.[1] ?? null };
      else securityTxt = { present: false };
    } catch { securityTxt = { present: false }; }
  }
  return { domain, finalUrl, status, https: finalUrl.startsWith('https://'),
    server: headers['server'] ?? null, techStack, publicEmails: emails, socialLinks: social, securityTxt,
    note: 'Only contacts the business itself publishes on its homepage are returned.' };
}


// ---- R6 (DNS-over-HTTPS) ----
// R6 Email Domain Validator — DOMAIN-level checks only (syntax, disposable table,
// MX / SPF / DMARC public DNS). It never probes mailboxes (no SMTP RCPT, no
// enumeration): mailbox existence is NOT reported, by design (anti-abuse).
const DISPOSABLE = new Set(('mailinator.com guerrillamail.com guerrillamail.net guerrillamail.org sharklasers.com ' +
 '10minutemail.com 10minutemail.net temp-mail.org tempmail.com tempmail.net throwawaymail.com yopmail.com ' +
 'getnada.com nada.email maildrop.cc trashmail.com trashmail.net fakeinbox.com dispostable.com mailnesia.com ' +
 'mintemail.com mytemp.email tempinbox.com spamgourmet.com mohmal.com emailondeck.com guerrillamailblock.com ' +
 'pokemail.net spam4.me bccto.me chacuo.net discard.email disposablemail.com e4ward.com emailtemporario.com.br ' +
 'filzmail.com fleckens.hu gishpuppy.com h8s.org incognitomail.org jetable.org kasmail.com klzlk.com ' +
 'kurzepost.de mailcatch.com mailde.de mailexpire.com mailforspam.com mailimate.com mailinater.com ' +
 'mailnull.com mailshell.com mailsiphon.com mailtemp.info mailtemporaire.fr mailtothis.com mailzilla.com ' +
 'mierdamail.com mvrht.net no-spam.ws nobulk.com nomail.xl.cx nospam.ze.tc nullbox.info oneoffemail.com ' +
 'pookmail.com proxymail.eu put2.net quickinbox.com rcpt.at safetypost.de shieldemail.com sneakemail.com ' +
 'sofort-mail.de spambox.us spamcero.com spamcorptastic.com spamday.com spamevade.com spamfree24.org ' +
 'spamgoes.in spamherelots.com spamhereplease.com spamhole.com spamify.com spaminator.de spamkill.info ' +
 'spaml.com spaml.de spammotel.com spamoff.de spamobox.com spamsalad.com spamspot.com spamstack.net ' +
 'spamthis.co.uk spamthisplease.com spamtrail.com spamwc.de spamwc.ga spamwc.gq spamwc.ml spambog.com ' +
 'tempemail.biz tempemail.com tempemail.net tempmailer.com tempmailer.de tempomail.fr temporaryemail.net ' +
 'temporaryforwarding.com temporaryinbox.com thankyou2010.com thisisnotmyrealemail.com throwawayemailaddresses.com ' +
 'tmail.ws trash-amil.com trash2009.com trashdevil.com trashemail.de trashmail.at trashmail.io trashmail.me ' +
 'trashmailer.com trashymail.com trashymail.net trialmail.de trillianpro.com turbo-mail.de tutye.com ' +
 'twinmail.de uglyemail.com umail.net undermined.ru unofreebies.com uroid.com us.af veryrealemail.com ' +
 'vidchart.com viewcastmedia.com viewcastmedia.net viewcastmedia.org virtualemail.info vmpanda.com ' +
 'vomoto.com vp6.net vssms.com vswallet.com vulcanbet.com wassergeek.de webemail.me webmail24.com ' +
 'wegwerfemail.de wegwerfemail.net wegwerfmail.de wegwerfmail.info wegwerfmail.net wegwerfmail.org ' +
 'wh4f.org whyspam.me willhackforfood.biz willselfdestruct.com winemaven.info wolfsmail.tk wollan.info ' +
 'wpower.de wreckingcrew.com wronghead.com wuzupmail.net xagloo.co xagloo.com xagloo.net xagloo.org ' +
 'xapant.com xcompress.com xemaps.com xents.com xfree.com xing886.uu.gl xl.cx xmail.com xmaily.com ' +
 'xn--9kq967o.com xoxy.net xsmail.com xwail.com xyzfree.net yapped.net yep.it yepmail.net yogamaven.com ' +
 'yogamaven.net yogamaven.org yopmail.fr yopmail.net yougotgoated.com youmailr.com yourlms.biz ' +
 'yoursubdomain.fakefake.xyz yuurok.com z1p.biz zasod.com zep-hyr.com zhcne.com zik.dj zipcad.com ' +
 'zippymail.info zoaxe.com zoemail.net zoemail.org zoemail.com zomg.info').split(' '));
const FREE = new Set(('gmail.com googlemail.com yahoo.com yahoo.co.jp outlook.com hotmail.com live.com ' +
 'icloud.com me.com aol.com proton.me protonmail.com gmx.com gmx.net mail.com yandex.com yandex.ru ' +
 'qq.com 163.com 126.com sina.com sohu.com naver.com daum.net zoho.com fastmail.com tuta.com tutanota.com').split(' '));
const ROLE = new Set('admin administrator postmaster webmaster hostmaster abuse noc security root info sales support contact hello team office mail newsletter noreply no-reply donotreply'.split(' '));

function parseEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  const m = e.match(/^([a-z0-9.!#$%&'*+/=?^_`{|}~-]+)@([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+)$/);
  if (!m || e.length > 254 || m[1].length > 64 || m[1].startsWith('.') || m[1].endsWith('.') || m[1].includes('..'))
    return null;
  const tld = m[2].split('.').pop();
  if (!/^[a-z]{2,}$/.test(tld)) return null;
  return { email: e, local: m[1], domain: m[2] };
}

async function dohQueryOnce(name, type, base) {
  const url = `${base}?name=${encodeURIComponent(name)}&type=${type}`;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { accept: 'application/dns-json', 'user-agent': 'tokyo-data-labs/1.0 (+public-data-api)' } });
    if (!r.ok) return { records: null, error: `DoH HTTP ${r.status}` };
    const j = await r.json();
    if (j.Status === 3) return { records: [], error: null }; // NXDOMAIN: no records
    if (j.Status !== 0) return { records: null, error: `DoH status ${j.Status}` };
    const answers = (j.Answer || []).filter(a => a.type === (type === 'MX' ? 15 : 16));
    if (type === 'MX') return { records: answers.map(a => {
      const m = String(a.data).trim().match(/^(\d+)\s+(\S+)$/);
      return m ? { priority: +m[1], exchange: m[2].replace(/\.$/, '') } : { priority: 0, exchange: String(a.data) };
    }).sort((a, b) => a.priority - b.priority), error: null };
    // TXT data arrives as quoted string(s): "\"v=spf1 ...\" \"more\"" -> join
    return { records: answers.map(a => [...String(a.data).matchAll(/"([^"]*)"/g)].map(m => m[1]).join('') || String(a.data)), error: null };
  } catch (e) { return { records: null, error: e.name === 'AbortError' ? 'DoH timeout' : e.message }; }
  finally { clearTimeout(t); }
}

async function dohQuery(name, type) {
  const first = await dohQueryOnce(name, type, 'https://cloudflare-dns.com/dns-query');
  if (!first.error) return first;
  const second = await dohQueryOnce(name, type, 'https://dns.google/resolve');
  return second.error ? first : second;
}
async function dnsChecks(domain, injected) {
  if (injected) return injected; // offline tests: {mx:[{exchange,priority}], txt:[..], dmarc:[..]}
  const [mx, txt, dmarc] = await Promise.all([
    dohQuery(domain, 'MX'), dohQuery(domain, 'TXT'), dohQuery(`_dmarc.${domain}`, 'TXT')]);
  return { mx: mx.records, mxError: mx.error, txt: txt.records, txtError: txt.error,
    dmarc: dmarc.records, dmarcError: dmarc.error };
}

async function r6(input = {}) {
  let parsed = null, domain = String(input.domain || '').trim().toLowerCase();
  if (input.email) {
    parsed = parseEmail(input.email);
    if (!parsed) return { input: input.email, syntaxValid: false, verdict: 'invalid_syntax',
      note: 'Domain-level validation only; mailbox existence is never probed (no SMTP enumeration).' };
    domain = parsed.domain;
  }
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(domain))
    throw new Error('valid email or domain is required, e.g. user@example.com');
  const d = await dnsChecks(domain, input.dns);
  const mx = d.mx || [];
  const spfRec = (d.txt || []).find(t => /^v=spf1\b/i.test(t)) || null;
  const dmarcRec = (d.dmarc || []).find(t => /^v=DMARC1\b/i.test(t)) || null;
  const dmarcPolicy = dmarcRec?.match(/;\s*p=(\w+)/i)?.[1]?.toLowerCase() || null;
  const disposable = DISPOSABLE.has(domain);
  const freeProvider = FREE.has(domain);
  const roleAccount = parsed ? ROLE.has(parsed.local.split('+')[0]) : null;
  const hasMx = mx.length > 0;
  const nullMx = hasMx && mx.every(r => r.exchange === '.' || r.exchange === '');
  let score = 0;
  if (hasMx && !nullMx) score += 40;
  if (spfRec) score += /-all\b/.test(spfRec) ? 20 : /~all\b/.test(spfRec) ? 15 : 10;
  if (dmarcRec) score += dmarcPolicy === 'reject' ? 25 : dmarcPolicy === 'quarantine' ? 20 : 10;
  if (!disposable) score += 15;
  const verdict = disposable ? 'disposable' : nullMx ? 'no_mail_accepted_null_mx'
    : !hasMx && !d.mxError ? 'no_mx' : score >= 80 ? 'well_configured'
    : score >= 50 ? 'deliverable_domain' : 'weak_configuration';
  return {
    email: parsed?.email ?? null, domain, syntaxValid: parsed ? true : null,
    disposable, freeProvider, roleAccount,
    mx: { present: hasMx, nullMx, records: mx.slice(0, 10), error: d.mxError ?? null },
    spf: { present: !!spfRec, record: spfRec, error: d.txtError ?? null },
    dmarc: { present: !!dmarcRec, record: dmarcRec, policy: dmarcPolicy, error: d.dmarcError ?? null },
    score, verdict,
    note: 'Domain-level validation only (public DNS). Mailbox existence is never probed — no SMTP RCPT / enumeration, by design.',
  };
}


// ---- R7 ----
// R7 URL Metadata / Open Graph extractor (public URLs or supplied HTML)
function jsonLd(html) {
  const out = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const j = JSON.parse(m[1].trim()); out.push(...(Array.isArray(j) ? j : [j])); } catch {}
    if (out.length >= 5) break;
  }
  return out.slice(0, 5).map(o => {
    if (!o || typeof o !== 'object') return o;
    const { '@context': _c, ...rest } = o;
    return JSON.parse(JSON.stringify(rest).slice(0, 4000));
  });
}
const linkTag = (html, rel) => {
  const m = html.match(new RegExp(`<link[^>]+rel=["'][^"']*${rel}[^"']*["'][^>]*?href=["']([^"']+)["']`, 'i'))
    || html.match(new RegExp(`<link[^>]+href=["']([^"']+)["'][^>]*?rel=["'][^"']*${rel}[^"']*["']`, 'i'));
  return m ? decodeEntities(m[1]) : null;
};
const abs = (u, base) => { try { return u ? new URL(u, base || 'https://example.invalid').href : null; } catch { return u; } };

async function r7(input = {}) {
  let html = input.html, finalUrl = input.url || null, status = null;
  if (!html) {
    if (!input.url) throw new Error('url or html is required');
    const got = await fetchText(assertPublicUrl(input.url).href);
    html = got.text; finalUrl = got.finalUrl; status = got.status;
    if (status >= 400) throw new Error(`upstream HTTP ${status}`);
  } else if (finalUrl) assertPublicUrl(finalUrl);
  const og = {}, twitter = {};
  for (const m of html.matchAll(/<meta[^>]+property=["'](og:[a-z_:]+)["'][^>]*?content=["']([^"']*)["']/gi))
    og[m[1].slice(3)] = decodeEntities(m[2]);
  for (const m of html.matchAll(/<meta[^>]+content=["']([^"']*)["'][^>]*?property=["'](og:[a-z_:]+)["']/gi))
    og[m[2].slice(3)] ??= decodeEntities(m[1]);
  for (const m of html.matchAll(/<meta[^>]+name=["'](twitter:[a-z_:]+)["'][^>]*?content=["']([^"']*)["']/gi))
    twitter[m[1].slice(8)] = decodeEntities(m[2]);
  const ld = jsonLd(html);
  const ld0 = ld.find(o => o && (o.headline || o.name)) || {};
  const title = decodeEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '') || og.title || null;
  return {
    url: finalUrl, status,
    title,
    description: metaTag(html, ['description']) || og.description || null,
    canonical: abs(linkTag(html, 'canonical'), finalUrl),
    favicon: abs(linkTag(html, 'icon') || '/favicon.ico', finalUrl),
    language: html.match(/<html[^>]+lang=["']([^"']+)["']/i)?.[1] ?? null,
    author: metaTag(html, ['author', 'article:author']) || (typeof ld0.author === 'string' ? ld0.author : ld0.author?.name) || null,
    publishedAt: metaTag(html, ['article:published_time', 'datePublished']) || ld0.datePublished || null,
    modifiedAt: metaTag(html, ['article:modified_time']) || ld0.dateModified || null,
    siteName: og.site_name || null,
    image: abs(og.image || twitter.image || metaTag(html, ['image']), finalUrl),
    openGraph: og, twitterCard: twitter, jsonLd: ld,
    robots: metaTag(html, ['robots']),
    themeColor: metaTag(html, ['theme-color']),
  };
}


// ---- R8 ----
// R8 FX Converter — public central-bank reference rates via Frankfurter
// (ECB daily reference rates, frankfurter.app). On upstream failure this
// throws; it NEVER fabricates or falls back to stale/invented rates.
const CURRENCIES = 'AUD BGN BRL CAD CHF CNY CZK DKK EUR GBP HKD HUF IDR ILS INR ISK JPY KRW MXN MYR NOK NZD PHP PLN RON SEK SGD THB TRY USD ZAR'.split(' ');
const ZERO_DECIMAL = new Set(['JPY', 'KRW', 'ISK', 'HUF']);
const roundMoney = (n, cur) => { const f = ZERO_DECIMAL.has(cur) ? 1 : 100; return Math.round(n * f) / f; };

async function r8(input = {}, fetcher = fetch) {
  const from = String(input.from || '').toUpperCase(), to = String(input.to || '').toUpperCase();
  if (!CURRENCIES.includes(from) || !CURRENCIES.includes(to))
    throw new Error(`from/to must be ECB reference currencies: ${CURRENCIES.join(' ')}`);
  const amount = input.amount == null ? 1 : Number(input.amount);
  if (!Number.isFinite(amount) || amount < 0) throw new Error('amount must be a non-negative number');
  const date = input.date ? String(input.date) : 'latest';
  if (date !== 'latest' && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('date must be YYYY-MM-DD');
  if (from === to) return { from, to, amount, rate: 1, converted: roundMoney(amount, to),
    rateDate: date === 'latest' ? null : date, source: 'identity (same currency)' };
  const url = `https://api.frankfurter.app/${date}?from=${from}&to=${to}`;
  let res;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
  try { res = await fetcher(url, { signal: ctl.signal, headers: { 'user-agent': 'tokyo-data-labs/1.0 (+public-data-api)' } }); }
  catch (e) { throw new Error(`upstream FX source unreachable: ${e.message}`); }
  finally { clearTimeout(t); }
  if (!res.ok) throw new Error(`upstream FX source HTTP ${res.status}`);
  const j = await res.json();
  const rate = j?.rates?.[to];
  if (!Number.isFinite(rate)) throw new Error('upstream FX source returned no rate (not fabricating one)');
  return { from, to, amount, rate, converted: roundMoney(amount * rate, to),
    inverseRate: 1 / rate, rateDate: j.date || null,
    source: 'Frankfurter (ECB daily reference rates)', note: 'Reference rate, not a tradable quote.' };
}


// ---- R9 (DecompressionStream) ----
// R9 PDF Text / Table / Metadata extractor — zero-dependency, basic parser.
// LIMITS (by design): unencrypted PDFs only; FlateDecode streams only (no
// LZW/JPEG2000 image text, no OCR); compressed object/xref streams are not
// unpacked (metadata/text inside them is missed); CID/Type0 fonts without a
// simple encoding may extract garbled; tables are a whitespace heuristic,
// not layout analysis. Scanned PDFs return empty text.
function pdfString(raw) { // literal ( ... ) body or <hex> body -> JS string
  if (raw.startsWith('<')) {
    const hex = raw.slice(1, -1).replace(/\s/g, '');
    const hx = hex.length % 2 ? hex + '0' : hex; const bytes = new Uint8Array(hx.match(/../g)?.map(h => parseInt(h, 16)) || []);
    if (bytes[0] === 0xfe && bytes[1] === 0xff) { // UTF-16BE
      let s = ''; for (let i = 2; i + 1 < bytes.length; i += 2) s += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
      return s;
    }
    return latin1(bytes);
  }
  let s = '', depth = 0;
  for (let i = 1; i < raw.length; i++) {
    const c = raw[i];
    if (c === '\\') {
      const n = raw[++i];
      if (n === 'n') s += '\n'; else if (n === 'r') s += '\r'; else if (n === 't') s += '\t';
      else if (n >= '0' && n <= '7') { let oct = n; while (/[0-7]/.test(raw[i + 1] || '') && oct.length < 3) oct += raw[++i]; s += String.fromCharCode(parseInt(oct, 8)); }
      else if (n !== '\n' && n !== '\r') s += n;
    } else if (c === '(') { depth++; s += c; }
    else if (c === ')') { if (depth === 0) break; depth--; s += c; }
    else s += c;
  }
  return s;
}
const STRING_RE = /\((?:\\.|[^()\\]|\((?:\\.|[^()\\])*\))*\)|<[0-9a-fA-F\s]{2,}>/g;
function streamText(content) {
  let out = '';
  const tokens = content.match(new RegExp(`${STRING_RE.source}|\\[[^\\]]*\\]\\s*TJ|[-\\d.]+\\s+[-\\d.]+\\s+T[dD]|T\\*|\\bTj\\b|\\s'\\s|\\s"\\s`, 'g')) || [];
  let pending = [];
  for (const tok of tokens) {
    if (tok.startsWith('(') || tok.startsWith('<')) pending.push(pdfString(tok));
    else if (tok.endsWith('TJ')) { // array: strings + kerning numbers
      const inner = tok.slice(1, tok.lastIndexOf(']'));
      let line = '';
      for (const p of inner.match(new RegExp(`${STRING_RE.source}|-?\\d+(?:\\.\\d+)?`, 'g')) || []) {
        if (p.startsWith('(') || p.startsWith('<')) line += pdfString(p);
        else if (parseFloat(p) < -200) line += ' ';
      }
      out += line; pending = [];
    }
    else if (/T[dD]$/.test(tok) || tok === 'T*') { out += pending.join(''); pending = []; if (!out.endsWith('\n')) out += '\n'; }
    else { out += pending.join(''); pending = []; } // Tj / ' / "
  }
  return out;
}
function metaField(src, name) {
  const m = src.match(new RegExp(`/${name}\\s*(\\((?:\\\\.|[^()\\\\])*\\)|<[0-9a-fA-F\\s]{2,}>)`));
  return m ? pdfString(m[1]).trim() || null : null;
}
const pdfDate = s => {
  const m = s?.match(/D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?/);
  return m ? `${m[1]}-${m[2] || '01'}-${m[3] || '01'}T${m[4] || '00'}:${m[5] || '00'}:${m[6] || '00'}` : s;
};

async function inflateBytes(data) {
  // PDF FlateDecode is zlib-wrapped deflate = DecompressionStream('deflate')
  for (const fmt of ['deflate', 'deflate-raw']) {
    try {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream(fmt));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch {}
  }
  throw new Error('FlateDecode inflate failed');
}

async function parsePdf(buf) {
  const src = latin1(buf);
  if (!src.startsWith('%PDF-')) throw new Error('not a PDF file (missing %PDF- header)');
  const version = src.slice(5, 8);
  const encrypted = /\/Encrypt\b/.test(src);
  let pageCount = (src.match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
  if (!pageCount) pageCount = Math.max(0, ...[...src.matchAll(/\/Count\s+(\d+)/g)].map(m => +m[1]));
  const pages = [];
  for (const m of src.matchAll(/stream\r?\n/g)) {
    const start = m.index + m[0].length;
    const end = src.indexOf('endstream', start);
    if (end < 0) continue;
    const dict = src.slice(Math.max(0, m.index - 600), m.index);
    let data = buf.subarray(start, end);
    if (data[data.length - 1] === 0x0a) data = data.subarray(0, -1);
    if (data[data.length - 1] === 0x0d) data = data.subarray(0, -1);
    let content = null;
    if (/FlateDecode/.test(dict)) { try { content = latin1(await inflateBytes(data)); } catch {} }
    else if (!/\/Filter\b/.test(dict)) content = latin1(data);
    if (content && /\b(BT|Tj|TJ)\b/.test(content)) {
      const t = streamText(content).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      if (t) pages.push(t);
    }
  }
  const text = pages.join('\n\n');
  // Table heuristic: consecutive lines splitting into >=2 columns on tabs / 2+ spaces / |
  const tables = []; let run = [];
  const flush = () => { if (run.length >= 2) tables.push({ columns: run[0].length, rows: run }); run = []; };
  for (const line of text.split('\n')) {
    const cells = line.split(/\t|\s{2,}|\s\|\s/).map(c => c.trim()).filter(Boolean);
    if (cells.length >= 2 && (!run.length || cells.length === run[0].length)) run.push(cells);
    else { flush(); if (cells.length >= 2) run = [cells]; }
  }
  flush();
  return {
    version, encrypted, pageCount: pageCount || pages.length || null,
    metadata: {
      title: metaField(src, 'Title'), author: metaField(src, 'Author'),
      subject: metaField(src, 'Subject'), keywords: metaField(src, 'Keywords'),
      creator: metaField(src, 'Creator'), producer: metaField(src, 'Producer'),
      createdAt: pdfDate(metaField(src, 'CreationDate')), modifiedAt: pdfDate(metaField(src, 'ModDate')),
    },
    text: text.slice(0, 100000), wordCount: text.split(/\s+/).filter(Boolean).length,
    pages: pages.map(p => p.slice(0, 20000)), tables: tables.slice(0, 20),
    limits: 'Basic zero-dependency parser: unencrypted PDFs, FlateDecode text only; no OCR; compressed object streams not unpacked; CID fonts may garble; tables are a whitespace heuristic.',
  };
}
async function r9(input = {}) {
  let buf;
  if (input.pdfBase64) {
    buf = Uint8Array.from(atob(String(input.pdfBase64).replace(/^data:application\/pdf;base64,/, '').replace(/\s/g, '')), c => c.charCodeAt(0));
    if (buf.length > 5_000_000) throw new Error('PDF too large (>5MB)');
    if (!buf.length) throw new Error('pdfBase64 is required (empty decode)');
  } else if (input.url) {
    const got = await fetchBuffer(assertPublicUrl(input.url).href);
    if (got.status >= 400) throw new Error(`upstream HTTP ${got.status}`);
    buf = got.buffer;
  } else throw new Error('pdfBase64 or url is required');
  return { sizeBytes: buf.length, ...(await parsePdf(buf)) };
}


// ---- R10 (HTTPS + crt.sh instead of node:tls) ----
// R10 SSL / Privacy / Dead-Link Audit for a public URL (or supplied HTML+headers).
// Public data only; private/loopback targets and links are never fetched.
const TRACKERS = [
  ['Google Analytics', /google-analytics\.com|gtag\(/i], ['Google Tag Manager', /googletagmanager\.com/i],
  ['Meta Pixel', /connect\.facebook\.net|fbq\(/i], ['Hotjar', /hotjar\.com/i],
  ['Microsoft Clarity', /clarity\.ms/i], ['TikTok Pixel', /analytics\.tiktok\.com/i],
  ['LinkedIn Insight', /snap\.licdn\.com/i], ['X/Twitter Pixel', /static\.ads-twitter\.com|twq\(/i],
  ['Mixpanel', /mixpanel/i], ['Segment', /cdn\.segment\.com/i], ['Intercom', /intercom/i],
  ['Crisp', /crisp\.chat/i], ['Yandex Metrika', /mc\.yandex\.ru/i], ['Baidu Tongji', /hm\.baidu\.com/i]];
async function sslCheck(hostname) {
  // Workers cannot open raw TLS sockets. Substitute: HTTPS reachability via
  // fetch + latest certificate-transparency entry from crt.sh. CT expiry is
  // the latest logged certificate, which may not be the one currently
  // served; when CT lookup fails, expiry fields are null (never invented).
  const out = { checked: true, method: 'https-fetch+crt.sh', protocol: null, authorized: null,
    issuer: null, subject: hostname, validFrom: null, validTo: null, daysRemaining: null, altNames: null };
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
    try {
      const r = await fetch(`https://${hostname}/`, { method: 'HEAD', redirect: 'follow', signal: ctl.signal,
        headers: { 'user-agent': 'tokyo-data-labs/1.0 (+public-data-api)' } });
      out.httpsReachable = true; out.httpsStatus = r.status;
    } finally { clearTimeout(t); }
  } catch (e) { out.httpsReachable = false; out.error = e.name === 'AbortError' ? 'HTTPS timeout' : e.message; }
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch(`https://crt.sh/?q=${encodeURIComponent(hostname)}&output=json&exclude=expired&deduplicate=Y`,
        { signal: ctl.signal, headers: { 'user-agent': 'tokyo-data-labs/1.0 (+public-data-api)' } });
      if (r.ok) {
        const rows = await r.json();
        const rowsForHost = (Array.isArray(rows) ? rows : []).filter(x =>
          String(x.common_name || '').toLowerCase() === hostname.toLowerCase() && x.not_after);
        rowsForHost.sort((a, b) => Date.parse(b.not_after) - Date.parse(a.not_after));
        const latest = rowsForHost[0];
        if (latest) {
          out.issuer = latest.issuer_name || null;
          out.validFrom = latest.not_before || null;
          out.validTo = latest.not_after || null;
          out.daysRemaining = Math.floor((Date.parse(latest.not_after) - Date.now()) / 86400000);
          out.altNames = latest.name_value || null;
          out.certSource = 'crt.sh latest logged certificate (may differ from served certificate)';
        }
      }
    } finally { clearTimeout(t); }
  } catch {}
  if (!out.validTo) out.certSource = 'unavailable (crt.sh lookup failed or no entry); expiry not fabricated';
  return out;
}
async function checkLinks(links, injected) {
  const out = [];
  const queue = links.slice(0, 10);
  let i = 0;
  async function worker() {
    while (i < queue.length) {
      const url = queue[i++];
      if (injected && url in injected) { out.push({ url, status: injected[url], dead: injected[url] >= 400 }); continue; }
      try {
        assertPublicUrl(url);
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
        try {
          const r = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: ctl.signal,
            headers: { 'user-agent': 'tokyo-data-labs/1.0 (+public-data-api)' } });
          out.push({ url, status: r.status, dead: r.status >= 400 });
        } finally { clearTimeout(t); }
      } catch (e) { out.push({ url, status: null, dead: true, error: e.name === 'AbortError' ? 'timeout' : e.message }); }
    }
  }
  await Promise.all(Array.from({ length: Math.min(5, queue.length) }, worker));
  return out.sort((a, b) => links.indexOf(a.url) - links.indexOf(b.url));
}
async function r10(input = {}) {
  if (!input.url && !input.html) throw new Error('url is required');
  const target = assertPublicUrl(input.url || 'https://example.invalid/');
  let html = input.html, headers = {}, finalUrl = input.url || null, status = null;
  if (!html) {
    const got = await fetchText(target.href);
    html = got.text; headers = got.headers; finalUrl = got.finalUrl; status = got.status;
  } else headers = Object.fromEntries(Object.entries(input.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
  const https = (finalUrl || '').startsWith('https://');
  const h = name => headers[name] ?? null;
  const securityHeaders = {
    strictTransportSecurity: h('strict-transport-security'),
    contentSecurityPolicy: h('content-security-policy') ? 'present' : null,
    xContentTypeOptions: h('x-content-type-options'),
    xFrameOptions: h('x-frame-options') || (/frame-ancestors/i.test(h('content-security-policy') || '') ? 'via CSP frame-ancestors' : null),
    referrerPolicy: h('referrer-policy'),
    permissionsPolicy: h('permissions-policy') ? 'present' : null,
  };
  const setCookie = h('set-cookie');
  const cookies = setCookie ? String(setCookie).split(/,(?=[^;]+?=)/).map(c => ({
    name: c.split('=')[0].trim(), secure: /;\s*secure/i.test(c), httpOnly: /;\s*httponly/i.test(c),
    sameSite: c.match(/;\s*samesite=(\w+)/i)?.[1] || null })) : [];
  const mixedContent = https
    ? [...new Set([...html.matchAll(/(?:src|href)=["'](http:\/\/[^"']+)["']/gi)].map(m => m[1]))].slice(0, 20) : [];
  const trackers = TRACKERS.filter(([, re]) => re.test(html)).map(([n]) => n);
  const privacyPolicyUrl = html.match(/href=["']([^"']*(?:privacy|プライバシー)[^"']*)["']/i)?.[1] || null;
  const cookieBanner = /cookie/i.test(html) && /(consent|accept|同意|クッキー)/i.test(html);
  const allLinks = [...new Set([...html.matchAll(/<a[^>]+href=["']([^"'#]+)["']/gi)]
    .map(m => { try { return new URL(m[1], finalUrl || 'https://example.invalid').href; } catch { return null; } })
    .filter(u => u && /^https?:/.test(u)))];
  const doLinks = input.checkLinks ?? (!input.html || !!input.linkStatuses);
  const links = doLinks ? await checkLinks(allLinks, input.linkStatuses) : [];
  const deadLinks = links.filter(l => l.dead);
  let ssl = input.ssl ?? null;
  if (!ssl && !input.html && https) ssl = await sslCheck(new URL(finalUrl).hostname);
  if (!ssl) ssl = { checked: false, error: https ? 'not checked (supplied HTML)' : 'not HTTPS' };
  const findings = [];
  const add = (level, msg) => findings.push({ level, msg });
  if (!https) add('high', 'Page is not served over HTTPS');
  if (https && !securityHeaders.strictTransportSecurity) add('medium', 'Missing Strict-Transport-Security (HSTS)');
  if (!securityHeaders.contentSecurityPolicy) add('medium', 'Missing Content-Security-Policy');
  if (securityHeaders.xContentTypeOptions !== 'nosniff') add('low', 'X-Content-Type-Options is not nosniff');
  if (!securityHeaders.xFrameOptions) add('low', 'No clickjacking protection (X-Frame-Options / frame-ancestors)');
  if (!securityHeaders.referrerPolicy) add('low', 'Missing Referrer-Policy');
  if (mixedContent.length) add('high', `${mixedContent.length} mixed-content http:// resource(s) on HTTPS page`);
  for (const c of cookies) {
    if (https && !c.secure) add('medium', `Cookie ${c.name} lacks Secure flag`);
    if (!c.httpOnly) add('low', `Cookie ${c.name} lacks HttpOnly flag`);
    if (!c.sameSite) add('low', `Cookie ${c.name} lacks SameSite`);
  }
  if (trackers.length && !privacyPolicyUrl) add('medium', `${trackers.length} tracker(s) present but no privacy-policy link found`);
  if (trackers.length && !cookieBanner) add('low', 'Trackers present, no cookie-consent banner detected');
  if (deadLinks.length) add('medium', `${deadLinks.length} dead link(s) among ${links.length} checked`);
  if (ssl.checked && ssl.daysRemaining != null && ssl.daysRemaining < 30)
    add(ssl.daysRemaining < 0 ? 'high' : 'medium', `TLS certificate expires in ${ssl.daysRemaining} day(s)`);
  if (ssl.checked && ssl.authorized === false) add('high', 'TLS certificate not authorized by trust store');
  let score = 100;
  for (const f of findings) score -= f.level === 'high' ? 25 : f.level === 'medium' ? 10 : 4;
  score = Math.max(0, score);
  return { url: finalUrl, status, https, ssl, securityHeaders, cookies, mixedContent,
    privacy: { trackers, privacyPolicyUrl, cookieBannerDetected: cookieBanner },
    linksChecked: links.length, links, deadLinks, findings, score,
    grade: score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F' };
}


// ---- MCP Streamable HTTP endpoint (POST /mcp, JSON-RPC 2.0) ----
const MCP_TOOLS = [
  { name: 'japan_business_data_normalizer', fn: r1, description: 'Normalize Japanese business data: full-width to half-width text, Japanese era dates to ISO, JPY amounts, area, walk minutes, postal codes, business-day addition.',
    inputSchema: { type: 'object', properties: { text: {type:'string'}, eraDate: {type:'string', description:'e.g. 令和7年1月15日'}, amount: {type:'string'}, area: {type:'string'}, walk: {type:'string'}, postalCode: {type:'string'}, date: {type:'string'}, businessDaysAdd: {type:'integer'} } } },
  { name: 'invoice_receipt_parser', fn: r2, description: 'Parse Japanese invoice/receipt text into structured fields and totals.',
    inputSchema: { type: 'object', properties: { text: {type:'string'} }, required: ['text'] } },
  { name: 'landed_cost_profit_calculator', fn: r3, description: 'Calculate landed cost and profit including shipping, duty and VAT by destination/platform.',
    inputSchema: { type: 'object', properties: { salePrice:{type:'number'}, cost:{type:'number'}, shipping:{type:'number'}, destination:{type:'string'}, platform:{type:'string'}, dutyRate:{type:'number'}, vatRate:{type:'number'}, currency:{type:'string'} }, required: ['salePrice','cost'] } },
  { name: 'web_to_markdown_extractor', fn: r4, description: 'Fetch a public web page (or accept HTML) and extract clean Markdown for RAG.',
    inputSchema: { type: 'object', properties: { url:{type:'string'}, html:{type:'string'} } } },
  { name: 'b2b_domain_tech_stack', fn: r5, description: 'Detect the tech stack of a business domain from its public homepage.',
    inputSchema: { type: 'object', properties: { domain:{type:'string'}, html:{type:'string'} }, required: ['domain'] } },
  { name: 'email_domain_validator', fn: r6, description: 'Validate an email/domain: syntax, MX, SPF, DMARC via DNS-over-HTTPS, disposable-domain check. Domain-level only, no mailbox enumeration.',
    inputSchema: { type: 'object', properties: { email:{type:'string'}, domain:{type:'string'} } } },
  { name: 'url_metadata_extractor', fn: r7, description: 'Extract metadata (title, description, OpenGraph, canonical, etc.) from a public URL or HTML.',
    inputSchema: { type: 'object', properties: { url:{type:'string'}, html:{type:'string'} } } },
  { name: 'fx_rates', fn: r8, description: 'Currency conversion with real exchange rates (latest or historical date).',
    inputSchema: { type: 'object', properties: { from:{type:'string'}, to:{type:'string'}, amount:{type:'number'}, date:{type:'string'} }, required: ['from','to'] } },
  { name: 'pdf_text_extractor', fn: r9, description: 'Extract text from a PDF given by public URL or base64.',
    inputSchema: { type: 'object', properties: { url:{type:'string'}, pdfBase64:{type:'string'} } } },
  { name: 'website_audit', fn: r10, description: 'Audit a public website: HTTPS, security headers, cookies, trackers, dead links, score and grade.',
    inputSchema: { type: 'object', properties: { url:{type:'string'}, html:{type:'string'}, checkLinks:{type:'boolean'} } } },
];
async function handleMcp(req) {
  if (req.method === 'GET')
    return json(405, { error: 'MCP Streamable HTTP: use POST /mcp with JSON-RPC 2.0; server-initiated SSE stream not offered' });
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' });
  let msg;
  try { const t = await req.text(); if (t.length > 8_000_000) return json(413, { error: 'body too large' }); msg = JSON.parse(t); }
  catch { return json(200, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
  const msgs = Array.isArray(msg) ? msg : [msg];
  const out = [];
  for (const m of msgs) {
    const id = m && 'id' in m ? m.id : null;
    const isNotification = !m || !('id' in m);
    const reply = result => { if (!isNotification) out.push({ jsonrpc: '2.0', id, result }); };
    const fail = (code, message) => { if (!isNotification) out.push({ jsonrpc: '2.0', id, error: { code, message } }); };
    try {
      switch (m && m.method) {
        case 'initialize':
          reply({ protocolVersion: '2025-03-26', capabilities: { tools: {} },
            serverInfo: { name: 'tokyo-data-labs-api', version: '1.0.0' } }); break;
        case 'notifications/initialized': case 'notifications/cancelled': break;
        case 'ping': reply({}); break;
        case 'tools/list':
          reply({ tools: MCP_TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) }); break;
        case 'tools/call': {
          const tool = MCP_TOOLS.find(t => t.name === (m.params && m.params.name));
          if (!tool) { fail(-32602, 'unknown tool: ' + (m.params && m.params.name)); break; }
          try {
            const result = await tool.fn((m.params && m.params.arguments) || {});
            reply({ content: [{ type: 'text', text: JSON.stringify(result) }], isError: false });
          } catch (e) {
            reply({ content: [{ type: 'text', text: JSON.stringify({ error: e.message }) }], isError: true });
          }
          break;
        }
        default: fail(-32601, 'method not found: ' + (m && m.method));
      }
    } catch (e) { fail(-32603, e.message); }
  }
  if (!out.length) return new Response(null, { status: 202 });
  return json(200, Array.isArray(msg) ? out : out[0]);
}


// ---- Worker entry ----
const ROUTES = { '/r1/normalize': r1, '/r2/parse': r2, '/r3/landed-cost': r3, '/r4/extract': r4,
  '/r5/domain': r5, '/r6/email-domain': r6, '/r7/metadata': r7, '/r8/fx': r8, '/r9/pdf': r9, '/r10/audit': r10 };
const json = (code, obj) => new Response(JSON.stringify(obj), { status: code, headers: { 'content-type': 'application/json' } });
export default {
  async fetch(req, env = {}) {
    const path = new URL(req.url).pathname;
    if (path === '/health') return json(200, { ok: true, apis: Object.keys(ROUTES), mcp: '/mcp' });
    if (path === '/mcp') return handleMcp(req); // MCP endpoint bypasses RapidAPI secret gate
    const fn = ROUTES[path];
    if (!fn || req.method !== 'POST') return json(404, { error: 'POST one of ' + Object.keys(ROUTES).join(', ') });
    const secrets = String(env.RAPIDAPI_PROXY_SECRET || '').split(',').map(s => s.trim()).filter(Boolean);
    if (secrets.length && !secrets.includes(req.headers.get('x-rapidapi-proxy-secret') || ''))
      return json(401, { error: 'unauthorized' });
    let body = {};
    try { const t = await req.text(); if (t.length > 8_000_000) return json(413, { error: 'body too large' }); body = t ? JSON.parse(t) : {}; }
    catch { return json(400, { error: 'invalid JSON body' }); }
    try { return json(200, await fn(body)); }
    catch (e) { return json(/required|must be|provide|blocked|only|not a PDF|too large|Invalid URL/.test(e.message) ? 400 : 502, { error: e.message }); }
  }
};
