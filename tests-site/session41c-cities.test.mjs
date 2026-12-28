// Session 41c: more cities, in steps. The addresses already published stay; adding cities step by step gives the same pages as all
// at once; a city whose name is part of another's (Spokane, Spokane Valley) lists only its own camps.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startSite } from './harness.mjs';
import { newPage } from './page.mjs';
import { build } from '../site-pages/build.mjs';

const INDEX = process.env.SITE_INDEX || new URL('../index.html', import.meta.url).pathname, DIR = path.dirname(INDEX), HTML = fs.readFileSync(INDEX, 'utf8');
const HOME = '  <url>\n    <loc>https://popcamps.one/</loc>\n    <lastmod>2026-12-18</lastmod>\n  </url>', TODAY = '2027-01-05';
let site, rows;
before(async () => {
  site = await startSite(); const p = await newPage(site, { seasons: 'on' }); await p.open(); rows = await p.s41.rows(); await p.finish();
  // Spokane gets 5 camps (two of the same name), Spokane Valley 5, Yakima 1
  const like = rows.camps.find((c) => c.id === 19), add = (id, name, city) => rows.camps.push({ ...like, id, camp_name: name, city_state: `${city}, WA` });
  ['River Camp', 'River Camp', 'Hill Camp', 'Lake Camp', 'Sun Camp'].forEach((n, i) => add(7001 + i, n, 'Spokane')); ['River Camp', 'Oak Camp', 'Elm Camp', 'Fir Camp', 'Ash Camp'].forEach((n, i) => add(7011 + i, n, 'Spokane Valley')); add(7021, 'River Camp', 'Yakima');
});
after(() => site.close());
const make = (o) => build({ html: HTML, rows, today: TODAY, home: HOME, ...o });
const all = () => make({ want: { all: true, newCities: true } });

test('the 92 addresses published before Session 41c are still there: same camp, same address, page and sitemap', () => {
  const was = JSON.parse(fs.readFileSync(new URL('./published-addresses.json', import.meta.url), 'utf8')), now = JSON.parse(fs.readFileSync(path.join(DIR, 'site-pages/pages.json'), 'utf8')), map = fs.readFileSync(path.join(DIR, 'sitemap.xml'), 'utf8');
  assert.equal(was.pages.length + Object.keys(was.camps).length, 92);
  for (const p of was.pages) { assert.ok(fs.existsSync(path.join(DIR, p, 'index.html')), p); assert.ok(map.includes(`<loc>https://popcamps.one/${p}</loc>`), p); }
  for (const [id, slug] of Object.entries(was.camps)) {
    const e = now.camps[id]; assert.ok(e, `camp ${id}`); assert.equal(e.slug, slug, `camp ${id}`); assert.ok(fs.existsSync(path.join(DIR, 'camps', slug, 'index.html')), slug);
    if (!e.gone && !e.noindex) assert.ok(map.includes(`<loc>https://popcamps.one/camps/${slug}/</loc>`), slug); // a camp P took down keeps its page, not its sitemap line
  }
});
test('cities added in steps: published camp pages untouched each time; in the end the same files as all at once', () => {
  const steps = [{ cities: ['seattle'] }, { cities: ['spokane'] }, { cities: ['spokane-valley'] }, { all: true, newCities: true }]; let pages = {}, last = new Map();
  for (const want of steps) {
    const r = make({ pages, want: { ...want, grow: Object.keys(pages.cities || {}) } });
    for (const [f, text] of last) if (f.startsWith('camps/')) assert.equal(r.files.get(f), text, f);
    assert.deepEqual(r.lost, []); pages = r.next; last = r.files;
  }
  const once = all(); assert.deepEqual([...last.keys()].sort(), [...once.files.keys()].sort()); assert.deepEqual(pages, once.next);
  for (const [f, text] of once.files) if (f !== 'site-pages/pages.json') assert.equal(last.get(f), text, f);
  assert.deepEqual([7001, 7002, 7011, 7021].map((id) => pages.camps[id].slug), ['river-camp-spokane-7001', 'river-camp-spokane-7002', 'river-camp-spokane-valley', 'river-camp-yakima']);
});
test('between two steps the weekly refresh (no city named) keeps to the published cities, and a new camp there gets a page', () => {
  const one = make({ want: { cities: ['seattle', 'spokane'] } }), grow = Object.keys(one.next.cities), same = make({ pages: one.next, today: '2027-01-12', want: { grow } });
  for (const [f, text] of same.files) assert.equal(text, one.files.get(f), f); assert.deepEqual([same.fresh, same.changed], [[], []]);
  const like = rows.camps.find((c) => c.id === 7003), more = { ...rows, camps: [...rows.camps, { ...like, id: 7031, camp_name: 'New Camp' }, { ...like, id: 7032, camp_name: 'New Camp', city_state: 'Yakima, WA' }] };
  const r = make({ rows: more, pages: one.next, today: '2027-01-12', want: { grow } }); assert.deepEqual(r.fresh, ['New Camp (/camps/new-camp-spokane/)']); assert.deepEqual(Object.keys(r.next.cities).sort(), ['seattle', 'spokane']);
});
test('Spokane lists only the camps in Spokane, Spokane Valley only its own', () => {
  const m = all(), ids = (s) => [...m.files.get(`summer-camps/${s}/index.html`).matchAll(/data-test="camp-card" data-test-id="(\d+)"/g)].map((x) => Number(x[1])).sort();
  assert.deepEqual(ids('spokane'), [7001, 7002, 7003, 7004, 7005]); assert.deepEqual(ids('spokane-valley'), [7011, 7012, 7013, 7014, 7015]);
});
