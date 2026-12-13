// Session 27 (Dec 12, 2026): a camp page with many sessions shows them by week.
// - From 20 sessions on: one row per week ("Jul 10–16", "13 programs"), closed at first; a tap opens or closes its programs.
//   The header counts what the list shows: "8 weeks, 73 programs". Under 20: today's plain list and "N sessions".
// - A Saturday or Sunday start belongs to the Monday after it. A longer program sits in the week it starts, with its full
//   dates and "2 weeks". Inside a week, a program's dates show only when they aren't the week row's. A week without camp is a plain row: no button, no arrow.
// Orkila's 73 sessions are the real 2027 ones (orkila-sessions.sample.json). In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { orkila, stem } = SAMPLE, CAMP33 = { id: 33, name: 'Skills Institute Soccer Camp – Magnuson (Seattle)' };
const REAL = JSON.parse(fs.readFileSync(new URL('./orkila-sessions.sample.json', import.meta.url), 'utf8'));
const ORKILA = { seasons: 'on', dropSessions: 102, moreSeasons: { camp_sessions: REAL }, seasonPatch: { 1: { status: 'confirmed', notes: 'Full 2027 schedule posted' } } };
const season = (rows) => ({ seasons: 'on', moreSeasons: { camp_seasons: [{ id: 201, camp_id: 33, season_year: 2027, status: 'confirmed', last_checked_at: '2026-12-01T03:00:00Z', notes: 'Full 2027 schedule posted' }],
  camp_sessions: rows.map(([a, b, label], i) => ({ id: 2001 + i, camp_season_id: 201, start_date: a, end_date: b, label: label || `Program ${i + 1}`, age_min: 6, age_max: 10 })) } });
const times = (n, row) => Array.from({ length: n }, () => row);
const W = ['2027-07-05', '2027-07-12', '2027-07-19', '2027-07-26', '2027-08-02', '2027-08-09', '2027-08-16', '2027-08-23'];

t('Orkila: "8 weeks, 73 programs"; the 8 weeks with their dates and counts, all closed, each a button with an arrow', ORKILA, async (p) => {
  await p.openCamp(orkila); assert.equal((await p.campPage()).season, 'Jul 5 – Aug 27 · 8 weeks, 73 programs');
  const w = await p.campWeeks.read();
  assert.deepEqual(w.map((x) => x.text), ['Jul 5–9 5 programs', 'Jul 10–16 13 programs', 'Jul 17–23 9 programs', 'Jul 24–30 12 programs', 'Jul 31–Aug 6 9 programs', 'Aug 7–13 8 programs', 'Aug 14–20 10 programs', 'Aug 21–27 7 programs']);
  for (const x of w) assert.deepEqual([x.tag, x.icons, x.expanded, x.shown, x.named], ['BUTTON', 1, 'false', false, true], x.text);
  assert.equal(await p.campWeeks.hint(), 'Open a week to see its programs.');
});
t('Orkila: every one of the 73 programs is listed once; its dates only when they differ from its week row\'s', ORKILA, async (p) => {
  await p.openCamp(orkila); const all = (await p.campWeeks.read()).flatMap((x) => x.programs); assert.equal(all.length, 73);
  for (const r of REAL) assert.ok(all.some((x) => x.startsWith(`${r.label} · Ages ${r.age_min}–${r.age_max}`)), r.label);
  assert.equal(new Set(all).size, 73);
  const w = await p.campWeeks.read(); assert.equal(w[1].programs[0], 'Session 2 - San Juan Kayaking · Ages 13–16');
  assert.deepEqual(w.map((x) => x.programs.filter((r) => /· [A-Z][a-z]{2} \d+–/.test(r)).length), [1, 6, 2, 2, 2, 1, 0, 2]);
  const own = [...REAL].filter((r) => !['2027-07-05 2027-07-09', '2027-07-10 2027-07-16', '2027-07-17 2027-07-23', '2027-07-24 2027-07-30', '2027-07-31 2027-08-06', '2027-08-07 2027-08-13', '2027-08-14 2027-08-20', '2027-08-21 2027-08-27'].includes(`${r.start_date} ${r.end_date}`)); assert.equal(own.length, 16);
});
t('a longer program sits in the week it starts, with its full dates and "2 weeks" / "3 weeks" / "4 weeks"; the Monday–Friday minis are with their week', ORKILA, async (p) => {
  await p.openCamp(orkila); const w = await p.campWeeks.read(), long = w.map((x) => x.programs.filter((r) => /\d weeks$/.test(r)).length);
  assert.deepEqual(long, [1, 3, 2, 2, 2, 1, 0, 0]);
  assert.ok(w[0].programs.includes('Session 1C - Counselors in Training · Ages 16–18 · Jul 5–30 · 4 weeks'));
  assert.ok(w[1].programs.includes('Session 2A - High Altitude Leadership 2.0 · Ages 14–17 · Jul 10–23 · 2 weeks'));
  assert.ok(w[1].programs.some((r) => / · Jul 10–30 · 3 weeks$/.test(r))); assert.ok(w[4].programs.some((r) => / · Jul 31–Aug 27 · 4 weeks$/.test(r)));
  assert.equal(w[1].programs.filter((r) => / · Jul 12–16$/.test(r)).length, 3); assert.ok(w[1].programs.includes('Session 2m - Traditional Seekers – 5-Day Program · Ages 8–11 · Jul 12–16')); assert.equal(w[7].programs.filter((r) => / · Aug 23–27$/.test(r)).length, 2);
});
t('a tap opens a week, another tap closes it; the other weeks stay as they are', ORKILA, async (p) => {
  await p.openCamp(orkila); const open = async () => (await p.campWeeks.read()).map((x) => (assert.equal(String(x.shown), x.expanded), x.shown));
  await p.campWeeks.tap(W[1]); assert.deepEqual(await open(), [false, true, false, false, false, false, false, false]);
  await p.campWeeks.tap(W[3]); assert.deepEqual(await open(), [false, true, false, true, false, false, false, false]);
  await p.campWeeks.tap(W[1]); assert.deepEqual(await open(), [false, false, false, true, false, false, false, false]);
});
t('keyboard: Tab reaches a week with the site\'s ring, Enter opens and closes it; focus and open weeks survive the page drawn again; another camp and back: closed', ORKILA, async (p) => {
  await p.openCamp(orkila); assert.deepEqual(await p.campWeeks.tabTo(W[1]), { week: W[1], ring: 'solid 3px', offset: '-3px' });
  await p.campWeeks.key('Enter'); assert.equal((await p.campWeeks.read())[1].shown, true);
  await p.campWeeks.drawAgain(); assert.equal((await p.campWeeks.read())[1].shown, true); assert.equal((await p.campWeeks.focus()).week, W[1]);
  await p.campWeeks.key('Enter'); assert.equal((await p.campWeeks.read())[1].shown, false); await p.campWeeks.key('Enter');
  await p.openCamp(stem); await p.openCamp(orkila); assert.ok((await p.campWeeks.read()).every((x) => !x.shown));
});
for (const w of [320, 390, 1280]) {
  t(`at ${w} px: nothing cut off or wider than the screen, every week one line of at least 44 px, names and contrast fine, closed and open`, ORKILA, async (p) => {
    await p.resize(w, 844); await p.openCamp(orkila); const ok = async () => { const f = await p.campWeeks.fits(); assert.ok(f.inside && f.page && f.oneBox, JSON.stringify(f)); assert.ok(f.rows.every((h) => h >= 44 && h <= 56), JSON.stringify(f.rows)); assert.deepEqual(await p.access(), { unnamed: [], small: [], faint: [] }); };
    await ok(); for (const m of W) await p.campWeeks.tap(m); await ok();
  });
}
for (const w of [320, 390, 1280]) {
  t(`at ${w} px: inside a week the words have the whole row (13 px, the descriptions' color, left), and no age, grade or date range is split`, ORKILA, async (p) => {
    await p.resize(w, 844); await p.openCamp(orkila); for (const m of W) await p.campWeeks.tap(m);
    const l = await p.campWeeks.look(); assert.equal(l.length, 73); assert.ok(l.every((x) => x.parts === 1 && x.full && x.font === '13px rgb(86, 96, 92) left'), JSON.stringify(l[0]));
    const r = await p.campWeeks.splitRanges(); assert.ok(r.ranges >= 73 + 16, String(r.ranges)); assert.deepEqual(r.split, []);
  });
}
t('the plain list at 320 px: no range is split either, in the dates column, the ages or the camp\'s own words', season([['2027-06-21', '2027-06-25', 'Forest Explorers and Friends (grades 10–12)'], ['2027-07-31', '2027-08-06', 'Long Name Program Number Two Ages 14–17'], ['2027-08-30', '2027-09-10', 'Session Jul 31–Aug 6 half'], ...Array.from({ length: 12 }, (_, i) => ['2027-07-05', '2027-07-09', 'x'.repeat(i + 1) + ' and more words (grades 10–12)'])]), async (p) => {
  await p.resize(320, 844); await p.openCamp(CAMP33); const r = await p.campWeeks.splitRanges(); assert.ok(r.ranges >= 30, String(r.ranges)); assert.deepEqual(r.split, []); assert.equal((await p.screen()).width, 320);
});
t('motion: the arrow turns and the programs fade in, as elsewhere on the site', { ...ORKILA, motion: 'on' }, async (p) => {
  await p.openCamp(orkila); await p.campWeeks.tap(W[1]); assert.deepEqual(await p.campWeeks.motion(W[1]), { arrow: '0.12s', fade: 'm-fade' });
});
t('reduced motion: a week opens at once, nothing moves', { ...ORKILA, motion: 'reduce' }, async (p) => {
  await p.openCamp(orkila); await p.campWeeks.tap(W[1]); assert.equal((await p.campWeeks.read())[1].shown, true); assert.deepEqual(await p.campWeeks.motion(W[1]), { arrow: '0s', fade: 'none' });
});
t('19 sessions: the plain list and "19 sessions"', season(times(19, ['2027-07-05', '2027-07-09'])), async (p) => {
  await p.openCamp(CAMP33); const c = await p.campPage(); assert.match(c.season, /· 19 sessions$/); assert.equal(c.sessions.length, 19); assert.equal(await p.campWeeks.read(), null); assert.equal(await p.campWeeks.hint(), null);
});
t('20 sessions: by week; a Saturday and a Sunday start join the next Monday\'s week; the week without camp is a plain row with no arrow; "1 program"', season([...times(8, ['2027-07-05', '2027-07-09']), ['2027-07-10', '2027-07-16'], ['2027-07-11', '2027-07-16'], ['2027-07-12', '2027-07-15'], ...times(8, ['2027-07-26', '2027-07-30']), ['2027-08-02', '2027-08-13']]), async (p) => {
  await p.openCamp(CAMP33); assert.match((await p.campPage()).season, /· 4 weeks, 20 programs$/); const w = await p.campWeeks.read();
  assert.deepEqual(w.map((x) => x.text || x.plain), ['Jul 5–9 8 programs', 'Jul 10–16 3 programs', 'Jul 19–23No camp this week', 'Jul 26–30 8 programs', 'Aug 2–6 1 program']);
  assert.deepEqual([w[2].tag, w[2].icons], ['DIV', 0]); assert.match(w[4].programs[0], / · Aug 2–13 · 2 weeks$/);
});
t('"Add to my calendar" still offers every session and adds the one chosen', ORKILA, async (p) => {
  await p.newFamily(); await p.openCamp(orkila); await p.campWeeks.tap(W[1]); await p.tapAddToCalendar(); await p.untilOpen('add camp'); assert.equal((await p.sessionChoices()).length, 73);
  assert.match(await p.addToCalendar('Maya', '2027-07-10', '2027-07-16'), /Added/);
  assert.deepEqual((await p.stored('user_schedules')).filter((x) => String(x.camp_supabase_id) === '1').map((x) => x.custom_dates), ['2027-07-10|2027-07-16']);
});
