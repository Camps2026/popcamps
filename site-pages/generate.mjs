#!/usr/bin/env node
// generate.mjs — writes the ready-made pages for search engines and AI tools (camps/, summer-camps/, static/, sitemap.xml).
//   node site-pages/generate.mjs --check             reads and compares, writes nothing
//   node site-pages/generate.mjs                     writes what changed (the pages that exist already, and new camps of the same cities)
//   node site-pages/generate.mjs --cities kirkland   adds a city's page and its camps (the pilot)
//   node site-pages/generate.mjs --all --new-cities  every camp, and every city with 5 or more listings
//   node site-pages/generate.mjs --gone 123,456      P's yes: these removed camps' pages say "This camp isn't listed anymore"
//   --from <folder>  camps.json, seasons.json, sessions.json instead of the live database;  --out <folder>  write somewhere else
// Only reads the database, with the site's public key. Never deletes a file, never commits, never pushes. A problem: nothing is written.
process.env.TZ = 'America/Los_Angeles'; // the camps' own time
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { build, MARK } from './build.mjs';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { values: a } = parseArgs({ options: { check: { type: 'boolean' }, all: { type: 'boolean' }, 'new-cities': { type: 'boolean' }, cities: { type: 'string' }, gone: { type: 'string' }, from: { type: 'string' }, out: { type: 'string', default: REPO } } });
const stop = (m) => { console.error(`STOPPED: ${m}`); process.exit(1); };
const html = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8'), year = Number((html.match(/var SEASON_YEAR = (\d{4});/) || [])[1]);

// A whole table, in order; the database's own count must match what arrived
async function table(name, query) {
  const url = html.match(/var SUPABASE_URL = '([^']+)'/)[1], key = html.match(/var SUPABASE_KEY = '([^']+)'/)[1]; let rows = [], total = null;
  if (!/^sb_publishable_/.test(key)) throw new Error('index.html does not have the public (publishable) key.');
  for (let from = 0; total === null || from < total; from += 1000) {
    const r = await fetch(`${url}/rest/v1/${name}?${query}&order=id&offset=${from}&limit=1000`, { headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: 'count=exact' } });
    if (!r.ok) throw new Error(`${name}: the database answered ${r.status}`);
    total = Number((r.headers.get('content-range') || '').split('/')[1]); if (!Number.isInteger(total)) throw new Error(`${name}: no row count from the database`);
    const part = await r.json(); rows = rows.concat(part); if (!part.length && from < total) break;
  }
  if (rows.length !== total) throw new Error(`${name}: ${rows.length} of ${total} rows arrived`);
  return rows;
}
try {
  if (!year) throw new Error('index.html: SEASON_YEAR was not found.');
  const file = (n) => JSON.parse(fs.readFileSync(path.join(a.from, `${n}.json`), 'utf8'));
  const rows = a.from ? { camps: file('camps'), seasons: file('seasons'), sessions: file('sessions') }
    : { camps: await table('camps', 'select=*'), seasons: await table('camp_seasons', `select=*&season_year=eq.${year}`), sessions: await table('camp_sessions', 'select=*') };
  const listFile = path.join(a.out, 'site-pages/pages.json'), pages = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, 'utf8')) : {};
  if (!a.all && !a.cities && !Object.keys(pages.cities || {}).length) throw new Error('No pages yet: name a city (--cities kirkland) or use --all --new-cities.');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
  const map = fs.readFileSync(path.join(fs.existsSync(path.join(a.out, 'sitemap.xml')) ? a.out : REPO, 'sitemap.xml'), 'utf8'), home = (map.match(/  <url>\s*<loc>https:\/\/popcamps\.one\/<\/loc>[\s\S]*?<\/url>/) || [])[0];
  if (!home) throw new Error('sitemap.xml: the home page was not found.');
  const wanted = a.cities ? a.cities.split(',').map((s) => s.trim()) : [];
  const r = build({ html, rows, pages, home, today, want: { all: a.all, newCities: a['new-cities'], cities: wanted, grow: Object.keys(pages.cities || {}) }, gone: a.gone ? a.gone.split(',').map(Number) : [] });
  const diff = []; for (const [f, text] of r.files) { const p = path.join(a.out, f), now = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
    if (now === text) continue; if (now !== null && f.endsWith('.html') && !now.includes(MARK)) throw new Error(`${f} exists and was not made by this script.`); diff.push([p, text, f, now === null]); }

  console.log(`Read: ${rows.camps.length} listings, ${rows.seasons.length} season rows, ${rows.sessions.length} sessions${a.from ? ` (from ${a.from}, not live)` : ' (live)'}.`);
  if (r.lost.length) console.log(`FOR P: ${r.lost.length} page(s) have no camp anymore (left as they are):\n${r.lost.map((x) => `  camp ${x.id}  /camps/${x.slug}/`).join('\n')}\n  After P's yes, by camp: --gone ${r.lost.map((x) => x.id).join(',')}`);
  for (const n of r.notes) console.log(`FOR P: ${n}`);
  const some = (l) => l.slice(0, 30).map((x) => `  ${x}`).join('\n') + (l.length > 30 ? `\n  … and ${l.length - 30} more` : '');
  console.log(`New pages: ${r.fresh.length}${r.fresh.length ? '\n' + some(r.fresh) : ''}\nPages whose facts changed: ${r.changed.length}${r.changed.length ? '\n' + some(r.changed) : ''}`);
  if (r.noindex.length) console.log(`Only a name and a place, so noindex and not in the sitemap: ${r.noindex.join('; ')}`);
  if (!a.check) for (const [p, text] of diff) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); }
  console.log(`${a.check ? 'Would write' : 'Wrote'} ${diff.length} file(s) (${diff.filter((d) => d[3]).length} new), ${(r.files.size)} in all. Nothing deleted${a.check ? ', nothing written' : ''}.`);
} catch (e) { if (process.env.DEBUG) console.error(e.stack); stop(e.message); }
