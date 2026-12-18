// Session 38 (Dec 17, 2026): the directory (audit Phase A) and 2026 vs 2027 data (Phase E).
// A-1/A-7 a provider is found through its programs (age, name, type), and its card shows its programs' whole age range.
// A-5 a provider's card is left out when one of its programs is listed. A-3 "Seattle WA" / "Seattle, Washington" find Seattle.
// A-4 Nearby never drops a typed match, has lists for more cities (both ways), and says "and nearby" only when it adds camps.
// A-6 "Multiple locations" is never a city. A-9 one letter is no city. E-1 only 2027 sessions count in a date search; dates
// start in 2027. E-2 hours, care and meals known only from 2026 say "Last summer (2026)"; the Overlap check never uses them.
// E-3 "2027 dates not yet on PopCamps".
// Sample: Dandylyon Drama (1837, provider, Shoreline, listed 4–15) with Storytellers 1838 (4–6, 2027 dates Jul 5–9),
// Playmakers 1839 (7–10) and Advanced Theatre 1840 (11–15), all in Shoreline. In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const ON = { seasons: 'on' };
const { steve, arena, noDates, umbrella, program } = CAMP, { stem, orkila, sealth } = SAMPLE;
const PLAYMAKERS = 1839, ADVANCED = 1840, A = '2027-07-05', B = '2027-07-09';
const ids = (...c) => c.map((x) => String(x.id ?? x)).sort();
const sorted = async (p) => (await p.resultIds()).sort();
const has = async (p, c) => (await p.resultIds()).includes(String(c.id ?? c));

// ---------------- A-1, A-7 ----------------
t('A-1 age, no city: a provider listed narrower than its programs is found at a program\'s age; not at an age none has', { ...ON, campPatch: { [umbrella.id]: { age_min: 11, age_max: 15 } } }, async (p) => {
  await p.search({ age: '8' }); assert.ok(await has(p, umbrella), 'Playmakers is 7–10');
  await p.search({ age: '17' }); assert.ok(!(await has(p, umbrella)));
});
t('A-1 the provider card and page show the whole range of its programs; its own ages still count in a search', { ...ON, campPatch: { [umbrella.id]: { age_min: 11, age_max: 15 } } }, async (p) => {
  assert.equal((await p.card(umbrella)).meta, 'Shoreline · Ages 4–15');
  assert.equal(await p.providerAges(umbrella), 'Ages 4–15');
  await p.search({ age: '13' }); assert.ok(await has(p, umbrella));
});
t('A-1 a gap between programs is no match: listed 3–5, programs 4–6 and 11–15 → "Ages 3–15", not found at 8', { ...ON, campPatch: { [umbrella.id]: { age_min: 3, age_max: 5 }, [PLAYMAKERS]: { age_min: 12, age_max: 15 } } }, async (p) => {
  assert.equal((await p.card(umbrella)).meta, 'Shoreline · Ages 3–15');
  await p.search({ age: '8' }); assert.ok(!(await has(p, umbrella)));
  await p.search({ age: '3' }); assert.ok(await has(p, umbrella), 'its own ages');
});
t('A-7 name, no city: a program\'s name finds its provider', ON, async (p) => {
  await p.search({}); await p.filters({ name: 'Playmakers' }); assert.deepEqual(await sorted(p), ids(umbrella));
});
t('A-7 type, no city: a program\'s type finds its provider; a type none has does not', { ...ON, campPatch: { [PLAYMAKERS]: { camp_type: 'Music' } } }, async (p) => {
  await p.search({}); await p.filters({ type: 'Music' }); assert.ok(await has(p, umbrella));
  await p.clearFilters(); await p.filters({ type: 'Cooking' }); assert.ok(!(await has(p, umbrella)));
});

// ---------------- A-5 ----------------
t('A-5 a typed city: the programs, not the provider card', ON, async (p) => {
  await p.search({ city: 'Shoreline' }); assert.deepEqual(await sorted(p), ids(program, PLAYMAKERS, ADVANCED));
});
t('A-5 a city chip: the same', ON, async (p) => {
  await p.search({}); await p.filters({ city: 'Shoreline, WA' }); assert.deepEqual(await sorted(p), ids(program, PLAYMAKERS, ADVANCED));
});
t('A-5 the provider card when none of its programs match', { ...ON, campPatch: { [umbrella.id]: { age_min: 4, age_max: 18 } } }, async (p) => {
  await p.search({ city: 'Shoreline', age: '17' }); assert.deepEqual(await sorted(p), ids(umbrella));
});
t('A-5 with dates: the dated program, the others below the heading, no provider card in either', ON, async (p) => {
  await p.search({ city: 'Shoreline', start: A, end: B }); const g = await p.resultGroups();
  assert.deepEqual(g.dated, ids(program)); assert.deepEqual(g.undated.sort(), ids(PLAYMAKERS, ADVANCED));
});

// ---------------- A-3 ----------------
for (const typed of ['Seattle WA', 'Seattle, Washington', 'seattle wa', 'Seattle, WA'])
  t(`A-3 "${typed}" finds Seattle's camps; the summary leaves the state out`, ON, async (p) => {
    await p.search({ city: 'Seattle' }); const want = await sorted(p);
    await p.search({ city: typed }); assert.deepEqual(await sorted(p), want);
    assert.match(await p.summaryPill(), /^Seattle · Any age/i);
  });
t('A-3 "Washington" alone stays as typed (no camp city has it)', ON, async (p) => {
  await p.search({ city: 'Washington' }); assert.match(await p.noResults(), /^No camps match your filters/);
});

// ---------------- A-4 ----------------
t('A-4 Nearby never drops a typed-city match (West Seattle stays) and adds the neighbors', { ...ON, campPatch: { 33: { city_state: 'West Seattle, WA' } } }, async (p) => {
  await p.search({ city: 'Seattle' }); assert.ok(await has(p, 33));
  await p.nearby(true); assert.ok(await has(p, 33), 'West Seattle still there'); assert.ok(await has(p, program), 'Shoreline added');
  assert.match(await p.summaryPill(), /^Seattle and nearby/); assert.ok((await p.filterTags()).includes('Nearby cities'));
});
t('A-4 a city that had no list: Granite Falls adds Lake Stevens', { ...ON, campPatch: { 122: { city_state: 'Lake Stevens, WA' } } }, async (p) => {
  await p.search({ city: 'Granite Falls' }); assert.deepEqual(await sorted(p), ['51']);
  await p.nearby(true); assert.deepEqual(await sorted(p), ['122', '51']); assert.match(await p.summaryPill(), /^Granite Falls and nearby/);
});
t('A-4 both ways: Marysville and nearby includes Lake Stevens', { ...ON, campPatch: { 122: { city_state: 'Lake Stevens, WA' }, 51: { city_state: 'Marysville, WA' } } }, async (p) => {
  await p.search({ city: 'Marysville' }); await p.nearby(true); assert.deepEqual(await sorted(p), ['122', '51']);
});
t('A-4 Factoria is near Bellevue (both ways)', { ...ON, campPatch: { 122: { city_state: 'Factoria, WA' } } }, async (p) => {
  await p.search({ city: 'Bellevue' }); assert.ok(!(await has(p, noDates)));
  await p.nearby(true); assert.ok(await has(p, noDates));
  await p.search({ city: 'Factoria' }); await p.nearby(true); assert.ok(await has(p, 29), 'Bellevue added');
});
t('A-4 nothing added: no "and nearby", no "Nearby cities" tag; the same with a city chip', ON, async (p) => {
  await p.search({ city: 'Longbranch' }); await p.nearby(true); assert.deepEqual(await sorted(p), ['2']);
  assert.match(await p.summaryPill(), /^Longbranch · Any age/); assert.ok(!(await p.filterTags()).includes('Nearby cities'));
  await p.search({}); await p.filters({ city: 'Longbranch, WA' }); await p.nearby(true);
  assert.match(await p.summaryPill(), /^Longbranch · Any age/); assert.ok(!(await p.filterTags()).includes('Nearby cities'));
});
t('A-4 a city chip with neighbors: "and nearby"', ON, async (p) => {
  await p.search({}); await p.filters({ city: 'Seattle, WA' }); await p.nearby(true);
  assert.match(await p.summaryPill(), /^Seattle and nearby/); assert.ok(await has(p, program));
});

// ---------------- A-6, A-9 ----------------
t('A-6 "Multiple Locations" (any capitals, with or without ", WA") is never offered as a city; its camps are still listed', { ...ON, campPatch: { 27: { city_state: 'Multiple Locations, WA' }, 29: { city_state: 'Multiple locations' } } }, async (p) => {
  assert.deepEqual(await p.cityOptions('mult'), []);
  assert.ok(!(await p.locationChips()).some((c) => /multiple/i.test(c)));
  await p.search({}); assert.ok(await has(p, 27)); assert.ok(await has(p, 29));
});
t('A-9 one letter: every camp, no tag, "All of Washington"', ON, async (p) => {
  await p.search({}); const all = await p.resultCount();
  await p.search({ city: 'S' });
  assert.equal(await p.resultCount(), all); assert.deepEqual(await p.filterTags(), []); assert.match(await p.summaryPill(), /^All of Washington · Any age/);
});

// ---------------- E-1 ----------------
t('E-1 "Until Jul 31, 2027": only camps with a 2027 session by then are on those dates', ON, async (p) => {
  await p.search({ end: '2027-07-31' }); const g = await p.resultGroups();
  assert.deepEqual(g.dated.sort(), ids(steve, orkila, stem, umbrella));
  for (const c of [arena, noDates]) assert.ok(g.undated.includes(String(c.id)), `${c.name} is below the heading`);
});
for (const [where, field] of [['home', 'search-start'], ['Filters', 'filter-start']])
  t(`E-1 the date sheet (${where}) goes back no further than January 2027`, ON, async (p) => {
    if (where === 'Filters') { await p.search({}); await p.openFilters(); } else await p.goHome();
    await p.openDate(field);
    for (let i = 0; i < 8 && (await p.dateSheet()).backAllowed; i++) await p.datePrev();
    const s = await p.dateSheet(); assert.equal(s.month, '2027-01'); assert.equal(s.backAllowed, false);
  });
t('E-1 an address with 2026 dates opens without them', ON, async (p) => {
  await p.open({ hash: '#search?from=2026-07-06&to=2026-07-10' });
  assert.deepEqual(await p.searchDates(), ['', '']); assert.deepEqual(await p.filterTags(), []);
});
t('E-1 nothing changes for a 2027 address', ON, async (p) => {
  await p.open({ hash: `#search?from=${A}&to=${B}` }); assert.deepEqual(await p.searchDates(), [A, B]);
});

// ---------------- E-2 ----------------
t('E-2 cards and the camp page: last summer\'s hours, care and meals say so; 2027 hours and ages never', { ...ON, campPatch: { [sealth.id]: { before_after_care: 'Yes' } } }, async (p) => {
  assert.equal((await p.card(sealth)).meta, 'Overnight · Vashon Island · Ages 6–18 · Last summer (2026): 8:30am–3:30pm');
  assert.equal((await p.card(program, umbrella)).meta, 'Shoreline · Ages 4–6 · 9am–12pm', '2027 hours');
  await p.openCamp(sealth); assert.equal((await p.campPage()).hours, '8:30am–3:30pm');
  assert.deepEqual(await p.lastSummerLines(), { hours: 'Last summer (2026)', care: 'Last summer (2026)', meals: 'Last summer (2026)' });
  await p.openCamp(stem); assert.equal((await p.lastSummerLines()).hours, null, '2027 hours: no label');
});
t('E-2 My calendar: last summer\'s hours say so', ON, async (p) => {
  await p.newFamily(sealth); await p.open({ ready: false, hash: '#calendar' }); await p.untilCalendarSays(/Sealth/);
  assert.match((await p.entryCards()).find((x) => /Sealth/.test(x)), /Last summer \(2026\): 8:30am–3:30pm/);
});
// P's answer 3: the Overlap check uses 2027 hours only. Arena: 2027 dates, hours only in its 2026 listing (1pm–4pm)
const ses = (id, label, hours, season) => ({ id, camp_season_id: season, start_date: A, end_date: B, label, age_min: null, age_max: null, hours });
const morningAnd = (arenaSeasonHours) => ({ seasons: 'on', dropSessions: 101, campPatch: { [arena.id]: { hours: '1pm–4pm' } },
  moreSeasons: { camp_sessions: [ses(901, 'Morning', '9am–12pm', 101), ses(960, 'Afternoon', null, 190)], camp_seasons: [{ id: 190, camp_id: arena.id, season_year: 2027, status: 'confirmed', hours: arenaSeasonHours, notes: 'Full 2027 schedule posted' }] } });
const maya = async (p) => { await p.newFamily(steve); await p.changeStored('user_schedules', { custom_dates: '2027-08-02|2027-08-06' }); await p.open({ ready: false, hash: '' }); await p.campsReady(); await p.familyLoaded(); };
t('Overlap: a camp\'s 2026-only hours are unknown for the check, so a morning camp the same week is an overlap', morningAnd(null), async (p) => {
  await maya(p); await p.openCamp(stem); await p.addSessionNumber(0); await p.openCamp(arena); assert.match(await p.addSessionNumber(0), /Added/);
  assert.match(await p.overlapText(), /Arena Sports Flag Football/);
  assert.match((await p.entryCards()).find((x) => /Flag Football/.test(x)), /Last summer \(2026\): 1pm–4pm/);
});
t('Overlap: nothing changes when the afternoon hours are 2027 hours', morningAnd('1pm–4pm'), async (p) => {
  await maya(p); await p.openCamp(stem); await p.addSessionNumber(0); await p.openCamp(arena); assert.match(await p.addSessionNumber(0), /Added/);
  assert.equal(await p.overlapText(), null);
});

// ---------------- E-3 ----------------
t('E-3 "2027 dates not yet on PopCamps": card, camp page, heading, empty 2027 search', ON, async (p) => {
  assert.equal((await p.card(arena)).dates, '2027 dates not yet on PopCamps');
  await p.openCamp(arena); assert.equal((await p.campPage()).season, '2027 dates not yet on PopCamps');
  await p.search({ start: A, end: B }); assert.match((await p.resultGroups()).heading, /^2027 dates not yet on PopCamps \(\d+\)$/);
  await p.filters({ name: 'zzzz' }); assert.match(await p.noResults(), /^Most camps' 2027 dates are not yet on PopCamps\. We're adding them as they're announced\./);
});
t('E-3 the "posted" texts stay', ON, async (p) => {
  await p.openCamp(orkila); assert.equal((await p.campPage()).more, 'More 2027 dates not yet posted');
});
