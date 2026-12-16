// Session 34 (Phase C of the audit): C1 the calendar never names a session that may not be the one picked; C2 the calendar and
// My family say "Loading" or "Could not load", never "empty", until they are read; C3 a camp removed from PopCamps stays visible.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, arena } = CAMP, A = '2027-07-05', B = '2027-07-09', NET = 'network', GONE = 'This camp isn’t listed anymore';
const ses = (id, label) => ({ id, camp_season_id: 101, start_date: A, end_date: B, label, age_min: null, age_max: null });
const week = (...labels) => ({ seasons: 'on', dropSessions: 101, moreSeasons: { camp_sessions: labels.map((l, i) => ses(901 + i, l)) } });
const EMPTY = /is empty|No children yet|No saved camps yet|No camps added/;

// ---- C1 ----
for (const i of [0, 1]) t(`C1: two sessions with different names on the same dates, number ${i + 1} picked: the dates, and no session name`, week('Dinosaurs', 'Robots'), async (p) => {
  await p.newFamily(arena); await p.openCamp(SAMPLE.stem); await p.tapAddToCalendar(); await p.untilOpen('add camp'); await p.addPickedSession(i); await p.untilCalendarSays(/Issaquah/);
  await p.changeStored('user_schedules', { session_id: null }); await p.open({ ready: false, hash: '#calendar' }); await p.untilCalendarSays(/Issaquah/); // Session 35: an entry stored before the session was
  const card = (await p.entryCards()).find((x) => /Issaquah/.test(x)); assert.match(card, /Jul 5–9/); assert.doesNotMatch(card, /Dinosaurs|Robots/);
});
for (const [what, labels] of [['one session', ['Dinosaurs']], ['two sessions with the same name', ['Dinosaurs', 'Dinosaurs']]]) t(`C1: ${what} on those dates: the name still shows`, week(...labels), async (p) => {
  await p.newFamily(SAMPLE.stem); assert.match((await p.entryCards())[0], /Jul 5–9 · Dinosaurs/);
});

// ---- C2 ----
for (const [what, fail] of [['the camps', { 'camps.select': NET }], ['the children', { 'user_children.select': NET }], ['the calendar rows', { 'user_schedules.select': NET }], ['the saved camps', { 'user_saved_camps.select': NET }]])
  t(`C2: ${what} can't be read: "Could not load" with "Try again" on all three screens, nothing about empty, no "Add child"`, {}, async (p) => {
    await p.newFamily(); await p.cfg({ fail }); await p.open({ ready: false, hash: '#calendar' }); await p.untilCalendarSays(/Could not load your calendar/);
    const s = await p.familyScreens(); assert.match(s.saved.text, /Could not load your saved camps/); assert.match(s.family.text, /Could not load your family/);
    for (const x of Object.values(s)) { assert.match(x.text, /Try again/); assert.doesNotMatch(x.text, EMPTY); assert.equal(x.add, false); }
    await p.cfg({}); await p.open({ ready: false, hash: '#calendar' }); await p.calendarIs({ Maya: [`${steve.name} ${A}|${B}`] }); assert.equal((await p.stored('user_children')).length, 1);
  });
t('C2: slow camps: "Loading your calendar…" without "Add child", then the calendar by itself', {}, async (p) => {
  await p.newFamily(); await p.cfg({ campsDelay: 1500 }); await p.open({ ready: false, hash: '#calendar' }); await p.untilCalendarSays(/Loading your calendar…/);
  const s = await p.familyScreens(); assert.match(s.saved.text, /Loading your saved camps…/); assert.match(s.family.text, /Loading your family…/);
  for (const x of Object.values(s)) { assert.doesNotMatch(x.text, EMPTY); assert.equal(x.add, false); }
  await p.calendarIs({ Maya: [`${steve.name} ${A}|${B}`] });
});
t("C2: the calendar could not be read, then \"Add to my calendar\" on a camp: the message, no form for a first child", {}, async (p) => {
  await p.newFamily(); await p.cfg({ fail: { 'user_schedules.select': NET } }); await p.open({ ready: false, hash: '' }); await p.campsReady(); await p.message(/couldn't load your calendar/i);
  await p.openCamp(arena); assert.match(await p.tapAddTooEarly(), /couldn't load your calendar/i); assert.deepEqual(await p.openForms(), []);
});
test('C2: signed out, also when the camps fail: the empty screens and "Add child" as before', async () => {
  const p = await newPage(site, { fail: { 'camps.select': NET } }); await p.open({ ready: false, hash: '' }); const s = await p.familyScreens();
  assert.match(s.calendar.text, /Your summer calendar is empty/); assert.match(s.saved.text, /No saved camps yet/); assert.match(s.family.text, /No children yet/); assert.ok(s.calendar.add && s.family.add); await p.finish();
});
t('C2: after logging out the screens are empty again, with "Add child"; logging in brings the family back', {}, async (p) => {
  await p.newFamily(); await p.logOut(); const s = await p.familyScreens(); assert.match(s.calendar.text, /Your summer calendar is empty/); assert.match(s.family.text, /No children yet/); assert.ok(s.calendar.add && s.family.add);
  await p.logIn(); await p.calendarIs({ Maya: [`${steve.name} ${A}|${B}`] });
});

// ---- C3 ----
const removed = async (p) => { await p.newFamily(); await p.saveNote('Maya', steve, A, 'Confirmation 4411'); await p.changeStored('user_schedules', { camp_supabase_id: 999999, camp_name: null }); /* Session 35: stored before names were */ await p.open({ ready: false, hash: '#calendar' }); await p.untilCalendarSays(/listed anymore/); };
t('C3: a removed camp stays on the calendar with its dates and note; the note can be changed, and it can be removed', {}, async (p) => {
  await removed(p); const [card] = await p.entryCards(); for (const x of [GONE, 'Jul 5–9', 'Confirmation 4411']) assert.ok(card.includes(x), card); assert.match(await p.calendarText(), /1 of 13 weeks planned/);
  assert.deepEqual(await p.goneEntry(), { title: GONE, line: 'It may have closed or been removed from PopCamps. Maya’s dates and any note you wrote are still here.', viewCamp: false, calendarFile: false, remove: true });
  assert.equal(await p.noteAndSave('Call them'), 'Note saved'); assert.equal((await p.stored('user_schedules'))[0].notes, 'Call them');
  await p.goneEntry(); assert.equal(await p.removeOpenEntry(), 'Removed from calendar'); assert.equal((await p.stored('user_schedules')).length, 0);
});
t('C3: a removed camp that overlaps another is named in plain words', {}, async (p) => {
  await removed(p); await p.openCamp(arena); await p.addToCalendar('Maya', A, B); assert.match(await p.overlapText(), /a camp that isn’t listed anymore/);
});
t('C3: a saved camp that was removed: one line, and "Remove" forgets it', {}, async (p) => {
  await p.newFamily(); await p.storeSaved(999999); await p.open({ ready: false, hash: '#saved' }); await p.untilCalendarSays(/listed anymore/);
  assert.match(await p.savedGone(), /^1 saved camp isn’t listed anymore\. Remove$/); assert.equal(await p.removeSavedGone(), 'Removed from saved'); assert.equal((await p.stored('user_saved_camps')).length, 0); assert.equal(await p.savedGone(), null);
});

// ---- Logging in from what the parent was doing (P, Dec 15): it goes on once the family is here ----
t('log in from "+ Add a child" while the camps are still loading: the child form opens once the family is here, once', {}, async (p) => {
  await p.newFamily(); await p.logOut(); await p.cfg({ campsDelay: 1500 }); await p.open({ ready: false });
  await p.tapAddChildOnFamily(); await p.logIn(); await p.untilOpen('add child'); assert.deepEqual(await p.openForms(), ['add child']);
  await p.addChild('Leo', '5'); assert.deepEqual((await p.stored('user_children')).map((c) => c.name), ['Maya', 'Leo']);
});
t('log in from "Add to my calendar" while the family is slow to load: the add window opens with the family', { }, async (p) => {
  await p.newFamily(); await p.logOut(); await p.cfg({ latency: 400 }); await p.openCamp(arena); await p.tapAddToCalendar(); await p.logIn();
  await p.untilOpen('add camp'); assert.deepEqual(await p.openForms(), ['add camp']); assert.match(await p.addToCalendar('Maya', A, B), /Added to Maya's calendar/);
});
t('log in from "+ Add a child", and the family can\'t be read: the message, no child form', {}, async (p) => {
  await p.newFamily(); await p.logOut(); await p.cfg({ campsDelay: 600, fail: { 'user_children.select': NET } }); await p.open({ ready: false });
  await p.tapAddChildOnFamily(); await p.logIn(); await p.message(/couldn't load your calendar/i); await p.sleep(900); assert.deepEqual(await p.openForms(), []);
});
