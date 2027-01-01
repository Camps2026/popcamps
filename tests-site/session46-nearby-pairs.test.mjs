// Session 46 (Dec 31, 2026): neighbors that were missing from "Include nearby cities", each pair both ways:
// Kennewick, Pasco and Richland; Mead and Spokane; Naches and Yakima. No other city's neighbors change.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
// One camp of the sample in each of these cities; Seattle, Shoreline and Vashon Island keep their own
const IDS = { Kennewick: ['27'], Pasco: ['40'], Richland: ['41'], Mead: ['33'], Spokane: ['34'], 'Spokane Valley': ['39'], 'Liberty Lake': ['36'], Naches: ['19'], Yakima: ['20'] };
const campPatch = Object.fromEntries(Object.entries(IDS).map(([c, [id]]) => [id, { city_state: `${c}, WA` }]));
const ALL_IDS = { ...IDS, Seattle: ['8'], Shoreline: ['1838', '1839', '1840'], 'Vashon Island': ['3'] };
const t = (name, fn) => test(name, async () => { const p = await newPage(site, { seasons: 'on', campPatch }); await p.open(); await fn(p); await p.finish(); });
const sorted = (l) => l.slice().sort();
// The highlighted chips are these cities, and the results are their camps and no others
async function shows(p, cities, what) {
  assert.deepEqual(sorted((await p.cityChips.look()).on), sorted(cities), `highlighted: ${what}`);
  assert.deepEqual(sorted(await p.resultIds()), sorted(cities.flatMap((c) => ALL_IDS[c])), `results: ${what}`);
}

const TRI = ['Kennewick', 'Pasco', 'Richland'];
const NEAR = { Kennewick: TRI, Pasco: TRI, Richland: TRI, Mead: ['Mead', 'Spokane'], Naches: ['Naches', 'Yakima'], Yakima: ['Naches', 'Yakima'], Spokane: ['Spokane', 'Spokane Valley', 'Liberty Lake', 'Mead'] };
for (const [city, cities] of Object.entries(NEAR)) t(`${city}: nearby off as before, nearby on adds its neighbors`, async (p) => {
  // The box matches part of a name, so "Spokane" alone also finds Spokane Valley (Session 45)
  await p.searchNear(city, false); await shows(p, city === 'Spokane' ? ['Spokane', 'Spokane Valley'] : [city], `${city}, nearby off`);
  await p.searchNear(city); await shows(p, cities, `${city}, nearby on`);
  assert.match(await p.summaryPill(), new RegExp(`^${city}.* and nearby · `));
  assert.ok((await p.filterTags()).includes('Nearby cities'));
});
t('other cities stay as they were: Spokane Valley does not add Mead; Seattle has the same neighbors', async (p) => {
  await p.searchNear('Spokane Valley'); await shows(p, ['Spokane Valley', 'Spokane', 'Liberty Lake'], 'Spokane Valley');
  await p.searchNear('Seattle'); await shows(p, ['Seattle', 'Shoreline', 'Vashon Island'], 'Seattle');
});
