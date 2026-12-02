// Session 1 (Dec 1, 2026), Part B: camp owners edit their listing and their 2027 season through a request that P reviews.
// The fake database has the live rules (see fake-supabase.js). In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const CFG = { seasons: 'on', magicLink: 'click' };
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve } = CAMP, { stem } = SAMPLE;
const OWNER = 'owner@camp.test', ADMIN = 'p@popcamps.test', OTHER = 'someone@else.test';
// P has approved the claim: the owner's login, the camp_owners row, and P's own admin login
const approved = async (p, camp = stem) => { await p.owner.asP.invite(OWNER); await p.owner.asP.addOwner(OWNER, camp); await p.owner.asP.invite(ADMIN); await p.owner.asP.makeAdmin(ADMIN); };
const requests = async (p) => (await p.stored('camp_edit_requests')).map((r) => r.status);
const weeksOf = async (p, seasonId) => (await p.stored('camp_sessions')).filter((x) => x.camp_season_id === seasonId).map((x) => `${x.start_date}|${x.end_date}|${x.label || ''}`).sort();
const STEM_WEEKS = [['1', '2027-06-21', '2027-06-25', 'Session 1', '5', '11'], ['2', '2027-06-28', '2027-07-02', 'Session 2', '5', '11'], ['3', '2027-07-05', '2027-07-09', 'Session 3', '5', '11'], ['4', '2027-07-12', '2027-07-16', 'Session 4', '5', '11'], ['5', '2027-07-19', '2027-07-23', 'Session 5', '5', '11'], ['6', '2027-08-02', '2027-08-06', 'Session 6', '3.5', '11']];

// ---------------- B8: the whole journey ----------------
t('B8 claim → P approves the claim → the owner logs in, changes the listing, the hours, two new weeks and one week → P sees before/after and approves → the card shows it', CFG, async (p) => {
  const o = p.owner;
  const claim = await o.claimCamp('STEM Camp – Issaquah', stem); assert.match(claim.selected, /^Arena Sports \+ STEM Camp – Issaquah/); assert.equal(claim.posted[0]['Camp Name'], stem.name);
  await approved(p);
  assert.deepEqual(await o.logIn(OWNER), { owner: true, admin: false, form: true });
  const f = await o.read();
  assert.deepEqual([f.name, f.city, f.description, f.hours, f.price, f.regUrl], [stem.name, 'Issaquah, WA', '', '9am–3pm', '', ''], 'filled in from the listing and the 2027 season');
  assert.deepEqual(f.weeks.map((w) => [w.id, w.start, w.end, w.label, w.ageMin, w.ageMax]), STEM_WEEKS, 'the 2027 weeks, not last summer\'s dates');
  await o.edit({ fields: { description: 'Robots, coding and soccer.', hours: '9am–4pm' }, change: [{ id: 6, label: 'Session 6 (robots)', ageMin: 5 }],
    add: [{ start: '2027-08-09', end: '2027-08-13', label: 'Session 7', ageMin: 5, ageMax: 11 }, { start: '2027-08-16', end: '2027-08-20', label: 'Session 8', ageMin: 5, ageMax: 11 }] });
  assert.equal((await o.send()).message, 'Changes sent for review!');
  const [req] = await p.stored('camp_edit_requests');
  assert.deepEqual([req.camp_id, req.status], [36, 'pending']);
  assert.deepEqual(req.edits, { owner_email: OWNER, listing: { description: 'Robots, coding and soccer.' }, season: { hours: '9am–4pm' }, sessions: {
    add: [{ start_date: '2027-08-09', end_date: '2027-08-13', label: 'Session 7', age_min: 5, age_max: 11 }, { start_date: '2027-08-16', end_date: '2027-08-20', label: 'Session 8', age_min: 5, age_max: 11 }],
    update: [{ id: 6, label: 'Session 6 (robots)', age_min: 5 }], remove: [] } }, 'only what changed');
  await o.logOut();

  assert.deepEqual(await o.logIn(ADMIN), { owner: false, admin: true, form: false });
  const [r] = await o.requests();
  assert.equal(r.camp, stem.name); assert.equal(r.by, `by ${OWNER}`, 'the owner\'s sign-in email, stored in the request'); assert.equal(r.ignored, null);
  assert.deepEqual(r.changes, ['Description | — | Robots, coding and soccer.', 'Hours | 9am–3pm | 9am–4pm', 'Week added | — | Aug 9–13 · Session 7 · Ages 5–11', 'Week added | — | Aug 16–20 · Session 8 · Ages 5–11', 'Week changed | Aug 2–6 · Session 6 · Ages 3½–11 | Aug 2–6 · Session 6 (robots) · Ages 5–11']);
  assert.equal((await o.review(stem.name)).message, 'Changes approved and published!');
  assert.deepEqual(await requests(p), ['approved']);
  const season = (await p.stored('camp_seasons')).find((s) => s.camp_id === 36);
  assert.deepEqual([season.status, season.checked_by, season.hours], ['confirmed', 'camp owner', '9am–4pm']); assert.ok(Date.now() - Date.parse(season.last_changed_at) < 60000);
  assert.equal((await weeksOf(p, 101)).length, 8);
  await o.logOut();

  await p.reload(); const card = await p.card(stem);
  assert.equal(card.dates, 'Jun 21 – Aug 20, 2027'); assert.equal(card.meta, 'Issaquah · Ages 5–11 · 9am–4pm'); assert.equal(card.updated, 'Updated by the camp');
  assert.deepEqual(card.on.slice(-3), ['2027-08-02', '2027-08-09', '2027-08-16']);
  await p.openCamp(stem); const page = await p.campPage(); assert.equal(page.hours, '9am–4pm'); assert.ok(page.sessions.some((x) => /Aug 16–20.*Session 8/.test(x)));
});

// ---------------- B3 ----------------
t('B3 only the camp\'s approved owner gets the edit form: not a parent, not a login without a camp_owners row', CFG, async (p) => {
  await p.newFamily(); await p.go('portal'); assert.equal(await p.owner.formShown(), false, 'a parent'); await p.logOut();
  await p.owner.asP.invite(OTHER); assert.deepEqual(await p.owner.logIn(OTHER), { owner: false, admin: false, form: false }, 'signed in, but no camp of theirs'); await p.logOut();
  await approved(p); assert.deepEqual(await p.owner.logIn(OWNER), { owner: true, admin: false, form: true }); assert.match(await p.owner.title(), new RegExp(stem.name.replace(/[+]/g, '\\+')));
  await p.owner.logOut(); assert.equal(await p.owner.formShown(), false, 'gone after logging out');
});

// ---------------- B2 ----------------
t('B2 before sending: end before start, dates outside 2027, ages outside 3–18, youngest above oldest, a link without https:// — each said, nothing sent', CFG, async (p) => {
  await approved(p); await p.owner.logIn(OWNER);
  await p.owner.edit({ fields: { regUrl: 'http://arenasports.net/register' }, change: [{ id: 1, end: '2027-06-20' }],
    add: [{ start: '2026-08-09', end: '2026-08-13' }, { start: '2027-08-09', end: '2027-08-13', ageMin: 2, ageMax: 20 }, { start: '2027-08-16', end: '2027-08-20', ageMin: 12, ageMax: 6 }] });
  const r = await p.owner.send();
  assert.equal(r.message, null); assert.equal(r.error, 'Please fix the 5 problems marked in red, then send again.');
  assert.deepEqual(r.problems.sort(), ['Dates must be in 2027.', 'Ages must be between 3 and 18.', 'The end date can’t be before the start date.', 'The registration link must start with https://', 'The youngest age can’t be above the oldest age.'].sort());
  assert.deepEqual(await requests(p), [], 'nothing was sent');
  await p.owner.edit({ fields: { regUrl: 'https://arenasports.net/register' }, change: [{ id: 1, end: '2027-06-25' }, { id: 'new-1', start: '2027-08-23', end: '2027-08-27' }, { id: 'new-2', ageMin: 5, ageMax: 11 }, { id: 'new-3', ageMin: 6, ageMax: 12 }] });
  assert.equal((await p.owner.send()).message, 'Changes sent for review!', 'all fixed: sent');
  const [req] = await p.stored('camp_edit_requests'); assert.deepEqual([req.edits.season, req.edits.sessions.add.length, req.edits.sessions.update], [{ registration_url: 'https://arenasports.net/register' }, 3, []]);
});
t('B2 nothing changed: says so and sends nothing', CFG, async (p) => {
  await approved(p); await p.owner.logIn(OWNER); assert.equal((await p.owner.send()).error, 'Nothing has changed yet.'); assert.deepEqual(await requests(p), []);
});

// ---------------- B4 ----------------
t('B4 the claim picker picks the camp by its id, also when its place in the list is another number', CFG, async (p) => {
  assert.match((await p.owner.claimCamp('STEM Camp – Issaquah', stem)).selected, /^Arena Sports \+ STEM Camp – Issaquah/);
  await p.reload(); assert.match((await p.owner.claimCamp('Steve', steve)).selected, /^Steve & Kate's Camp/);
  await p.reload(); assert.match(await p.owner.claimFromCampPage(stem), /^Arena Sports \+ STEM Camp – Issaquah/, 'from "Is this your camp?" on the camp page');
});

// ---------------- B6 ----------------
t('B6 approve applies only the allowed fields: listing_status, the season\'s status and notes, a week moved to another season, owner_updated_at are never applied', CFG, async (p) => {
  await approved(p); await p.owner.logIn(OWNER);
  assert.equal(await p.owner.sendRaw(36, { listing: { description: 'New words', listing_status: 'Claimed' }, season: { hours: '8am–2pm', status: 'not_running', notes: 'hacked' }, sessions: { add: [], update: [{ id: 1, label: 'Week one', camp_season_id: 102 }], remove: [] }, owner_updated_at: '2020-01-01' }), null);
  await p.owner.logOut(); await p.owner.logIn(ADMIN);
  const [r] = await p.owner.requests(); assert.match(r.ignored, /listing_status/); assert.match(r.ignored, /status, notes/); assert.match(r.ignored, /week 1: camp_season_id/); assert.match(r.ignored, /owner_updated_at/);
  assert.equal((await p.owner.review(stem.name)).message, 'Changes approved and published!');
  const camp = await p.owner.storedCamp(36); assert.deepEqual([camp.description, camp.listing_status], ['New words', 'Unclaimed']); assert.notEqual(camp.owner_updated_at, '2020-01-01');
  const season = (await p.stored('camp_seasons')).find((s) => s.camp_id === 36); assert.deepEqual([season.hours, season.status, season.notes], ['8am–2pm', 'confirmed', 'Dates at: page\nFull 2027 schedule posted']);
  const week = (await p.stored('camp_sessions')).find((x) => x.id === 1); assert.deepEqual([week.label, week.camp_season_id], ['Week one', 101]);
});
t('B6 a week that is not this camp\'s is refused, and the request stays pending', CFG, async (p) => {
  await approved(p); await p.owner.logIn(OWNER); await p.owner.sendRaw(36, { sessions: { add: [], update: [{ id: 7, label: 'Not mine' }], remove: [8] } }); await p.owner.logOut(); await p.owner.logIn(ADMIN);
  assert.match((await p.owner.review(stem.name)).error, /week 7, 8 is not one of this camp’s weeks\. The request is still pending\./); assert.deepEqual(await requests(p), ['pending']);
  assert.ok((await p.stored('camp_sessions')).every((x) => x.label !== 'Not mine'), 'nothing applied');
});
t('B6 a failed step names the step and leaves the request pending; approving again finishes, without doubling the new week', CFG, async (p) => {
  await approved(p); await p.owner.logIn(OWNER); await p.owner.edit({ fields: { hours: '9am–4pm' }, change: [{ id: 6, label: 'Late session' }], add: [{ start: '2027-08-09', end: '2027-08-13', label: 'Session 7' }] }); await p.owner.send(); await p.owner.logOut();
  await p.owner.logIn(ADMIN);
  await p.cfg({ ...CFG, fail: { 'camp_sessions.update': 1 } }); assert.equal((await p.owner.review(stem.name)).error, 'Changing the week of Aug 2–6 · Session 6 · Ages 3½–11 failed. The request is still pending.'); assert.deepEqual(await requests(p), ['pending']);
  await p.cfg({ ...CFG, fail: { 'camps.update': 1 } }); assert.equal((await p.owner.review(stem.name)).error, 'Updating the listing failed. The request is still pending.'); assert.deepEqual(await requests(p), ['pending']);
  await p.cfg(CFG); assert.equal((await p.owner.review(stem.name)).message, 'Changes approved and published!'); assert.deepEqual(await requests(p), ['approved']);
  const weeks = await weeksOf(p, 101); assert.equal(weeks.filter((w) => w.startsWith('2027-08-09')).length, 1, 'the new week once'); assert.ok(weeks.includes('2027-08-02|2027-08-06|Late session'));
});
t('B6 removing weeks: a confirm lists the weeks, then they go (rules since Dec 1, 2026)', CFG, async (p) => {
  await approved(p); await p.owner.logIn(OWNER); await p.owner.edit({ remove: [2, 4] }); assert.equal((await p.owner.send()).message, 'Changes sent for review!');
  assert.deepEqual((await p.stored('camp_edit_requests'))[0].edits, { owner_email: OWNER, sessions: { add: [], update: [], remove: [2, 4] } }); await p.owner.logOut();
  await p.owner.logIn(ADMIN); assert.deepEqual((await p.owner.requests())[0].changes, ['Week removed | Jun 28–Jul 2 · Session 2 · Ages 5–11 | —', 'Week removed | Jul 12–16 · Session 4 · Ages 5–11 | —']);
  assert.equal((await p.owner.review(stem.name)).message, 'Changes approved and published!');
  assert.equal((await p.dialogs()).pop(), `Remove these weeks from ${stem.name}?\n• Jun 28–Jul 2 · Session 2 · Ages 5–11\n• Jul 12–16 · Session 4 · Ages 5–11`);
  assert.deepEqual((await weeksOf(p, 101)).map((w) => w.slice(0, 10)), ['2027-06-21', '2027-07-05', '2027-07-19', '2027-08-02']); assert.deepEqual(await requests(p), ['approved']);
});
t('B6 removing weeks where the database doesn\'t allow it (the rules before Dec 1): said, nothing removed, still pending', { ...CFG, rules: 'before' }, async (p) => {
  await approved(p); await p.owner.logIn(OWNER); await p.owner.edit({ remove: [2] }); await p.owner.send(); await p.owner.logOut(); await p.owner.logIn(ADMIN);
  assert.equal((await p.owner.review(stem.name)).error, 'Weeks were not removed — database permission needed. The request is still pending.');
  assert.deepEqual(await requests(p), ['pending']); assert.equal((await weeksOf(p, 101)).length, 6);
});
t('A2 owner_email: shown on the review page, never applied; a request without it shows the account number', CFG, async (p) => {
  await approved(p); await p.owner.logIn(OWNER);
  await p.owner.sendRaw(36, { owner_email: 'forged@else.test', listing: { description: 'Hi', owner_email: 'x@y.test' } }); await p.owner.logOut(); await p.owner.logIn(ADMIN);
  const [r] = await p.owner.requests(); assert.equal(r.by, 'by forged@else.test'); assert.match(r.ignored, /owner_email/, 'inside the listing it is not allowed');
  assert.equal((await p.owner.review(stem.name)).message, 'Changes approved and published!');
  const camp = await p.owner.storedCamp(36); assert.equal(camp.description, 'Hi'); assert.ok(!('owner_email' in camp));
  assert.ok((await p.stored('camp_seasons')).every((x) => !('owner_email' in x)));
  await p.owner.logOut(); await p.owner.logIn(OWNER); await p.owner.sendRaw(36, { listing: { description: 'Again' } }); await p.owner.logOut(); await p.owner.logIn(ADMIN);
  assert.match((await p.owner.requests())[0].by, /^by owner account [0-9a-f]{8} \(email not stored with the request\)$/);
});
t('B6 a camp without a 2027 season: approving creates it (2027) with the weeks', CFG, async (p) => {
  await approved(p, steve); await p.cfg({ seasons: 'empty', magicLink: 'click' }); await p.reload();
  await p.owner.logIn(OWNER); assert.deepEqual((await p.owner.read()).weeks, []); await p.owner.edit({ fields: { hours: '9am–3pm' }, add: [{ start: '2027-07-05', end: '2027-07-09' }] }); await p.owner.send(); await p.owner.logOut();
  await p.owner.logIn(ADMIN); assert.equal((await p.owner.review(steve.name)).message, 'Changes approved and published!');
  const [season] = await p.stored('camp_seasons'); assert.deepEqual([season.camp_id, season.season_year, season.status, season.hours, season.checked_by], [8, 2027, 'confirmed', '9am–3pm', 'camp owner']);
  assert.deepEqual(await weeksOf(p, season.id), ['2027-07-05|2027-07-09|']);
});
t('B6 reject is checked too: a failure says so and stays pending; then it works', CFG, async (p) => {
  await approved(p); await p.owner.logIn(OWNER); await p.owner.edit({ fields: { hours: '9am–4pm' } }); await p.owner.send(); await p.owner.logOut(); await p.owner.logIn(ADMIN);
  await p.cfg({ ...CFG, fail: { 'camp_edit_requests.update': 1 } }); assert.equal((await p.owner.review(stem.name, 'reject')).error, 'Rejecting failed. The request is still pending.'); assert.deepEqual(await requests(p), ['pending']);
  await p.cfg(CFG); assert.equal((await p.owner.review(stem.name, 'reject')).message, 'Edit request rejected.'); assert.deepEqual(await requests(p), ['rejected']);
  assert.ok((await p.stored('camp_seasons')).every((s) => s.hours !== '9am–4pm'), 'nothing applied');
});

// ---------------- look ----------------
t('the owner form and the admin page: every control named and 44 px, contrast 4.5, nothing wider than the phone', CFG, async (p) => {
  await approved(p); await p.owner.logIn(OWNER); await p.owner.edit({ add: [{ start: '2027-08-09', end: '2027-08-13' }] });
  for (const where of ['owner form']) { const x = await p.access(); assert.deepEqual([x.unnamed, x.small, x.faint], [[], [], []], where); assert.ok((await p.screen()).width <= 390); }
  await p.owner.send(); await p.owner.logOut(); await p.owner.logIn(ADMIN);
  const x = await p.access(); assert.deepEqual([x.unnamed, x.small, x.faint], [[], [], []], 'admin page'); assert.ok((await p.screen()).width <= 390);
});

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./owner.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
