// Session 41: the generated pages for search engines and AI tools (site-pages/). The main check: a generated page says the same
// as the real app in Chrome, listing by listing. Also addresses, titles, city pages, sitemap, what stops the generator,
// removed camps, and the pages committed in this repo.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { startSite } from './harness.mjs';
import { newPage } from './page.mjs';
import { build, slugOf, citySlug, assignSlugs, pagesCss, SITE } from '../site-pages/build.mjs';

const INDEX = process.env.SITE_INDEX || new URL('../index.html', import.meta.url).pathname, DIR = path.dirname(INDEX), HTML = fs.readFileSync(INDEX, 'utf8');
const HOME = '  <url>\n    <loc>https://popcamps.one/</loc>\n    <lastmod>2026-12-18</lastmod>\n  </url>', TODAY = '2027-01-05';
const weeks = Array.from({ length: 24 }, (_, i) => { const d = new Date(Date.UTC(2027, 5, 21 + 7 * Math.floor(i / 3))), e = new Date(+d + 4 * 864e5); return { id: 9000 + i, camp_season_id: 900, start_date: d.toISOString().slice(0, 10), end_date: e.toISOString().slice(0, 10), label: `Program ${i + 1}`, age_min: 5 + (i % 3), age_max: 12, hours: i % 2 ? '9am–12pm' : '9am–3pm', price_text: '$999/week' }; });
// Sample listings with every kind in them: 24 sessions (51), no link (51's neighbour 122), contact (40) and phone (41) registration, half ages and a
// description (29), several locations (27), only a name and a place (33), two of the same name and city (39, 40), registration dates (3, 8, 34); 34 starts before 8
const none = { age_min: null, age_max: null, hours: null, session_dates: null, description: null, before_after_care: 'No', meals_available: 'No', overnight_camp: 'No' };
const CFG = { seasons: 'on',
  moreSeasons: { camp_seasons: [{ id: 900, camp_id: 51, season_year: 2027, status: 'partial', last_checked_at: '2026-12-08T20:00:00Z', price_text: '$999/week', notes: '' }, { id: 901, camp_id: 41, season_year: 2027, status: 'not_posted' }], camp_sessions: [...weeks, { id: 9100, camp_season_id: 104, start_date: '2027-06-07', end_date: '2027-06-11' }] },
  seasonPatch: { 34: { status: 'partial', registration_opens: '2027-01-21' }, 3: { registration_opens: '2026-11-30' }, 8: { registration_opens_text: 'Mid-January 2027' } },
  campPatch: { 122: { website_url: null }, 40: { camp_name: 'Skills Institute Soccer Camp – Redmond', registration_type: 'Contact form' }, 41: { registration_type: 'Phone' }, 27: { city_state: 'Multiple Locations, WA' }, 33: none,
    29: { age_min: 3.5, description: 'Crafts & games.\nBring <lunch> & a hat.', before_after_care: 'Yes', meals_available: 'Yes', session_dates: 'Jun 22–26 — $450, Jul 6–10', hours: '9am–3pm' } } };
let site, out, rows, made;
const make = (o = {}) => build({ html: HTML, rows, today: TODAY, home: HOME, want: { all: true, newCities: true }, ...o });
const copy = (x) => JSON.parse(JSON.stringify(x));
before(async () => {
  out = fs.mkdtempSync(path.join(os.tmpdir(), 'popcamps-pages-')); site = await startSite({ pages: out });
  const p = await newPage(site, CFG); await p.open(); rows = await p.s41.rows(); await p.finish(); made = make();
  for (const [f, text] of made.files) { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.writeFileSync(path.join(out, f), text); }
});
after(async () => { await site.close(); fs.rmSync(out, { recursive: true, force: true }); });
const slug = (id, m = made) => m.next.camps[id].slug, at = (id) => `${site.origin}/camps/${slug(id)}/`, page = (id, m = made) => m.files.get(`camps/${slug(id, m)}/index.html`);
const plain = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ');
// The one wording difference (P, Dec 21, 2026): a registration date always has its year on a generated page
const noYear = (t) => t.replace(/(Registration open(?:s|ed) [A-Z][a-z]{2} \d+), \d{4}/g, '$1');

test('every listing says the same as in the app: type, name, place, tiles, dates, sessions, labels, links (camps, programs, provider)', async () => {
  assert.equal(rows.camps.length, 20); const app = await newPage(site, CFG), gen = await newPage(site, CFG); await app.open(); const seen = [];
  for (const c of rows.camps) {
    const a = await app.s41.app(c); await gen.goUrl(at(c.id)); const g = await gen.s41.read(), what = `${c.id} ${c.camp_name}`;
    if (a.cards) { assert.deepEqual([g.type, g.name, g.loc, g.ages], a.words, what); assert.equal(g.site, a.site, what); assert.equal(g.programs, `${a.cards.length} programs`); assert.deepEqual(g.cards.map((x) => noYear(x.text)), a.cards.map(noYear), what); }
    else { assert.equal(noYear(g.words), noYear(a.words), what); assert.deepEqual(g.bars, a.bars, what); assert.equal(g.register, a.register, what); }
    assert.equal(g.broken, 0, what); seen.push(a.words);
  }
  const all = seen.join('\n'); // every kind was really there
  for (const w of ['2027 dates not yet on PopCamps', 'Not running in 2027', 'Last summer (2026)', 'Last summer’s dates (2026)', 'programs by week', '2027 sessions', 'More 2027 dates not yet posted', 'Website link being updated', 'How to contact this camp', 'Get phone number', 'registers through', '3½', 'Overnight', 'Not posted yet']) assert.ok(all.includes(w), w);
  await app.finish(); await gen.finish();
});
test('the city page: the app’s city search, same camps, same words, soonest first; from 5 listings on', async () => {
  const app = await newPage(site, CFG), gen = await newPage(site, CFG); await app.open(); const a = await app.s41.appCity('Seattle');
  await gen.goUrl(`${site.origin}/summer-camps/seattle/`); const g = await gen.s41.read();
  assert.ok(g.count.startsWith(`${a.count} · `), g.count); assert.deepEqual(g.h1, ['Summer camps in Seattle, WA']); assert.equal(g.title, 'Summer camps in Seattle, WA · PopCamps');
  const sort = (l) => l.map((x) => `${x.id} ${noYear(x.text)}`).sort(); assert.deepEqual(sort(g.cards), sort(a.cards));
  const dated = (l) => l.filter((x) => !/not yet on PopCamps|Not running/.test(x.text)).map((x) => x.id); assert.deepEqual(dated(g.cards), dated(a.cards)); assert.deepEqual(g.cards.slice(0, dated(g.cards).length).map((x) => x.id), dated(g.cards)); assert.deepEqual(dated(g.cards), ['34', '8']); // the later listing starts sooner
  assert.ok(g.cards.every((x) => x.href === `/camps/${slug(x.id)}/`)); assert.deepEqual(Object.keys(made.next.cities), ['seattle']); // Redmond has 3, Shoreline 3
  await app.finish(); await gen.finish();
});
test('a provider is left out of its city when a program is listed; the provider page lists every program', () => {
  const e = made.engine.cities['Shoreline, WA']; assert.deepEqual(e.ids.slice().sort(), [1838, 1839, 1840]);
  for (const id of [1838, 1839, 1840]) { assert.ok(page(1837).includes(`href="/camps/${slug(id)}/"`)); assert.ok(page(id).includes(`data-test="all-programs" href="/camps/${slug(1837)}/"`)); }
});
test('labels and rules: "Last summer (2026)" wherever the app has it, the disclaimer everywhere, no price, no script text, the year on registration dates', () => {
  for (const c of rows.camps) { const t = plain(page(c.id)); assert.doesNotMatch(t, /\$\s?\d/, c.camp_name); assert.match(t, /always confirm with the camp before you register\./, c.camp_name); assert.match(t, /This page was last updated Jan 5, 2027\./); }
  assert.match(plain(page(29)), /Hours 9am–3pm Last summer \(2026\).*Before & after care Available Last summer \(2026\) Meals Available Last summer \(2026\)/);
  assert.match(plain(page(34)), /Registration open(s|ed) Jan 21, 2027/); assert.match(plain(page(3)), /Registration opened Nov 30, 2026/); assert.match(plain(page(8)), /Registration opens: Mid-January 2027/);
  assert.ok(page(29).includes('Bring &lt;lunch&gt; &amp; a hat.')); assert.doesNotMatch([...made.files.values()].join(''), /Updated by the camp/);
});
test('title, description, canonical, sharing tags, one h1; structured data only says what the page says, and no event, price or address types', async () => {
  const p = await newPage(site, CFG), seen = new Set();
  for (const [f] of made.files) if (f.endsWith('.html')) {
    const u = `/${f.replace('index.html', '')}`; await p.goUrl(site.origin + u); const g = await p.s41.read();
    assert.equal(g.canonical, SITE + u); assert.equal(g.h1.length, 1, f); assert.ok(g.title.endsWith(' · PopCamps'), g.title); assert.ok(!seen.has(g.title), `twice: ${g.title}`); seen.add(g.title);
    assert.ok(g.description.length <= 155 && g.description.length > 20, g.description); assert.doesNotMatch(`${g.title} ${g.description} ${g.main}`, /Popcamps|popcamps(?!\.one)|undefined|NaN/); assert.match(g.font, /^"Plus Jakarta Sans"/);
    const types = JSON.stringify(g.data).match(/"@type":"\w+"/g).map((x) => x.slice(9, -1)); assert.deepEqual(types.filter((t) => !['WebPage', 'CollectionPage', 'WebSite', 'BreadcrumbList', 'ListItem', 'ItemList'].includes(t)), []);
    assert.doesNotMatch(JSON.stringify(g.data), /price|offer|rating|review|address|geo|availability/i);
    const [first, trail, list] = g.data[0]['@graph']; assert.equal(first.url, g.canonical); assert.equal(first.description, g.description); assert.equal(first.dateModified, TODAY); assert.ok(g.main.includes(first.name), first.name);
    for (const x of [...trail.itemListElement, ...(list ? list.itemListElement : [])]) assert.ok(g.main.includes(x.name), x.name);
    if (list) assert.equal(list.numberOfItems, list.itemListElement.length);
  }
  await p.finish();
});
test('the same name in the same city: the ages are in the title; other titles have none', () => {
  const title = (id) => page(id).match(/<title>([^<]*)</)[1]; assert.match(title(39), /^Skills Institute Soccer Camp – Redmond \(ages .+\) · PopCamps$/); assert.match(title(40), /\(ages .+\) · PopCamps$/); assert.notEqual(title(39), title(40));
  assert.equal(title(3), 'Camp Sealth – Vashon Island, WA · PopCamps');
});
test('only a name and a place: noindex, not in the sitemap; every other camp is in it once', () => {
  assert.match(page(33), /<meta name="robots" content="noindex">/); const x = made.files.get('sitemap.xml'), locs = [...x.matchAll(/<loc>([^<]*)</g)].map((m) => m[1]);
  assert.equal(new Set(locs).size, locs.length); assert.equal(locs[0], `${SITE}/`); assert.equal(locs.length, 1 + 1 + 1 + 19); assert.ok(!locs.includes(`${SITE}/camps/${slug(33)}/`)); assert.equal((x.match(/<lastmod>/g) || []).length, locs.length);
});
test('addresses: accents, signs, spellings, several locations, the same name twice; published ones never change', () => {
  assert.equal(slugOf('Café & Crème – K+ “Kids’ Camp” (A/B)'), 'cafe-and-creme-k-plus-kids-camp-a-b'); for (const c of ['Seattle, WA', 'Seattle WA', 'seattle, Washington', ' Seattle ']) assert.equal(citySlug(c), 'seattle', c); assert.equal(citySlug('Port Townsend, WA'), 'port-townsend');
  assert.equal(slug(27), 'camp-fire-overnight-programs'); assert.equal(slug(29), 'samena-swim-and-recreation-club-mini-camp-bellevue'); assert.equal(slug(3), 'camp-sealth-vashon-island');
  assert.equal(slug(39), 'skills-institute-soccer-camp-redmond-39'); assert.equal(slug(40), 'skills-institute-soccer-camp-redmond-40');
  const L = (id, name) => ({ id, name, city: 'Seattle', oneCity: true }), m = assignSlugs([L(1, 'New name'), L(2, 'Sun Camp'), L(3, 'Moon Camp')], { 1: { slug: 'sun-camp-seattle' } }); assert.deepEqual([...m], [[1, 'sun-camp-seattle'], [2, 'sun-camp-seattle-2'], [3, 'moon-camp-seattle']]);
  const r = copy(rows); r.camps.find((c) => c.id === 3).camp_name = 'Camp Sealth and Friends'; const n = make({ rows: r, pages: made.next, today: '2027-02-01' }); assert.equal(slug(3, n), slug(3)); assert.match(page(3, n), /<h1[^>]*>Camp Sealth and Friends</);
  assert.ok(!Object.keys(made.next.cities).some((s) => /multiple/.test(s))); assert.match(made.files.get('summer-camps/index.html'), /Several locations<\/h2><p><a href="\/camps\/camp-fire-overnight-programs\/">/);
});
test('dates move only with the page’s own facts: nothing changed, nothing rewritten; one camp’s hours: that camp and its lists', () => {
  const again = make({ pages: made.next, today: '2027-02-01' }); assert.deepEqual(again.changed, []); for (const [f, t] of again.files) assert.equal(t, made.files.get(f), f);
  const r = copy(rows); r.camps.find((c) => c.id === 19).hours = '8am–2pm'; const n = make({ rows: r, pages: made.next, today: '2027-02-01' });
  assert.deepEqual([...n.files].filter(([f, t]) => t !== made.files.get(f)).map(([f]) => f).sort(), [`camps/${slug(19)}/index.html`, 'site-pages/pages.json', 'sitemap.xml', 'summer-camps/seattle/index.html']);
  assert.match(page(19, n), /last updated Feb 1, 2027/); assert.ok(n.files.get('sitemap.xml').includes(`/camps/${slug(19)}/</loc>\n    <lastmod>2027-02-01<`));
});
test('it stops: an empty table, over 5% fewer camps, a function gone from index.html, "undefined" on a page, two spellings of a city', () => {
  for (const t of ['camps', 'seasons', 'sessions']) assert.throws(() => make({ rows: { ...rows, [t]: [] } }), /empty\. Nothing written/);
  assert.throws(() => make({ rows: { ...rows, camps: rows.camps.slice(2) }, pages: made.next }), /more than 5% fewer/);
  assert.throws(() => make({ html: HTML.replace('function metaLine(camp)', 'function metaLineNew(camp)') })); assert.throws(() => make({ html: HTML.replaceAll('getCampSeason', 'campSeasonOf') }), /no longer has: getCampSeason/);
  let r = copy(rows); r.camps[0].description = 'undefined'; assert.throws(() => make({ rows: r }), /"undefined", "null" or "NaN" on the page/);
  r = copy(rows); r.camps.find((c) => c.id === 34).city_state = 'Seattle WA'; assert.throws(() => make({ rows: r }), /Two spellings of one city/);
  assert.throws(() => make({ want: { cities: ['redmond'] } }), /a city page needs 5/);
});
test('a camp gone from the database: its page and sitemap line stay until P’s yes, then "isn’t listed anymore" with noindex; back again: the same address', () => {
  const r = { ...copy(rows), camps: rows.camps.filter((c) => c.id !== 19) }, file = `camps/${slug(19)}/index.html`, n = make({ rows: r, pages: made.next, today: '2027-02-01' });
  assert.deepEqual(n.lost, [{ id: 19, slug: slug(19) }]); assert.ok(!n.files.has(file)); assert.ok(n.files.get('sitemap.xml').includes(slug(19))); assert.ok(!n.files.get('summer-camps/seattle/index.html').includes(slug(19)));
  const g = make({ rows: r, pages: n.next, today: '2027-02-02', gone: [19] }), t = g.files.get(file); assert.match(t, /<h1[^>]*>This camp isn’t listed anymore</); assert.match(t, /content="noindex"/); assert.ok(!t.includes('MoPOP')); assert.ok(!g.files.get('sitemap.xml').includes(slug(19))); assert.deepEqual(g.lost, []);
  assert.deepEqual(make({ rows: r, pages: g.next, today: '2027-02-09' }).changed, []); assert.throws(() => make({ pages: made.next, gone: [19] }), /still listed/);
  const b = make({ pages: g.next, today: '2027-02-10' }); assert.equal(slug(19, b), slug(19)); assert.match(b.files.get(file), /MoPOP Camps/); assert.ok(b.files.get('sitemap.xml').includes(slug(19)));
});
test('the pilot: only that city’s listings; others open in the app; a new camp there gets a page; a new city page waits for P', () => {
  const n = make({ want: { cities: ['seattle'] } }); assert.deepEqual(Object.keys(n.next.camps), ['8', '19', '20', '33', '34']); assert.deepEqual(Object.keys(n.next.cities), ['seattle']);
  const r = copy(rows); r.camps.push({ ...r.camps.find((c) => c.id === 19), id: 7001, camp_name: 'Brand New Camp' }); const m = make({ rows: r, pages: n.next, want: { grow: ['seattle'] } }); assert.equal(slug(7001, m), 'brand-new-camp-seattle'); assert.equal(Object.keys(m.next.camps).length, 6);
  assert.match(make({ pages: {}, want: { all: true } }).notes.join(), /New city page possible: Seattle, WA/);
});
test('the command: --check writes nothing; a normal run writes; a second run changes nothing; it never deletes', () => {
  const from = fs.mkdtempSync(path.join(os.tmpdir(), 'popcamps-from-')), to = path.join(from, 'out'); for (const t of ['camps', 'seasons', 'sessions']) fs.writeFileSync(path.join(from, `${t}.json`), JSON.stringify(rows[t])); fs.mkdirSync(to);
  const gen = new URL('../site-pages/generate.mjs', import.meta.url).pathname, run = (...x) => execFileSync('node', [gen, '--from', from, '--out', to, ...x], { encoding: 'utf8' });
  assert.match(run('--cities', 'seattle', '--check'), /nothing written/); assert.deepEqual(fs.readdirSync(to), []);
  run('--cities', 'seattle'); fs.writeFileSync(path.join(to, 'camps/note.txt'), 'keep'); assert.match(run(), /Wrote 0 file\(s\)/); assert.ok(fs.existsSync(path.join(to, 'camps/note.txt')));
  fs.writeFileSync(path.join(from, 'sessions.json'), '[]'); const bad = spawnSync('node', [gen, '--from', from, '--out', to], { encoding: 'utf8' }); assert.equal(bad.status, 1); assert.match(bad.stderr, /STOPPED: A table came back empty/);
  const src = ['generate', 'build', 'engine'].map((f) => fs.readFileSync(new URL(`../site-pages/${f}.mjs`, import.meta.url), 'utf8')).join(''); assert.doesNotMatch(src, /unlink|rmSync|rmdir|child_process|method:\s*'(POST|PATCH|DELETE|PUT)'|sb_secret/);
  fs.rmSync(from, { recursive: true, force: true });
});
test('without JavaScript everything is there: name, dates, sessions, links', async () => {
  const p = await newPage(site, CFG); await p.s41.noScript(); await p.goUrl(at(36)); const g = await p.s41.read();
  const text = g.main; assert.match(text, /Arena Sports \+ STEM Camp – Issaquah/); assert.match(text, /2027 sessions/); assert.equal(g.register.startsWith('https://'), true); await p.finish();
});
for (const w of [320, 390, 1280]) test(`at ${w} px: fits, named, large enough to tap, readable (camp, 24 sessions, provider, city, all cities, removed)`, async () => {
  const p = await newPage(site, CFG); await p.resize(w, 844); const gone = make({ rows: { ...rows, camps: rows.camps.filter((c) => c.id !== 19) }, pages: made.next, gone: [19] }).files.get(`camps/${slug(19)}/index.html`); fs.mkdirSync(path.join(out, 'camps/removed-example'), { recursive: true }); fs.writeFileSync(path.join(out, 'camps/removed-example/index.html'), gone);
  for (const u of [at(29), at(51), at(1837), `${site.origin}/summer-camps/seattle/`, `${site.origin}/summer-camps/`, `${site.origin}/camps/removed-example/`]) { await p.goUrl(u); assert.equal((await p.s41.read()).wide, false, u); assert.deepEqual(await p.s41.access(), { unnamed: [], small: [], faint: [] }, u); }
  await p.finish();
});
test('the phone menu opens, keeps Tab inside, closes with Escape; "Add to my calendar" opens this camp in the app', async () => {
  const p = await newPage(site, CFG); await p.goUrl(at(36)); await p.s41.menuTap(); assert.deepEqual(await p.s41.menu(), { open: true, expanded: 'true', focus: 'Menu' });
  for (const want of ['Find camps', 'My calendar', 'My family', 'For camp owners', 'Menu']) { await p.s41.key('Tab'); assert.equal((await p.s41.menu()).focus, want); }
  await p.s41.key('Escape'); assert.equal((await p.s41.menu()).open, false);
  const a = await p.s41.tapCalendar(); assert.deepEqual(a, { hash: '#camp-36', name: 'Arena Sports + STEM Camp – Issaquah' }); await p.finish();
});

// ---------- the pages committed in this repo ----------
const inRepo = fs.existsSync(path.join(DIR, 'site-pages/pages.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'site-pages/pages.json'), 'utf8')) : null;
test('in the repo: the shared styles follow index.html; every page is on the list, whole, and every link inside opens', () => {
  assert.ok(inRepo, 'site-pages/pages.json'); assert.equal(fs.readFileSync(path.join(DIR, 'static/pages.css'), 'utf8'), pagesCss(HTML), 'index.html’s styles changed: run node site-pages/generate.mjs');
  const files = [...Object.values(inRepo.camps).map((c) => `camps/${c.slug}/index.html`), ...Object.keys(inRepo.cities).map((s) => `summer-camps/${s}/index.html`), 'summer-camps/index.html'], folders = fs.readdirSync(path.join(DIR, 'camps')).filter((f) => f !== '.DS_Store');
  assert.deepEqual(folders.sort(), Object.values(inRepo.camps).map((c) => c.slug).sort()); const locs = [...fs.readFileSync(path.join(DIR, 'sitemap.xml'), 'utf8').matchAll(/<loc>https:\/\/popcamps\.one\/([^<]*)<\/loc>/g)].map((m) => m[1]).filter(Boolean);
  const wanted = files.filter((f) => !/content="noindex"/.test(fs.readFileSync(path.join(DIR, f), 'utf8'))).map((f) => f.replace('index.html', '')); assert.deepEqual(locs.sort(), wanted.sort());
  for (const f of files) { const h = fs.readFileSync(path.join(DIR, f), 'utf8'); assert.doesNotMatch(plain(h), /undefined|NaN|\[object|\$\s?\d/, f); assert.equal((h.match(/<h1/g) || []).length, 1, f); assert.match(h, /G-BRKG5LF4QF/); assert.ok(h.indexOf('<meta charset') < 200);
    for (const [, u] of h.matchAll(/(?:href|src)="(\/[^"]*)"/g)) if (!u.startsWith('/#')) assert.ok(fs.existsSync(path.join(DIR, u.endsWith('/') ? `${u}index.html` : u)), `${f} → ${u}`); }
  assert.match(fs.readFileSync(path.join(DIR, '_config.yml'), 'utf8'), /^ {2}- site-pages\/$/m);
});
