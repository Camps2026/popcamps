// Session 9 (Dec 4, 2026): three small changes to the owner forms. City suggestions in the Change form (the site's own city
// list, Washington names only, filled as "City, WA"; any town can still be typed); "I confirm I work at this camp." is a
// checkbox that must be ticked in both forms (the request carries work_confirmed=yes); Description sits right under City.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const CFG = { seasons: 'on' };
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { umbrella } = CAMP, { stem } = SAMPLE;
const SENDER = { name: 'Dana Director', email: 'dana@arenasports.net' };
const TICK = 'Please tick the box to confirm you work at this camp.';

// ---------------- 1. City suggestions ----------------
t('City: typing shows the site\'s own Washington cities; a tap fills "City, WA" and that is what is sent', CFG, async (p) => {
  await p.campOwner.choose('Issaquah', stem);
  assert.deepEqual(await p.campOwner.typeCity('Bell'), ['Bellevue, WA']);
  assert.equal(await p.campOwner.tapCity('Bellevue, WA'), 'Bellevue, WA');
  const b = (await p.campOwner.sendChange(SENDER)).sent[0].body;
  assert.deepEqual([b.original_city_state, b.new_city_state, b.changed_fields], ['Issaquah, WA', 'Bellevue, WA', 'city_state']);
});
t('City: never an invented city ("Cann" offers nothing); every suggestion ends ", WA", at most 8; "Statewide, WA" is offered as in the parent search', CFG, async (p) => {
  await p.campOwner.choose('Issaquah', stem);
  assert.deepEqual(await p.campOwner.typeCity('Cann'), []);
  assert.deepEqual(await p.campOwner.typeCity('zzq'), []);
  const all = await p.campOwner.typeCity('a'); assert.ok(all.length > 0 && all.length <= 8, String(all)); assert.ok(all.every((c) => /^[^,]+, WA$/.test(c)), String(all));
  assert.deepEqual(await p.campOwner.typeCity('state'), ['Statewide, WA']);
  assert.deepEqual(await p.campOwner.typeCity(''), [], 'an empty box: no list');
});
t('City: a town not in the list can still be typed and is sent as "Town, WA"', CFG, async (p) => {
  await p.campOwner.choose('Issaquah', stem);
  assert.deepEqual(await p.campOwner.typeCity('Carnation'), []);
  const b = (await p.campOwner.sendChange(SENDER)).sent[0].body; assert.equal(b.new_city_state, 'Carnation, WA');
});
for (const [w, h] of [[320, 640], [390, 844]]) {
  t(`City at ${w} px: each suggestion at least 44 px tall, the list inside the screen, nothing wider than the screen`, CFG, async (p) => {
    await p.resize(w, h); await p.campOwner.choose('Issaquah', stem);
    assert.ok((await p.campOwner.typeCity('e')).length > 1);
    const l = await p.campOwner.cityLayout(); assert.ok(l.heights.every((x) => x >= 44), String(l.heights)); assert.equal(l.inside, true); assert.equal(l.fits, true);
    const a = await p.access(); assert.deepEqual([a.unnamed, a.small], [[], []]);
  });
}

// ---------------- 2. "I confirm I work at this camp." ----------------
t('Change form: the box starts unticked; not ticked, Send is refused with the red line under it and nothing is sent; ticked, the request carries work_confirmed=yes', CFG, async (p) => {
  await p.campOwner.choose('Issaquah', stem);
  assert.deepEqual(await p.campOwner.confirmBox('change'), { text: 'I confirm I work at this camp.', checked: false, type: 'checkbox' });
  assert.doesNotMatch((await p.screen()).text, /By sending, you confirm/);
  await p.campOwner.tickClosed();
  let r = await p.campOwner.sendChange({ ...SENDER, confirm: false });
  assert.deepEqual(r.problems, [TICK]); assert.equal(r.error, 'Please fix the problem marked in red, then send again.'); assert.deepEqual(r.sent, []); assert.equal(r.thanks, null);
  r = await p.campOwner.sendChange({ confirm: true });
  assert.equal(r.thanks, 'Thanks. We received your request.'); assert.equal(r.sent[0].body.work_confirmed, 'yes');
});
t('Add form: the same box; not ticked, Send is refused with the red line; ticked, the request carries work_confirmed=yes', CFG, async (p) => {
  await p.campOwner.openAdd();
  assert.deepEqual(await p.campOwner.confirmBox('add'), { text: 'I confirm I work at this camp.', checked: false, type: 'checkbox' });
  const ADD = { name: 'Wildwood Ranch', website: 'https://wildwood.org', sender: 'Jo Park', email: 'jo@wildwood.org' };
  let r = await p.campOwner.sendAdd({ ...ADD, confirm: false });
  assert.deepEqual(r.problems, [TICK]); assert.deepEqual(r.sent, []); assert.equal(r.thanks, null);
  r = await p.campOwner.sendAdd({ confirm: true });
  assert.equal(r.thanks, 'Thanks. We received your request.'); assert.equal(r.sent[0].body.work_confirmed, 'yes');
});
t('the unticked box is listed with the other problems, last (after the sender)', CFG, async (p) => {
  await p.campOwner.openAdd();
  const r = await p.campOwner.sendAdd({ confirm: false });
  assert.deepEqual(r.problems, ['Please enter your camp’s name.', 'Please enter your camp’s website.', 'Please enter your name.', 'Please enter your email.', TICK]);
  assert.equal(r.error, 'Please fix the 5 problems marked in red, then send again.');
});
for (const [w, h] of [[390, 844], [1280, 800]]) {
  t(`at ${w} px: both forms with the unticked box refused — every control named and 44 px, contrast 4.5, nothing wider than the screen`, CFG, async (p) => {
    await p.resize(w, h);
    const check = async (where) => { assert.deepEqual(await p.access(), { unnamed: [], small: [], faint: [] }, where); assert.ok((await p.screen()).width <= w, `${where}: wider than the screen`); };
    await p.campOwner.openAdd(); await p.campOwner.sendAdd({ confirm: false }); await check('Add form');
    await p.campOwner.choose('Issaquah', stem); await p.campOwner.sendChange({ confirm: false }); await check('Change form');
  });
}

// ---------------- 3. Description right under City ----------------
t('Change form order: Camp name, Camp type, Website, City, Description, ages, daily times, session dates, closed', CFG, async (p) => {
  await p.campOwner.choose('Issaquah', stem);
  assert.deepEqual(await p.campOwner.formOrder(), ['camp_name', 'camp_type', 'camp_type_2', 'website_url', 'city_state', 'description', 'age_min', 'age_max', 'hours_start', 'hours_end', 'sessions', 'closed']);
});
t('an umbrella: Description is right under City, above the list of programs', CFG, async (p) => {
  await p.campOwner.choose('Dandylyon Drama', umbrella);
  assert.deepEqual(await p.campOwner.formOrder(), ['camp_name', 'camp_type', 'camp_type_2', 'website_url', 'city_state', 'description', 'programs', 'closed']);
});

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session9.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
