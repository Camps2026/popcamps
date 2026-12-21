// Session 40 (Phase H of the audit, H-1 to H-10): sharing tags and icons (H-1), the Supabase code after the page (H-2), both camp
// pages at once (H-3), the footer below the first screen (H-4), search-engine details (H-5), the opt-out link's words (H-6), the
// results summary's name (H-7), no video (H-8), the 404 page (H-9), the sitemap's date (H-10).
// H-1-PIC: the sharing picture P approved (og-image-2027.png).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startSite } from './harness.mjs';
import { newPage, T } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn, ready = true) => test(name, async () => { const p = await newPage(site, cfg); await p.open({ ready }); await fn(p, p.s40); await p.finish(); });
const INDEX = process.env.SITE_INDEX || new URL('../index.html', import.meta.url).pathname, DIR = path.dirname(INDEX);
const HTML = fs.readFileSync(INDEX, 'utf8'), HEAD = HTML.split('</head>')[0];
const meta = (attr, key) => { const m = HEAD.match(new RegExp(`<meta ${attr}="${key.replace(/:/g, ':')}" content="([^"]*)">`)); return m && m[1].replace(/&#39;/g, "'"); };
const og = (k) => meta('property', k), tw = (k) => meta('name', k);
// A PNG's or JPEG's size and kind, read from the file itself
function picture(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) === 0x89504e47) return { kind: 'png', w: b.readUInt32BE(16), h: b.readUInt32BE(20), alpha: [4, 6].includes(b[25]), bytes: b.length };
  if (b[0] === 0xff && b[1] === 0xd8) { for (let i = 2; i < b.length;) { const m = b[i + 1], len = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return { kind: 'jpeg', h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7), alpha: false, bytes: b.length }; i += 2 + len; } }
  return { kind: 'other', bytes: b.length };
}
const SITE = 'https://popcamps.one/', ALT = "PopCamps: find your kid's summer camp across Washington State";

// ---------------- H-1 ----------------
test('H-1 sharing tags: site name, one picture for every app, its size and description; the home-screen icon', () => {
  assert.equal(og('og:site_name'), 'PopCamps');
  const pic = og('og:image'); assert.ok(pic.startsWith(SITE), pic); assert.equal(tw('twitter:image'), pic);
  assert.equal(og('og:image:width'), '1200'); assert.equal(og('og:image:height'), '630');
  assert.equal(og('og:image:alt'), ALT); assert.equal(tw('twitter:image:alt'), ALT);
  assert.match(HEAD, /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png">/);
  assert.doesNotMatch(HTML, /og-image\.png/); assert.equal(fs.existsSync(path.join(DIR, 'og-image.png')), false, 'the old 5 MB picture is gone');
});
test('H-1 the home-screen icon file: PNG, 180 × 180, no see-through corners, small', () => {
  const i = picture(path.join(DIR, 'apple-touch-icon.png')); assert.deepEqual([i.kind, i.w, i.h, i.alpha], ['png', 180, 180, false]); assert.ok(i.bytes < 20000, `${i.bytes} bytes`);
});
test('H-1 the tab icon: the Day camp scene (mint sky, mountain, meadow, deep green P), rounded, no text or font', () => {
  const svg = fs.readFileSync(path.join(DIR, 'favicon.svg'), 'utf8');
  assert.match(svg, /<clipPath id="c"><rect width="64" height="64" rx="14"\/><\/clipPath>/); assert.match(svg, /#E2F1EC/); assert.match(svg, /fill="#B9DAD3"/); assert.match(svg, /fill="#4C8C80"/);
  assert.match(svg, /<path fill="#143430" fill-rule="evenodd" d="M20 12H36A12 12 0 0 1 36 36H28V52H20ZM28 20V28H36A4 4 0 0 0 36 20Z"/);
  assert.doesNotMatch(svg, /<text|font|<image|#3FD1B8/i);
});
test('H-1-PIC the picture is there, 1200 × 630, under 300 KB', () => {
  const file = path.join(DIR, new URL(og('og:image')).pathname); assert.ok(fs.existsSync(file), `${path.basename(file)} is not in the site folder yet`);
  const i = picture(file); assert.ok(['png', 'jpeg'].includes(i.kind), i.kind); assert.deepEqual([i.w, i.h], [1200, 630]); assert.ok(i.bytes < 307200, `${i.bytes} bytes`);
  assert.equal(path.extname(file), i.kind === 'png' ? '.png' : '.jpg');
});

// ---------------- H-2 ----------------
test('H-2 the Supabase code comes right before the main script, not in the <head>', () => {
  const tags = HTML.match(/<script[^>]*jsdelivr[^>]*><\/script>/g); assert.equal(tags.length, 1);
  assert.doesNotMatch(HEAD, /jsdelivr/); assert.equal((HEAD.match(/<script/g) || []).length, 2, 'only Google\'s two');
  const after = HTML.slice(HTML.indexOf('</footer>'));
  assert.match(after, /^<\/footer>\s*<div data-test="toast"[^>]*><\/div>\s*<!--[^]*?-->\s*<script src="https:\/\/cdn\.jsdelivr\.net[^>]*><\/script>\s*<script>\n/);
});
t('H-2 the page still loads the camps and the account', {}, async (p) => {
  assert.ok(await p.resultCount() > 5); await p.newFamily(); await p.familyLoaded();
});

// ---------------- H-3 ----------------
t('H-3 both camp pages are asked for before the first one answers', { campsDelay: 800 }, async (p, s) => {
  await p.sleep(300); assert.equal(await s.campRequests(), 2); await p.campsReady(); assert.equal(await s.campRequests(), 2);
}, false);
for (const [copies, pages] of [[60, 2], [110, 3]]) t(`H-3 ${20 * (copies + 1)} camp rows: every camp listed, ${pages} pages asked`, { copies }, async (p, s) => {
  const n = await p.resultCount(); assert.equal(await s.campRequests(), pages);
  await p.cfg({}); await p.reload(); assert.equal(n, (copies + 1) * await p.resultCount());
});
t('H-3 the first page failing: "Could not load camp data", no extra error in the console', { fail: { 'camps.select': 'network' } }, async (p) => {
  await p.s40.loadError();
}, false);

// ---------------- H-4 ----------------
for (const w of [320, 390]) t(`H-4 at ${w} px a results link while camps load: the footer starts below the screen`, { campsDelay: 3000 }, async (p, s) => {
  await p.resize(w, 844); await p.open({ ready: false, hash: '#search?city=Seattle%2C+WA' }); await p.sleep(400);
  const f = await s.footer(); assert.ok(f.top >= f.screen, JSON.stringify(f)); assert.equal(f.wide, false);
}, false);
t('H-4 a short screen ("This camp isn’t listed anymore"): the footer is below the screen', {}, async (p, s) => {
  await p.open({ ready: false, hash: '#camp-987654' }); await s.campGone();
  const f = await s.footer(); assert.ok(f.top >= f.screen, JSON.stringify(f));
}, false);

// ---------------- H-5 ----------------
test('H-5 one structured-data block (WebSite, Washington), og:url like the canonical, a short description', () => {
  const blocks = [...HTML.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map((m) => JSON.parse(m[1]));
  assert.equal(blocks.length, 1); const b = blocks[0];
  assert.deepEqual(Object.keys(b).sort(), ['@context', '@type', 'description', 'name', 'url']); assert.equal(b['@type'], 'WebSite'); assert.equal(b.url, SITE); assert.match(b.description, /^Washington state /);
  assert.doesNotMatch(HTML, /LocalBusiness|potentialAction|\?search=|Pacific Northwest/);
  assert.equal(og('og:url'), SITE); assert.match(HEAD, new RegExp(`<link rel="canonical" href="${SITE}">`));
  const d = meta('name', 'description'); assert.ok(d.length <= 155, `${d.length}`); assert.match(d, /on PopCamps\.$/);
});

// ---------------- H-6 ----------------
t('H-6 the opt-out link says what it is (same address, new tab); no link on Privacy shows a bare Google address', {}, async (p, s) => {
  await p.openPrivacy(); assert.deepEqual(await s.optOut(), { text: "Google's opt-out browser add-on", href: 'https://tools.google.com/dlpage/gaoptout', target: '_blank', bare: [] });
});

// ---------------- H-7 ----------------
t('H-7 the results summary is named by the words it shows, then "change search", and follows the search', {}, async (p, s) => {
  await p.showCamps(); let x = await s.summary(); assert.equal(x.name, `${x.shown} , change search`); assert.match(x.name, /^All of Washington · Any age Any dates/);
  await p.search({ start: '2027-07-05', end: '2027-07-09' }); x = await s.summary(); assert.equal(x.name, `${x.shown} , change search`); assert.match(x.name, /Jul 5 – 9, 2027 , change search$/);
});

// ---------------- H-8 ----------------
test('H-8 no video in the site folder, and nothing names one', () => {
  assert.deepEqual(fs.readdirSync(DIR).filter((f) => /\.(mp4|mov|webm)$/i.test(f)), []); assert.doesNotMatch(HTML, /\.mp4|\.mov\b|\.webm/i);
});

// ---------------- H-9 ----------------
test('H-9 an address that doesn’t exist answers 404 with the PopCamps 404 page', async () => {
  for (const a of ['/no-such-page', '/a/b/c', '/PopCamps.mp4']) {
    const r = await fetch(site.origin + a); assert.equal(r.status, 404, a); assert.match(await r.text(), /<title>Page not found · PopCamps<\/title>/, a);
  }
});
for (const w of [320, 390]) t(`H-9 at ${w} px the 404 page: its words, links home, no script, fits, readable; "Search camps" opens PopCamps`, {}, async (p, s) => {
  await p.resize(w, 844); await p.goUrl(`${p.origin}/some/old/link`);
  const o = await s.other();
  assert.equal(o.title, 'Page not found · PopCamps'); assert.deepEqual(o.h1, ['This page isn’t on PopCamps']);
  assert.deepEqual(o.links, [['/', 'PopCamps'], ['/', 'Search camps']]); assert.equal(o.scripts, 0); assert.equal(o.robots, 'noindex'); assert.equal(o.wide, false); assert.match(o.font, /^"Plus Jakarta Sans"/);
  assert.ok(o.refs.every((r) => r.startsWith('/') || r.startsWith('https://')), JSON.stringify(o.refs));
  assert.deepEqual(await p.access(), { unnamed: [], small: [], faint: [] });
  await s.searchCamps(); await s.homeShown();
}, false);
test('H-9 the 404 page’s styles are the same as index.html’s', () => {
  // Every top-level rule (rules inside @media left out), as selector -> list of its declaration sets
  const css = (html) => { const out = {}; for (const m of html.matchAll(/<style>([^]*?)<\/style>/g)) { const top = m[1].replace(/\/\*[^]*?\*\//g, '').replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    for (const r of top.matchAll(/([^{}]+)\{([^{}]*)\}/g)) for (const sel of r[1].split(',')) (out[sel.trim()] ||= []).push(r[2].split(';').map((d) => d.trim()).filter(Boolean).sort().join(';')); } return out; };
  const site404 = css(fs.readFileSync(path.join(DIR, '404.html'), 'utf8')), main = css(HTML);
  for (const sel of ['*', 'html', 'body', 'a', 'h1', ':focus-visible', '.wrap', 'nav.top .bar', '.logo .pop', '.logo .pop span:first-child', '.btn', '.btn:hover', '.state', '.state p', '.state .btn', '.h1']) {
    assert.equal(site404[sel].length, 1, sel); assert.ok((main[sel] || []).includes(site404[sel][0]), `${sel}: ${site404[sel][0]}`);
  }
  const root = (h) => Object.fromEntries([...h.replace(/\/\*[^]*?\*\//g, '').match(/:root\s*\{([^}]*)\}/)[1].matchAll(/(--[\w-]+):([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  const r404 = root(fs.readFileSync(path.join(DIR, '404.html'), 'utf8')), rMain = root(HTML); for (const k of Object.keys(r404)) assert.equal(r404[k], rMain[k], k);
  assert.match(fs.readFileSync(path.join(DIR, '404.html'), 'utf8'), /@media\(max-width:359px\)\{nav\.top \.bar\{padding-left:12px;gap:8px;\}\}/);
});

// ---------------- H-10 ----------------
test('H-10 the sitemap: the home page once and first, dated this release or later (Session 41: the generated pages follow it)', () => {
  const x = fs.readFileSync(path.join(DIR, 'sitemap.xml'), 'utf8');
  const all = [...x.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]); assert.equal(all[0], SITE); assert.equal(all.filter((a) => a === SITE).length, 1);
  assert.ok(all.slice(1).every((a) => /^https:\/\/popcamps\.one\/(camps|summer-camps)\/([a-z0-9-]+\/)?$/.test(a)), all.join(' '));
  const d = x.match(/<lastmod>(\d{4}-\d\d-\d\d)<\/lastmod>/)[1]; assert.ok(d >= '2026-12-18', d);
});
