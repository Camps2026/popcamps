// Session 19 (Dec 9, 2026): the "2027 dates posted" switch in the Filters panel ("Only show camps that have announced
// 2027 dates"). Off by default: search exactly as before. On: only camps whose 2027 season has dates (partial or confirmed,
// with sessions; an umbrella through its programs); with a date range, only those with a 2027 session in it; never the
// "2027 dates not yet on PopCamps" section (its wording since Session 38). The count line says "N camps · with 2027 dates posted". Age, city and the other
// filters keep their usual rules (an umbrella's ages stay its listing's until every program has 2027 ages).
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, arena, noDates, umbrella, program } = CAMP, { stem, orkila, sealth, review, notRunning } = SAMPLE;
const ON = { seasons: 'on' }, J5 = '2027-07-05', J9 = '2027-07-09';
const ids = (...c) => c.map((x) => String(x.id)).sort();
const sorted = async (p) => (await p.resultIds()).sort();
const SWITCH_LINE = / · with 2027 dates posted$/;

t('off by default: every search shows the same camps and groups as before, and no switch chip', ON, async (p) => {
  await p.search({});
  assert.equal(await p.resultCount(), 17); assert.doesNotMatch(await p.countLine(), SWITCH_LINE);
  assert.equal((await p.datesPostedLook()).on, false);
  assert.deepEqual(await p.filterTags(), []);
  await p.search({ start: J5, end: J9 }); const g = await p.resultGroups();
  assert.deepEqual(g.dated.sort(), ids(steve, orkila, stem, umbrella));
  for (const c of [arena, review, noDates]) assert.ok(g.undated.includes(String(c.id)), `${c.name} still listed below`);
  assert.match(g.heading, /^2027 dates not yet on PopCamps/); // Session 38 (E-3)
});

t('on, no dates: only the camps with posted 2027 dates (the umbrella through its program); the count says why the list is shorter', ON, async (p) => {
  await p.search({});
  const show = await p.datesPosted(true);
  assert.deepEqual(await sorted(p), ids(orkila, sealth, steve, stem, umbrella));
  for (const c of [arena, review, notRunning, noDates]) assert.ok(!(await p.resultIds()).includes(String(c.id)), `${c.name} is hidden`);
  assert.equal(await p.countLine(), '5 camps · with 2027 dates posted');
  assert.equal(show, 'Show 5 camps');
  const g = await p.resultGroups(); assert.equal(g.heading, null); assert.deepEqual(g.undated, []);
  assert.deepEqual(await p.filterTags(), ['2027 dates posted']); assert.equal(await p.filterCount(), '1');
});

t('on, with dates: only camps with a 2027 session on those days; the undated section and its heading are gone', ON, async (p) => {
  await p.search({ start: J5, end: J9 }); await p.datesPosted(true);
  const g = await p.resultGroups();
  assert.deepEqual(g.dated.sort(), ids(steve, orkila, stem, umbrella)); assert.deepEqual(g.undated, []);
  assert.equal(g.heading, null); assert.equal(g.none, null);
  assert.equal(await p.countLine(), '4 camps · with 2027 dates posted');
  // Camp Sealth's only 2027 weeks are Aug 30 – Sep 10
  await p.search({ start: '2027-09-06', end: '2027-09-10' }); await p.datesPosted(true);
  assert.deepEqual(await sorted(p), ids(sealth));
});

t('on, with city, age and dates together: exactly the camps that pass all of them', ON, async (p) => {
  await p.search({ city: 'Seattle', age: '10', start: J5, end: J9 });
  const before = await p.resultGroups(); assert.deepEqual(before.dated, ids(steve)); assert.ok(before.undated.length > 0, 'off: the undated Seattle camps are below');
  await p.datesPosted(true);
  assert.deepEqual(await sorted(p), ids(steve)); assert.equal(await p.countLine(), '1 camp · with 2027 dates posted');
  await p.search({ city: 'Seattle', age: '3' }); await p.datesPosted(true);   // Steve & Kate's is 4–12
  assert.deepEqual(await p.resultIds(), []);
});

// Session 38 (A-5): when one of its programs is listed, the provider's own card is left out
t('umbrella and programs follow the usual rules: in Shoreline its dated program (not the umbrella too); the umbrella keeps its listing ages', ON, async (p) => {
  await p.search({ city: 'Shoreline', age: '5' }); await p.datesPosted(true);
  assert.deepEqual(await sorted(p), ids(program), 'the programs without 2027 dates are hidden, and so is the umbrella'); 
  await p.search({ city: 'Shoreline', age: '9' }); await p.datesPosted(true);   // Storytellers is 4–6; Dandylyon Drama is listed 4–15
  assert.deepEqual(await sorted(p), ids(umbrella));
  await p.datesPosted(false);
  assert.deepEqual(await sorted(p), ['1839'], 'off again: Playmakers (7–10) is back, in place of the umbrella (Session 38, A-5)');
});

t('turning it off: the chip, "Clear all", and the "Show all camps" button on an empty list', ON, async (p) => {
  await p.search({}); await p.datesPosted(true);
  await p.removeTag('2027 dates posted');
  assert.equal(await p.resultCount(), 17); assert.equal((await p.datesPostedLook()).on, false); assert.deepEqual(await p.filterTags(), []);
  await p.datesPosted(true); await p.clearFilters();
  assert.equal(await p.resultCount(), 17); assert.equal((await p.datesPostedLook()).on, false);
  await p.search({ city: 'Bellevue' }); await p.datesPosted(true);
  assert.equal(await p.noResults(), 'No camps with 2027 dates posted match your search yet.Show all camps');
  await p.datesPostedOff();
  assert.ok((await p.resultIds()).length > 0); assert.equal((await p.datesPostedLook()).on, false);
});

for (const w of [390, 1280]) {
  t(`at ${w} px: one switch row with the label and helper line, 44 px or taller, inside the panel; a real switch for screen readers`, ON, async (p) => {
    await p.resize(w, 844); await p.search({});
    const off = await p.datesPostedLook();
    assert.deepEqual({ role: off.role, type: off.type, on: off.on, name: off.name, help: off.help },
      { role: 'switch', type: 'checkbox', on: false, name: '2027 dates posted', help: 'Only show camps that have announced 2027 dates' });
    assert.ok(off.rowHeight >= 44, `row ${off.rowHeight} px`); assert.ok(off.inside, 'inside the panel'); assert.ok(off.pageWidth <= w, 'no sideways scroll');
    assert.deepEqual(off.switchSize, [46, 28]); assert.ok(off.labelBold && off.helpLighter, 'a bold label like the other filter headings, a lighter helper line');
    await p.datesPosted(true);
    const on = await p.datesPostedLook();
    assert.equal(on.on, true); assert.notEqual(on.track, off.track, 'the switch changes colour when on');
    assert.match(await p.countLine(), SWITCH_LINE);
  });
}

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session19-dates-filter.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
