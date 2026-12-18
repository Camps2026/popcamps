// Session 35 (C1 step 2 of the audit): a calendar entry stores the session the parent picked and the camp's name, and saved
// camps store the name too. Two sessions of one camp on the same dates are fine when their hours are apart (a morning and an
// afternoon class); dates that only touch (an overnight camp's changeover day) are fine; real overlaps are still refused.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, arena } = CAMP, { stem, orkila } = SAMPLE, A = '2027-07-05', B = '2027-07-09';
// Sessions of the STEM camp (its season 101 says 9am–3pm, so a session without its own hours has those)
const ses = (id, label, hours = null, start = A, end = B, season = 101) => ({ id, camp_season_id: season, start_date: start, end_date: end, label, age_min: null, age_max: null, hours });
const only = (season, ...list) => ({ seasons: 'on', dropSessions: season, moreSeasons: { camp_sessions: list } });
const stemRows = async (p) => (await p.stored('user_schedules')).filter((r) => String(r.camp_supabase_id) === String(stem.id));
// Maya, with her first camp moved out of the way (to August), so only the camps of each test are in July
const maya = async (p) => { await p.newFamily(arena); await p.changeStored('user_schedules', { custom_dates: '2027-08-02|2027-08-06' }); await p.open({ ready: false, hash: '' }); await p.campsReady(); await p.familyLoaded(); };

// ---- the session picked ----
for (const [i, name, other] of [[0, 'Dinosaurs', 'Robots'], [1, 'Robots', 'Dinosaurs']])
  t(`two sessions with different names on the same dates, "${name}" picked: its name on the card, also after reloading; the session and camp name stored`, only(101, ses(901, 'Dinosaurs'), ses(902, 'Robots')), async (p) => {
    await maya(p); await p.openCamp(stem); assert.match(await p.addSessionNumber(i), /Added to Maya's calendar/);
    const [row] = await stemRows(p); assert.equal(String(row.session_id), String(901 + i)); assert.equal(row.camp_name, stem.name);
    for (const again of [false, true]) {
      if (again) await p.open({ ready: false, hash: '#calendar' });
      await p.untilCalendarSays(/Issaquah/); const card = (await p.entryCards()).find((x) => /Issaquah/.test(x));
      assert.match(card, new RegExp(`Jul 5–9 · ${name}`)); assert.doesNotMatch(card, new RegExp(other));
    }
  });
t('the picked session is no longer there (PopCamps removed it): back to the dates alone, so no name when two share them', only(101, ses(901, 'Dinosaurs'), ses(902, 'Robots')), async (p) => {
  await maya(p); await p.openCamp(stem); await p.addSessionNumber(1); await p.changeStored('user_schedules', { session_id: 777 }); await p.open({ ready: false, hash: '#calendar' }); await p.untilCalendarSays(/Issaquah/);
  const card = (await p.entryCards()).find((x) => /Issaquah/.test(x)); assert.match(card, /Jul 5–9/); assert.doesNotMatch(card, /Dinosaurs|Robots/);
});
t('new dates in the entry window: the one session on them is stored; dates two sessions share: none', only(101, ses(901, 'Dinosaurs'), ses(902, 'Robots'), ses(903, 'Rockets', null, '2027-07-12', '2027-07-16')), async (p) => {
  await maya(p); await p.openCamp(stem); await p.addSessionNumber(1);
  assert.equal(await p.editDates('Maya', stem, A, '2027-07-12', '2027-07-16'), 'Dates updated'); assert.equal(String((await stemRows(p))[0].session_id), '903');
  assert.ok((await p.entryCards()).some((x) => /Jul 12–16 · Rockets/.test(x)));
  assert.equal(await p.editDates('Maya', stem, '2027-07-12', A, B), 'Dates updated'); assert.equal((await stemRows(p))[0].session_id, null);
  assert.doesNotMatch((await p.entryCards()).find((x) => /Issaquah/.test(x)), /Dinosaurs|Robots|Rockets/);
});

// ---- two sessions of one camp in the same week ----
t('a morning and an afternoon session of one camp, same week: both added, both named, no overlap', only(101, ses(901, 'The Nutcracker', '9am–12pm'), ses(902, 'Frozen', '1pm–4pm')), async (p) => {
  await maya(p); await p.openCamp(stem); assert.match(await p.addSessionNumber(0), /Added/); await p.openCamp(stem); assert.match(await p.addSessionNumber(1), /Added/);
  assert.deepEqual((await stemRows(p)).map((r) => String(r.session_id)).sort(), ['901', '902']);
  const cards = (await p.entryCards()).filter((x) => /Issaquah/.test(x)); assert.equal(cards.length, 2);
  assert.ok(cards.some((x) => /The Nutcracker · 9am–12pm/.test(x)) && cards.some((x) => /Frozen · 1pm–4pm/.test(x)), cards.join(' | '));
  assert.equal(await p.overlapText(), null); assert.ok(cards.every((x) => !/Overlap/.test(x)));
});
for (const [what, list] of [['two sessions at the same hours (the camp’s 9am–3pm)', [ses(901, 'Dinosaurs'), ses(902, 'Robots')]], ['a full day and a half day', [ses(901, 'Full Day', '9am–3pm'), ses(902, 'Half Day', '9am–12pm')]]])
  t(`${what}, same week: the second is refused, as before`, only(101, ...list), async (p) => {
    await maya(p); await p.openCamp(stem); assert.match(await p.addSessionNumber(0), /Added/); await p.openCamp(stem);
    assert.match(await p.addSessionNumber(1), /^Already on Maya's calendar for Jul 5–9\./); assert.equal((await stemRows(p)).length, 1);
  });
t('another camp in the afternoon of the same week: not called an overlap', { ...only(101, ses(901, 'Morning', '9am–12pm')), moreSeasons: { camp_sessions: [ses(901, 'Morning', '9am–12pm'), ses(960, 'Afternoon', null, A, B, 190)], camp_seasons: [{ id: 190, camp_id: arena.id, season_year: 2027, status: 'confirmed', hours: '1pm–4pm', notes: 'Full 2027 schedule posted' }] } }, async (p) => {
  await maya(p); await p.openCamp(stem); await p.addSessionNumber(0); await p.openCamp(arena); assert.match(await p.addSessionNumber(0), /Added/);
  assert.equal(await p.overlapText(), null);
});

// ---- dates that touch ----
t('an overnight camp, one session ending on the day the next starts: both added, no overlap', only(102, ses(971, 'Foothills', null, '2027-06-27', '2027-07-04', 102), ses(972, 'Base Camp', null, '2027-07-04', '2027-07-11', 102)), async (p) => {
  await maya(p); await p.openCamp(orkila); assert.match(await p.addSessionNumber(0), /Added/); await p.openCamp(orkila); assert.match(await p.addSessionNumber(1), /Added/);
  assert.equal((await p.stored('user_schedules')).filter((r) => String(r.camp_supabase_id) === String(orkila.id)).length, 2); assert.equal(await p.overlapText(), null);
});
t('a day camp (known daytime hours), one week ending on the day the next starts: refused, the child can’t be there twice that day', only(101, ses(901, 'Week A', null, A, B), ses(902, 'Week B', null, B, '2027-07-13')), async (p) => {
  await maya(p); await p.openCamp(stem); assert.match(await p.addSessionNumber(0), /Added/); await p.openCamp(stem);
  assert.match(await p.addSessionNumber(1), /^Already on Maya's calendar for Jul 5–9\./);
});

// ---- the camp's name ----
t('a removed camp is named by the name stored when it was added, on the card, in its window and in the overlap note', {}, async (p) => {
  await p.newFamily(); assert.equal((await p.stored('user_schedules'))[0].camp_name, steve.name);
  await p.changeStored('user_schedules', { camp_supabase_id: 999999 }); await p.open({ ready: false, hash: '#calendar' }); await p.untilCalendarSays(/listed anymore/);
  const gone = `${steve.name} — isn’t listed anymore`; assert.ok((await p.entryCards())[0].includes(gone)); assert.equal((await p.goneEntry()).title, gone);
  await p.closeEntry(); await p.openCamp(arena); await p.addToCalendar('Maya', A, B); assert.ok((await p.overlapText()).includes(`${steve.name} (not listed anymore)`));
});
t('saved camps store the name; removed ones are named, or counted when a name wasn’t stored', {}, async (p) => {
  await p.newFamily(); await p.openCamp(arena); await p.tapHeart(); await p.message(/Saved/); assert.equal((await p.stored('user_saved_camps'))[0].camp_name, arena.name);
  await p.changeStored('user_saved_camps', { camp_supabase_id: 999999 }); await p.storeSaved(999998, 'Little Owls'); await p.open({ ready: false, hash: '#saved' }); await p.untilCalendarSays(/listed anymore/);
  assert.equal(await p.savedGone(), `${arena.name} and Little Owls aren’t listed anymore. Remove`);
  await p.storeSaved(999997); await p.open({ ready: false, hash: '#saved' }); await p.untilCalendarSays(/listed anymore/);
  assert.equal(await p.savedGone(), '3 saved camps aren’t listed anymore. Remove');
  assert.equal(await p.removeSavedGone(), 'Removed from saved'); assert.equal((await p.stored('user_saved_camps')).length, 0);
});
