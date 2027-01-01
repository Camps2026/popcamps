// Session 45 (Dec 31, 2026): the Location chips show the cities of the search, and the highlighted ones alone decide the results.
// The city box and "Include nearby cities" fill the chips; a tap changes one city; a city turned off never comes back by itself.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
// Kenmore and its five nearby cities; Tacoma, Kent and Kennewick; Spokane Valley has only a program (1840)
const city = (c) => ({ city_state: `${c}, WA` });
const CFG = { seasons: 'on', campPatch: { 33: city('Kenmore'), 34: city('Bothell'), 19: city('Kirkland'), 20: city('Lake Forest Park'), 40: city('Tacoma'), 41: city('Kent'), 27: city('Kennewick'), 1840: city('Spokane Valley') } };
const t = (name, fn, cfg = {}) => test(name, async () => { const p = await newPage(site, { ...CFG, ...cfg }); await p.open(); await fn(p); await p.finish(); });
const NEAR = ['Bothell', 'Kirkland', 'Lake Forest Park', 'Shoreline', 'Woodinville'], ALL = ['Kenmore', ...NEAR];
const IDS = { Kenmore: ['33'], Bothell: ['34'], Kirkland: ['19'], 'Lake Forest Park': ['20'], Shoreline: ['1838', '1839'], Woodinville: ['122'], Tacoma: ['40'], Kent: ['41'], Kennewick: ['27'], Seattle: ['8'], Bellevue: ['29'], 'Spokane Valley': ['1840'], 'Vashon Island': ['3'] };
const sorted = (l) => l.slice().sort();
// The highlighted chips are these, all in view, and the results are the camps of these cities and no others
async function shows(p, cities, what = '') {
  const l = await p.cityChips.look();
  assert.deepEqual(sorted(l.on), sorted(cities), `highlighted ${what}`); assert.deepEqual(l.pressed, l.on, 'the same for screen readers');
  assert.deepEqual(sorted(await p.resultIds()), sorted(cities.flatMap((c) => IDS[c])), `results ${what}`);
  return l;
}
const params = async (p) => [...new URLSearchParams((await p.address()).split('?')[1] || '')].map((x) => x.join('=')).sort();
const J5 = '2027-07-05', J9 = '2027-07-09', AUG2 = '2027-08-02';

// ---------------- what the search highlights ----------------
for (const w of [320, 390, 1280]) t(`at ${w} px: Kenmore with nearby: the city and its five nearby cities are highlighted, first, and in view`, async (p) => {
  await p.resize(w, 844); await p.searchNear('Kenmore');
  const l = await shows(p, ALL); assert.equal(l.on[0], 'Kenmore'); assert.deepEqual(l.shown.slice(0, 6), l.on, 'first'); assert.deepEqual(l.inView, l.on, 'in view'); assert.ok(l.near && l.fits); assert.ok(l.moreInView, '"+ N more" is in view');
  assert.equal(await p.summaryPill(), 'Kenmore and nearby · Any age|Any dates'); assert.deepEqual(await p.filterTags(), ['Kenmore', 'Nearby cities']);
  assert.deepEqual(await params(p), ['city=Kenmore', 'near=1']);
});
t('at 1280 px: Seattle, with more nearby cities than the box of chips holds: all in view; also after "+ more" is opened', async (p) => {
  await p.resize(1280, 900); await p.searchNear('Seattle');
  let l = await p.cityChips.look(); assert.ok(l.on.length >= 11, String(l.on.length)); assert.deepEqual(l.inView, l.on); assert.ok(l.moreInView);
  await p.cityChips.more(); l = await p.cityChips.look(); assert.deepEqual(l.inView, l.on); assert.ok(l.shown.length > l.on.length);
}, { campPatch: { ...CFG.campPatch, 33: city('Burien'), 34: city('Tukwila'), 19: city('Renton'), 20: city('Mercer Island'), 40: city('SeaTac'), 41: city('Lake Forest Park'), 27: city('Normandy Park'), 39: city('Bainbridge Island') } });
t('Kenmore alone: one chip, in front of the biggest cities', async (p) => { await p.search({ city: 'Kenmore' }); const l = await shows(p, ['Kenmore']); assert.equal(l.shown[0], 'Kenmore'); assert.equal(l.near, false); assert.equal(l.shown.length, 7); });
t('no city: no chip, every camp', async (p) => { await p.search({}); assert.deepEqual((await p.cityChips.look()).on, []); assert.match(await p.summaryPill(), /^All of Washington · /); });

// ---------------- taps ----------------
t('a nearby city turned off: exactly the others; the words say "some nearby"; on again: as before', async (p) => {
  await p.searchNear('Kenmore'); await p.cityChips.tap('Bothell');
  const l = await shows(p, ALL.filter((c) => c !== 'Bothell')); assert.equal(l.near, true); assert.equal(l.box, 'Kenmore');
  assert.match(await p.summaryPill(), /^Kenmore and some nearby · /); assert.deepEqual(await p.filterTags(), ['Kenmore', 'Some nearby cities']);
  assert.deepEqual(await params(p), ['city=Kenmore', 'near=1', 'off=Bothell, WA']);
  await p.cityChips.tap('Bothell'); await shows(p, ALL); assert.deepEqual(await params(p), ['city=Kenmore', 'near=1']); assert.deepEqual(await p.filterTags(), ['Kenmore', 'Nearby cities']);
});
t('a city turned off never comes back by itself: other filters, the same search again, a camp and back, a refresh, signing up', async (p) => {
  const want = ALL.filter((c) => c !== 'Bothell'); await p.searchNear('Kenmore'); await p.cityChips.tap('Bothell');
  await p.filters({ meals: true }); await p.filters({ meals: true }); await shows(p, want, 'after another filter');
  await p.searchAgain(); await shows(p, want, 'the same search again');
  await p.openResult({ id: '122' }); await p.back(); await shows(p, want, 'a camp and back');
  await p.refresh(); await shows(p, want, 'a refresh');
  await p.signUp(); await p.sleep(300); await p.closeForm('add child'); await shows(p, want, 'after signing up');
});
t('the same city with another age keeps it off; another city starts afresh', async (p) => {
  await p.searchNear('Kenmore'); await p.cityChips.tap('Bothell', 'Tacoma'); await p.searchAgain({ age: '9' });
  assert.deepEqual(sorted((await p.cityChips.look()).on), sorted([...ALL.filter((c) => c !== 'Bothell'), 'Tacoma']));
  await p.search({ city: 'Kent' }); await shows(p, ['Kent']);
});
t('another city tapped on: that one only, never zero results and never its neighbors; it is a tag of its own', async (p) => {
  await p.search({ city: 'Kenmore' }); await p.cityChips.tap('Tacoma'); await shows(p, ['Kenmore', 'Tacoma']);
  assert.match(await p.summaryPill(), /^Kenmore, Tacoma · /); assert.deepEqual(await p.filterTags(), ['Kenmore', 'Tacoma']); assert.deepEqual(await params(p), ['city=Kenmore', 'loc=Tacoma, WA']);
  await p.cityChips.near(true); await p.cityChips.tap('Seattle'); await shows(p, [...ALL, 'Tacoma', 'Seattle']); await p.refresh(); await shows(p, [...ALL, 'Tacoma', 'Seattle'], 'after a refresh');
});
t('the searched city turned off: the nearby ones stay, as cities of their own; the box is empty and the checkbox off', async (p) => {
  await p.searchNear('Kenmore'); await p.cityChips.tap('Kenmore'); const l = await shows(p, NEAR); assert.equal(l.box, ''); assert.equal(l.near, false);
  assert.deepEqual(sorted(await p.filterTags()), NEAR); assert.match(await p.summaryPill(), / \+ 2 more · Any age/); await p.refresh(); await shows(p, NEAR, 'after a refresh');
  await p.searchAgain(); await shows(p, NEAR, 'the button again');
});
t('the last chip turned off: all of Washington', async (p) => {
  await p.search({}); const all = await p.resultCount(); await p.search({ city: 'Kenmore' }); await p.cityChips.tap('Kenmore');
  assert.equal(await p.resultCount(), all); assert.match(await p.summaryPill(), /^All of Washington · /); assert.equal(await p.address(), '#search');
});
t('chips never move under a tap', async (p) => {
  await p.searchNear('Kenmore'); const was = (await p.cityChips.look()).shown; await p.cityChips.tap('Kirkland', was[6]); assert.deepEqual((await p.cityChips.look()).shown, was);
});

// ---------------- the checkbox and the tags ----------------
t('the checkbox adds and removes the group; a city tapped stays; ticked again: the whole group', async (p) => {
  await p.search({ city: 'Kenmore' }); await p.cityChips.near(true); await p.cityChips.tap('Kent', 'Bothell');
  await p.cityChips.near(false); await shows(p, ['Kenmore', 'Kent']); await p.cityChips.near(true); const l = await p.cityChips.look();
  assert.ok([...ALL, 'Kent'].every((c) => l.on.includes(c)), l.on.join()); assert.ok(l.on.includes('Bothell'), 'asked for again');
});
t('the last nearby city turned off: the checkbox goes off too', async (p) => { await p.searchNear('Kenmore'); await p.cityChips.tap(...NEAR); assert.equal((await shows(p, ['Kenmore'])).near, false); });
t('✕ on the tags: "Nearby cities" leaves the city; the city takes its nearby cities along, not a city tapped', async (p) => {
  await p.searchNear('Kenmore'); await p.removeTag('Nearby cities'); assert.equal((await shows(p, ['Kenmore'])).near, false);
  await p.searchNear('Kenmore'); await p.cityChips.tap('Tacoma'); await p.removeTag('Kenmore'); const l = await shows(p, ['Tacoma']); assert.equal(l.near, false); assert.equal(l.box, '');
  await p.cityChips.near(true); await p.removeTag('Tacoma'); assert.deepEqual((await p.cityChips.look()).on, []); assert.match(await p.summaryPill(), /^All of Washington/);
});
t('Clear all: the typed city alone, nearby off, its turned-off city back, tapped ones gone', async (p) => {
  await p.searchNear('Kenmore'); await p.cityChips.tap('Bothell', 'Tacoma'); await p.clearFilters(); const l = await shows(p, ['Kenmore']); assert.equal(l.near, false); assert.equal(l.box, 'Kenmore');
  await p.search({}); await p.cityChips.tap('Kent'); await p.clearFilters(); assert.deepEqual((await p.cityChips.look()).on, []);
});
t('nearby cities without camps are never named: Factoria (near Bellevue) has no chip; a city with none near', async (p) => {
  await p.searchNear('Bellevue'); const l = await p.cityChips.look(); assert.ok(!(await p.locationChips()).includes('Factoria, WA')); assert.ok(l.on.includes('Kirkland')); assert.match(await p.summaryPill(), /^Bellevue and nearby · /); assert.ok(!/Factoria/.test(await p.address()));
  await p.searchNear('Kennewick'); assert.equal((await shows(p, ['Kennewick'])).near, true); assert.match(await p.summaryPill(), /^Kennewick · /); assert.deepEqual(await p.filterTags(), ['Kennewick']);
});

// ---------------- what is typed ----------------
t('part of a name: every city it matches, by name; one of them turned off stays off', async (p) => {
  await p.search({ city: 'ken' }); await shows(p, ['Kenmore', 'Kennewick', 'Kent']); assert.match(await p.summaryPill(), /^Kenmore, Kennewick, Kent · /);
  await p.cityChips.tap('Kent'); let l = await shows(p, ['Kenmore', 'Kennewick']); assert.equal(l.box, 'ken'); assert.deepEqual(await params(p), ['city=ken', 'off=Kent, WA']); await p.refresh(); await shows(p, ['Kenmore', 'Kennewick']);
  await p.cityChips.near(true); l = await p.cityChips.look(); assert.ok(NEAR.every((c) => l.on.includes(c)), 'nearby works for part of a name');
});
for (const typed of ['WA', 'wa']) t(`"${typed}" is all of Washington: no chip, the camps of every city`, async (p) => {
  await p.search({ city: typed }); assert.deepEqual((await p.cityChips.look()).on, []); assert.match(await p.summaryPill(), /^All of Washington · /);
  assert.equal(await p.resultCount(), 19); // every camp, the 3 programs instead of their provider (as before Session 45)
  await p.searchNear(typed); assert.deepEqual((await p.cityChips.look()).on, []); assert.equal(await p.resultCount(), 19);
  await p.cityChips.tap('Kent'); assert.equal((await shows(p, ['Kent'])).box, '');
});
t('"Washington", an unknown town, one letter: no chip; a chip tapped then takes the text\'s place', async (p) => {
  for (const typed of ['Washington', 'Nowhere']) {
    await p.search({ city: typed }); assert.deepEqual((await p.cityChips.look()).on, []); assert.match(await p.noResults(), /^No camps match/);
    await p.cityChips.tap('Kent'); const l = await shows(p, ['Kent']); assert.equal(l.box, ''); await p.clearFilters();
  }
  await p.search({ city: 'K' }); assert.deepEqual((await p.cityChips.look()).on, []); assert.match(await p.summaryPill(), /^All of Washington/);
});
t('a city where only a program is (Spokane Valley): offered while typing, and it has a chip', async (p) => {
  assert.deepEqual(await p.cityOptions('spokane'), ['Spokane Valley, WA']); await p.search({ city: 'Spokane Valley' }); await shows(p, ['Spokane Valley']);
});

// ---------------- links ----------------
t('links: city, nearby, a city tapped, dates; the older kind with a city and another city\'s chip shows both', async (p) => {
  await p.openAddress('#search?city=Kenmore&near=1'); await shows(p, ALL);
  await p.openAddress('#search?city=Kenmore&loc=Tacoma%2C%20WA'); await shows(p, ['Kenmore', 'Tacoma']);
  await p.openAddress('#search?loc=Kenmore%2C%20WA&near=1'); await shows(p, ALL); assert.match(await p.summaryPill(), /^Kenmore and nearby/);
  await p.openAddress(`#search?city=Seattle&loc=Kent%2C%20WA&near=1&off=Shoreline%2C%20WA&from=${J5}&to=${J9}`);
  const l = await p.cityChips.look(), a = await params(p); assert.ok(l.on.includes('Seattle') && l.on.includes('Kent') && !l.on.includes('Shoreline')); assert.deepEqual(await p.filterDates(), [J5, J9]);
  assert.deepEqual((await p.resultGroups()).dated, [String(CAMP.steve.id)]); assert.deepEqual(a, [`city=Seattle`, `from=${J5}`, 'loc=Kent, WA', 'near=1', 'off=Shoreline, WA', `to=${J9}`].sort());
  await p.openAddress('#search?city=Nowhere&loc=Kent%2C%20WA'); await shows(p, ['Kent']);
});

// ---------------- the ways in and out (P's list, Dec 31, 2026) ----------------
for (const w of [390, 1280]) t(`at ${w} px: calendar, an empty week, results with the city typed before, chips, the arrow and Forward`, async (p) => {
  await p.resize(w, 844); await p.newFamily(); await p.searchNear('Kenmore'); await p.go('calendar');
  assert.deepEqual(await p.findCampInWeek(AUG2), [AUG2, '2027-08-06']); assert.deepEqual((await p.cityChips.look()).on, ['Kenmore'], 'as "Clear all"');
  await p.cityChips.tap('Kent'); await p.arrow(); assert.equal(await p.address(), '#calendar'); await p.forward();
  assert.deepEqual(sorted((await p.cityChips.look()).on), ['Kenmore', 'Kent']); assert.deepEqual(await p.filterDates(), [AUG2, '2027-08-06']);
});
t('results, a heart, Saved camps, a saved camp, Back and Back: the same cities', async (p) => {
  await p.newFamily(); await p.searchNear('Kenmore'); await p.cityChips.tap('Kirkland'); const want = ALL.filter((c) => c !== 'Kirkland');
  await p.tapHeart(CAMP.noDates); await p.message(/Saved/); await p.savedCamps(); await p.openSavedCard(CAMP.noDates); await p.back(); assert.equal(await p.address(), '#saved');
  assert.match(await p.savedListText(), /Sound FC/); await p.back(); if ((await p.onScreen()) !== 'results') await p.back(); await shows(p, want);
});
t('logging in while on the results: cities turned off and cities tapped stay', async (p) => {
  await p.newFamily(); await p.logOut(); await p.searchNear('Kenmore'); await p.cityChips.tap('Bothell', 'Tacoma'); const want = [...ALL.filter((c) => c !== 'Bothell'), 'Tacoma'];
  await p.logIn(); await p.sleep(400); await shows(p, want); await p.refresh(); await shows(p, want, 'a refresh, signed in');
});
t('a search made before the camps are here: the chips and results are right once they come', async (p) => {
  await p.cfg({ ...CFG, campsDelay: 1500 }); await p.open({ ready: false }); await p.searchNear('Kenmore'); await p.cityChips.loaded(); await shows(p, ALL); assert.deepEqual(await params(p), ['city=Kenmore', 'near=1']);
});
t('a link opened before the camps are here keeps its cities, also the one left out; signed in too', async (p) => {
  const hash = '#search?city=Kenmore&near=1&off=Bothell%2C%20WA', want = ALL.filter((c) => c !== 'Bothell');
  await p.cfg({ ...CFG, campsDelay: 900 }); await p.open({ ready: false, hash }); await p.sleep(200); assert.deepEqual(await params(p), ['city=Kenmore', 'near=1', 'off=Bothell, WA'], 'while loading'); await p.cityChips.loaded(); await shows(p, want);
  await p.search({}); await p.cfg(CFG); await p.newFamily(); await p.cfg({ ...CFG, campsDelay: 900 }); await p.open({ ready: false, hash }); await p.cityChips.loaded(); await p.sleep(400); await shows(p, want, 'signed in');
});

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session45-city-chips.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser|history\./);
});
