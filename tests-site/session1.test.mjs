// Session 1 (Dec 1, 2026), Part A: results 30 at a time, the date search's second group, the contact page, one list of
// camps in My Calendar, Clear My Data, no emoji. In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, arena, noDates, umbrella } = CAMP, { stem, orkila, sealth, review, notRunning } = SAMPLE;
const ON = { seasons: 'on' }, J5 = '2027-07-05', J9 = '2027-07-09', J12 = '2027-07-12', J16 = '2027-07-16';
const id = (c) => String(c.id);

// ---------------- A1 ----------------
t('A1 results: 30 at a time; "Show more camps" adds the rest where the page is; the count is the total; any filter change starts at 30 again', { ...ON, copies: 3 }, async (p) => {
  await p.search({}); assert.equal(await p.resultCount(), 68); assert.equal((await p.resultIds()).length, 30); assert.equal(await p.moreButton(), 'Show more camps');
  const [before, after] = await p.showMore(); assert.equal(after, before, 'the page did not jump'); assert.equal((await p.resultIds()).length, 60);
  await p.showMore(); assert.equal((await p.resultIds()).length, 68); assert.equal(await p.moreButton(), null, 'no button once all are shown');
  await p.clearFilters(); assert.equal((await p.resultIds()).length, 30);
  await p.showMore(); await p.filters({ type: 'Sports' }); const n = await p.resultCount(); assert.equal((await p.resultIds()).length, Math.min(30, n));
});
t('A1 results: fewer than 31 camps, no button', ON, async (p) => { await p.search({}); assert.equal((await p.resultIds()).length, 17); assert.equal(await p.moreButton(), null); });

// ---------------- A2 ----------------
t('A2 date search: the camps on those dates first; below, the camps without 2027 dates that match every other filter; never "not running", never other dates', ON, async (p) => {
  await p.search({ start: J5, end: J9 }); const g = await p.resultGroups();
  assert.deepEqual(g.dated.sort(), [steve, orkila, stem, umbrella].map(id).sort());
  for (const c of [arena, review, noDates]) assert.ok(g.undated.includes(id(c)), `${c.name} has no 2027 dates yet`);
  for (const c of [notRunning, sealth]) assert.ok(!g.undated.includes(id(c)) && !g.dated.includes(id(c)), `${c.name} is left out`);
  assert.equal(g.heading, `2027 dates not yet on PopCamps (${g.undated.length})`); // Session 38 (E-3) assert.equal(g.none, null);
  assert.equal(await p.resultCount(), g.dated.length + g.undated.length);
  await p.filters({ type: 'STEM' }); const s = await p.resultGroups(); assert.deepEqual(s.dated, [id(stem)]); assert.ok(s.undated.length > 0);
  for (const x of s.undated) assert.match(p.sample(x).camp_type, /STEM/, 'the other filters apply to the second group too');
});
t('A2 date search: nothing on those dates yet — says so, and still lists the camps without 2027 dates', ON, async (p) => {
  await p.search({ start: '2027-11-01', end: '2027-11-05' }); const g = await p.resultGroups();
  assert.deepEqual(g.dated, []); assert.ok(g.undated.length > 5); assert.match(g.none, /No camps with posted 2027 dates/); assert.equal(await p.noResults(), null);
});
t('A2 paging counts both groups together', { ...ON, copies: 3 }, async (p) => {
  await p.search({ start: J5, end: J9 }); const n = await p.resultCount(); assert.ok(n > 30, String(n)); assert.equal((await p.resultIds()).length, 30);
  await p.showMore(); const g = await p.resultGroups(); assert.equal(g.dated.length + g.undated.length, Math.min(60, n)); assert.match(g.heading, /^2027 dates not yet on PopCamps \(\d+\)$/); // Session 38 (E-3)
});

// ---------------- A3 ----------------
t('A3 a camp that asks families to contact it: no message form and no promise; its website, and "Add to My Calendar" as everywhere', { campPatch: { 34: { registration_type: 'Contact / Inquiry' } } }, async (p) => {
  await p.newFamily(); await p.openCamp(arena); const c = await p.contactPage();
  assert.match(c.text, /This camp asks families to contact them before registering\./);
  assert.doesNotMatch(c.text, /business days|on your behalf|respond|inquiry|message to camp/i);
  assert.deepEqual(c.link.slice(2), ['_blank', 'noopener', '700', 'underline'], 'bold, underlined, a new tab');
  assert.equal(c.link[1], p.sample(arena.id).website_url.replace(/^http:/, 'https:')); assert.equal(c.link[0], c.link[1].replace(/^https:\/\//, ''));
  await p.contactAddToCalendar(); await p.untilOpen('add camp'); assert.match(await p.addToCalendar('Maya', J12, J16), /Added to Maya's calendar/);
  await p.calendarIs({ Maya: [`${steve.name} ${J5}|${J9}`, `${arena.name} ${J12}|${J16}`] });
});

// ---------------- A4 ----------------
t('A4 My Calendar lists each camp once: no "My camps" list repeating the calendar; Saved camps are the hearted ones only', {}, async (p) => {
  await p.newFamily(); await p.go('calendar'); assert.doesNotMatch(await p.calendarText(), /My camps|Mark registered/);
  assert.deepEqual(await p.savedCamps(), [], 'a camp on the calendar is not a saved camp'); await p.openCamp(arena); await p.tapHeart(); await p.message(/Saved/); assert.deepEqual(await p.savedCamps(), [arena.name]);
});

// ---------------- A7 ----------------
test('A7 the site text: no emoji, "Registration opens Feb 1, 2099" only in the test fixtures, the footer says 2027', () => {
  const site = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(site, /\p{Emoji_Presentation}|\u{1F44B}/u); assert.doesNotMatch(site, /Feb 1, 2099|2099-02-01/);
  const foot = site.slice(site.indexOf('<footer'), site.indexOf('</footer>')); assert.match(foot, /2027/); assert.doesNotMatch(foot, /2026/);
});

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session1.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
