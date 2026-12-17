// What the redesign adds (A3 "Light & airy"), in plain actions only (page.mjs knows the elements). The 2027 rows are the
// fixtures of seasons.sample.json; without them the site must work from today's listing data.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, arena, noDates, umbrella, program } = CAMP, { stem, orkila, sealth, review, notRunning } = SAMPLE;
const ON = { seasons: 'on' }, J5 = '2027-07-05', J9 = '2027-07-09';
const summer = (from = '2027-06-07', to = '2027-08-30') => { const out = []; for (let d = new Date(from + 'T12:00:00Z'); d <= new Date(to + 'T12:00:00Z'); d = new Date(+d + 7 * 864e5)) out.push(d.toISOString().slice(0, 10)); return out; };

// ---------------- buddies ----------------
t('buddies: 12 to choose from; the one picked is stored and shown everywhere the child appears, also after a reload', {}, async (p) => {
  await p.signUp(); await p.untilOpen('add child');
  assert.deepEqual(await p.buddyChoices(), ['cat', 'frog', 'giraffe', 'bear', 'bunny', 'fish', 'bird', 'owl', 'turtle', 'pony', 'penguin', 'dog']);
  await p.addChild('Maya', '8', { buddy: 'owl' }); await p.addChild('Leo', '6', { buddy: 'penguin' });
  assert.deepEqual((await p.stored('user_children')).map((c) => c.emoji), ['owl', 'penguin']);
  await p.openCamp(steve); assert.match(await p.addToCalendar('Maya', J5, J9), /Added/); await p.openCamp(steve); assert.match(await p.addToCalendar('Leo', J5, J9), /Added/);
  const everywhere = async () => {
    assert.deepEqual(await p.buddiesOn('tabs'), ['owl', 'penguin']); assert.deepEqual(await p.buddiesOn('family'), ['owl', 'penguin']);
    await p.selectChild('Leo'); assert.deepEqual(await p.buddiesOn('summary'), ['penguin']);
    await p.openEntry('Leo', steve, J5); assert.deepEqual(await p.buddiesOn('entry'), ['penguin']); await p.closeEntry();
    await p.showAllKids(); assert.deepEqual(await p.buddiesOn('summary'), ['owl', 'penguin']); assert.deepEqual(await p.buddiesOn('cards'), ['owl', 'penguin']);
    await p.openCamp(steve); await p.tapAddToCalendar(); await p.untilOpen('add camp'); assert.deepEqual(await p.buddiesOn('which child'), ['owl', 'penguin']); await p.closeForm('add camp');
  };
  await everywhere(); await p.reload(); await p.calendarIs({ Maya: [`${steve.name} ${J5}|${J9}`], Leo: [`${steve.name} ${J5}|${J9}`] }); await everywhere();
});
t('buddies: a later child starts with one nobody has; it can be changed on the family page; a failed change keeps the old one', {}, async (p) => {
  await p.newFamily(); await p.addChild('Leo', '6'); const [a, b] = (await p.stored('user_children')).map((c) => c.emoji); assert.notEqual(a, b);
  await p.cfg({ fail: { 'user_children.update': 1 } }); await p.editChild('Leo', { buddy: 'fish' }, { fails: true }); await p.message(/That wasn't saved/); await p.closeForm('edit child'); assert.deepEqual(await p.buddiesOn('family'), [a, b]);
  await p.editChild('Leo', { buddy: 'fish' }); assert.deepEqual(await p.buddiesOn('family'), [a, 'fish']); assert.equal((await p.stored('user_children'))[1].emoji, 'fish');
});
t('buddies: children stored with an old emoji, or none, get the default buddy', {}, async (p) => {
  await p.newFamily();
  for (const old of ['🧒', null, 'constructor']) { await p.changeStored('user_children', { emoji: old }); await p.reload(); await p.calendarIs({ Maya: [`${steve.name} ${J5}|${J9}`] }); assert.deepEqual(await p.buddiesOn('tabs'), ['cat']); }
});

// ---------------- which child ----------------
t('which child: with several children the sheet lists all of them, marks one, and the button names that child', {}, async (p) => {
  await p.newFamily(); await p.addChild('Leo', '6'); await p.openCamp(arena); await p.tapAddToCalendar(); await p.untilOpen('add camp');
  assert.deepEqual((await p.childOptions()).map((o) => /Maya|Leo/.exec(o.text)[0]), ['Maya', 'Leo']);
  await p.chooseChild('Maya'); assert.deepEqual(await p.chosenChild(), ['Maya', "Add to Maya’s calendar"]); await p.chooseChild('Leo'); assert.deepEqual(await p.chosenChild(), ['Leo', "Add to Leo’s calendar"]);
  assert.match(await p.addToCalendar('Leo', J5, J9), /Added to Leo's calendar/); await p.calendarIs({ Maya: [`${steve.name} ${J5}|${J9}`], Leo: [`${arena.name} ${J5}|${J9}`] });
});
t('which child: "+ Add a child" in the sheet adds the child and comes back to the same camp', {}, async (p) => {
  await p.newFamily(); await p.addChild('Leo', '6'); await p.openCamp(arena); await p.tapAddToCalendar(); await p.addChildFromSheet('Ava', '10'); await p.untilOpen('add camp');
  assert.equal((await p.childOptions()).length, 3); assert.equal((await p.chosenChild())[0], 'Ava'); assert.match(await p.addToCalendar('Ava', J5, J9), /Added to Ava's calendar/);
});
t('which child: with 2027 sessions, a tap on a session fills the dates', ON, async (p) => {
  await p.newFamily(); await p.openCamp(stem); await p.tapAddToCalendar(); await p.untilOpen('add camp');
  assert.deepEqual(await p.sessionChoices(), ['2027-06-21', '2027-06-28', '2027-07-05', '2027-07-12', '2027-07-19', '2027-08-02']);
  assert.match(await p.addSession('2027-07-19'), /Added/); assert.deepEqual((await p.stored('user_schedules')).map((r) => r.custom_dates).sort()[1], '2027-07-19|2027-07-23');
});

// ---------------- date sheet ----------------
t('dates: the sheet closes on a tap and fills the field; picking a start sets the end; the end opens on the start month with earlier days greyed out', {}, async (p) => {
  await p.goHome(); await p.pickDate('search-start', '2027-08-16'); assert.deepEqual(await p.searchDates(), ['2027-08-16', '2027-08-17'], 'the end is set to the next day');
  await p.openDate('search-end'); const s = await p.dateSheet(); assert.equal(s.month, '2027-08'); assert.deepEqual(s.disabled, Array.from({ length: 15 }, (_, i) => `2027-08-${String(i + 1).padStart(2, '0')}`)); assert.equal(s.backAllowed, false);
  await p.pickDate('search-end', '2027-09-03'); assert.deepEqual(await p.searchDates(), ['2027-08-16', '2027-09-03']);
  await p.pickDate('search-start', '2027-07-05'); assert.deepEqual(await p.searchDates(), ['2027-07-05', '2027-09-03'], 'a later end stays');
  await p.pickDate('search-start', '2027-10-01'); assert.deepEqual(await p.searchDates(), ['2027-10-01', '2027-10-02'], 'an earlier end moves');
});
t('dates: ✕ and a tap outside change nothing; a date can be cleared', {}, async (p) => {
  await p.goHome(); await p.pickDate('search-start', J5);
  for (const how of ['close', 'outside']) { await p.openDate('search-start'); await p.leaveDateSheet(how); assert.deepEqual(await p.searchDates(), [J5, '2027-07-06']); }
  await p.clearDate('search-start'); await p.clearDate('search-end'); assert.deepEqual(await p.searchDates(), ['', '']);
});
for (const width of [320, 390, 768, 1280]) t(`dates: the sheet is never wider than the screen (${width} wide), in every place it opens`, {}, async (p) => {
  await p.newFamily(); await p.resize(width, 844);
  const fits = async (field) => { await p.openDate(field); const b = await p.dateSheet(); assert.ok(b.left >= 0 && b.right <= width && b.top >= 0 && b.bottom <= 844 && b.pageWidth <= width, JSON.stringify(b)); await p.leaveDateSheet('close'); };
  await p.goHome(); await fits('search-start'); await fits('search-end');
  await p.openCamp(arena); await p.tapAddToCalendar(); await p.untilOpen('add camp'); await fits('add-start'); await p.closeForm('add camp');
  await p.openEntry('Maya', steve, J5); await fits('popup-end'); await p.closeEntry();
});

// ---------------- summer bar and 2027 dates ----------------
t('summer bar: the weeks of the camp are on, the others off; 13 weeks (from Jun 7, Session 20), under Jun, Jul, Aug', ON, async (p) => {
  const c = await p.card(stem); assert.equal(c.dates, 'Jun 21 – Aug 6, 2027'); assert.deepEqual(c.months, ['Jun', 'Jul', 'Aug']); assert.deepEqual(c.weeks, summer());
  assert.deepEqual(c.on, ['2027-06-21', '2027-06-28', '2027-07-05', '2027-07-12', '2027-07-19', '2027-08-02']);
});
t('summer bar: a Sunday-to-Friday overnight session is one week; the bar grows for a camp that runs into September', ON, async (p) => {
  assert.deepEqual((await p.card(orkila)).on, ['2027-07-05', '2027-07-12']);
  const c = await p.card(sealth); assert.deepEqual([c.months, c.on, c.weeks], [['Jun', 'Jul', 'Aug', 'Sep'], ['2027-08-30', '2027-09-06'], summer('2027-06-07', '2027-09-06')]);
});
t('summer bar: My Calendar shows the planned weeks', {}, async (p) => { await p.newFamily(); await p.go('calendar'); assert.deepEqual(await p.summary(), { line: '1 of 13 weeks planned · 0 of 1 camp registered', on: ['2027-07-05'] }); });
t('"2027 dates not yet on PopCamps" (Session 38, E-3; before: "not yet posted"): no 2027 dates, dates waiting for review, or another year; and no bar; "Not running in 2027"', ON, async (p) => {
  for (const c of [arena, review, noDates]) { const x = await p.card(c); assert.deepEqual([x.dates, x.on, x.weeks], ['2027 dates not yet on PopCamps', [], []], c.name); }
  assert.equal((await p.card(notRunning)).dates, 'Not running in 2027'); assert.equal((await p.card(arena)).reg, 'Registration opens Feb 1, 2099');
  await p.openCamp(arena); const page = await p.campPage(); assert.equal(page.season, '2027 dates not yet on PopCamps'); assert.equal(page.checked, null, 'no "dates checked" without dates');
});
for (const [how, cfg] of [['empty', {}], ['not allowed to be read', { seasons: 'denied' }], ['failing', { seasons: 'on', fail: { 'camp_sessions.select': 'network' } }]]) t(`without readable 2027 tables (${how}) the site works from the listing: every card "2027 dates not yet on PopCamps", listing ages, and hours labelled as last summer's (Session 38)`, cfg, async (p) => {
  const c = await p.card(stem); assert.deepEqual([c.dates, c.meta], ['2027 dates not yet on PopCamps', 'Issaquah · Ages 6–12']); assert.equal((await p.card(program, umbrella)).meta, 'Shoreline · Ages 4–6 · Last summer (2026): 9am–Noon');
  await p.openCamp(stem); assert.equal((await p.campPage()).season, '2027 dates not yet on PopCamps');
});
t('2027 ages replace the listing ages, on the card, the camp page and in the age filter; without 2027 ages the listing ages stay', ON, async (p) => {
  assert.equal((await p.card(stem)).meta, 'Issaquah · Ages 3½–11 · 9am–3pm'); await p.openCamp(stem); assert.equal((await p.campPage()).ages, '3½–11');
  assert.match((await p.card(steve)).meta, /Ages 4–12/);
  const has = async (age, camp) => { await p.search({ age }); const r = await p.resultIds(); return r.includes(String(camp.id)); };
  assert.deepEqual([await has('5', stem), await has('12', stem), await has('17', orkila), await has('7', orkila)], [true, false, true, false]);
});
t('hours: shown only when known; never "not posted" or "See website" on a card; "Not posted yet" on the camp page', ON, async (p) => {
  assert.equal((await p.card(steve)).meta, 'Seattle · Ages 4–12'); assert.equal((await p.card(orkila)).meta, 'Overnight · Orcas Island · Ages 8 and up');
  for (const m of await p.allCardTexts()) assert.doesNotMatch(m, /see website|not posted yet|hours/i);
  await p.openCamp(steve); assert.equal((await p.campPage()).hours, 'Not posted yet'); await p.openCamp(stem); assert.equal((await p.campPage()).hours, '9am–3pm');
  assert.doesNotMatch((await p.card(umbrella)).meta, /am|pm/, 'one program\'s hours are not the provider\'s');
});
t('camp page: sessions, the week without camp, and the day the dates were checked (Pacific time)', ON, async (p) => {
  await p.openCamp(stem); const c = await p.campPage();
  assert.equal(c.season, 'Jun 21 – Aug 6 · 6 sessions'); assert.equal(c.gaps, 'No camp the week of Jul 26'); assert.match(c.checked, /^Dates checked Nov 30, 2026 on the camp's website\./); assert.equal(c.sessions.length, 7); assert.match(c.sessions[5], /Jul 26–30.*No camp this week/); assert.equal(c.more, null);
  await p.openCamp(orkila); assert.equal((await p.campPage()).more, 'More 2027 dates not yet posted'); await p.openCamp(steve); const s = await p.campPage(); assert.equal(s.season, 'Jun 28 – Aug 27 · join any week'); assert.equal(s.more, null);
});
t('providers: "See all 3 programs →", never the word "Umbrella"; a program found by city opens, with the way to all programs', ON, async (p) => {
  assert.equal((await p.card(umbrella)).multi, 'See all 3 programs →'); for (const m of await p.allCardTexts()) assert.doesNotMatch(m, /umbrella/i);
  await p.search({ city: 'Shoreline' }); assert.ok((await p.resultIds()).includes(String(program.id))); await p.openResult(program); assert.equal(await p.campName(), program.name);
});
t('"New 2027 dates this week": only camps whose dates changed in the last 7 days; "See all" shows just those, removable', ON, async (p) => {
  await p.goHome(); assert.deepEqual((await p.homeIds()).sort(), [String(umbrella.id), String(stem.id)].sort()); await p.seeAll(); assert.deepEqual((await p.resultIds()).sort(), [String(umbrella.id), String(stem.id)].sort());
  await p.removeTag('New 2027 dates'); assert.ok((await p.resultIds()).length > 10);
});

// ---------------- filters and search ----------------
t('filters: type, city, name, options and dates each narrow the results; the count, the chips and "Clear all" follow', ON, async (p) => {
  await p.search({}); const all = await p.resultIds(); assert.equal(all.length, 17);
  const only = async (set, check) => { await p.filters(set); const got = await p.resultIds(); assert.ok(got.length > 0 && got.length < all.length, `${JSON.stringify(set)}: ${got.length}`); assert.deepEqual(got.slice().sort(), all.filter((id) => check(p.sample(id))).sort(), JSON.stringify(set)); assert.equal(await p.resultCount(), got.length); await p.clearFilters(); assert.deepEqual(await p.resultIds(), all); };
  await only({ type: 'STEM' }, (c) => /STEM/.test(c.camp_type)); await only({ type: 'Outdoor' }, (c) => /Outdoor/.test(c.camp_type));
  await only({ city: 'Redmond, WA' }, (c) => c.city_state === 'Redmond, WA'); await only({ name: 'soccer' }, (c) => /soccer/i.test(c.camp_name));
  await only({ meals: true }, (c) => c.meals_available === 'Yes'); await only({ overnight: true }, (c) => c.overnight_camp === 'Yes');
  await p.filters({ type: 'STEM', overnight: true }); assert.deepEqual(await p.resultIds(), []); assert.deepEqual([await p.filterTags(), await p.filterCount()], [['STEM', 'Overnight'], '2']);
  await p.removeTag('Overnight'); assert.equal((await p.resultIds()).length, 2); await p.clearFilters(); assert.deepEqual(await p.filterTags(), []);
});
t('date search: 2027 sessions are found by their real dates; nothing found at all gives the 2027 message', ON, async (p) => {
  await p.search({ start: '2027-07-05', end: '2027-07-09' }); assert.deepEqual((await p.resultGroups()).dated.sort(), [steve, orkila, stem, umbrella].map((c) => String(c.id)).sort());
  await p.search({ start: '2027-07-27', end: '2027-07-28' }); assert.deepEqual((await p.resultGroups()).dated, [String(steve.id)], 'a break week of the STEM camp');
  await p.search({ start: '2027-11-01', end: '2027-11-05' }); assert.deepEqual((await p.resultGroups()).dated, []); assert.equal(await p.noResults(), null, 'the camps without 2027 dates are still listed');
  await p.filters({ name: 'zzzz' }); assert.match(await p.noResults(), /Most camps' 2027 dates are not yet on PopCamps/); // Session 38 (E-3)
});
t('soonest start first; camps without 2027 dates after them; home and filter dates are one', ON, async (p) => {
  await p.search({}); const ids = await p.resultIds(); assert.deepEqual(ids.slice(0, 5), [stem, steve, orkila, umbrella, sealth].map((c) => String(c.id)));
  await p.search({ start: J5, end: J9 }); assert.deepEqual(await p.filterDates(), [J5, J9]); assert.equal((await p.summaryPill()), 'All of Washington · Any age|Jul 5 – 9, 2027');
});

// ---------------- calendar ----------------
t('All kids: a shared camp is one card with both names; a child without a camp that week is named in a gap row', {}, async (p) => {
  await p.newFamily(); await p.addChild('Leo', '6'); await p.addChild('Ava', '10'); await p.openCamp(steve); await p.addToCalendar('Leo', J5, J9); await p.showAllKids();
  assert.deepEqual(await p.allKidsCards(), [['Maya', 'Leo']]); assert.deepEqual(await p.kidGaps(), [['Ava']]);
  await p.openSharedEntry('Leo'); assert.deepEqual(await p.buddiesOn('entry'), [(await p.stored('user_children'))[1].emoji]);
});
t('one Save stores everything that changed in the entry sheet, in one step', {}, async (p) => {
  await p.newFamily(); assert.equal(await p.changeEntry('Maya', steve, J5, { start: '2027-07-06', end: J9, note: 'bus', registered: true }), 'Changes saved');
  const [r] = await p.stored('user_schedules'); assert.deepEqual([r.custom_dates, r.notes, r.registered], ['2027-07-06|2027-07-09', 'bus', true]);
});
t('the calendar never loses the week list: every summer week is its own row (Session 20), and "Find camps" in an empty week searches that week', {}, async (p) => {
  await p.newFamily(); await p.go('calendar'); const w = await p.weeks(); assert.deepEqual([w[0], w[w.length - 1], w.length], ['Jun 7', 'Aug 30', 13]);
  assert.equal(Object.keys(await p.openWeeks()).length, 12); assert.deepEqual(await p.findCampInWeek('2027-07-12'), ['2027-07-12', '2027-07-16']);
});
t('saved camps: listed in My Calendar with their number; the heart takes them off', {}, async (p) => {
  await p.newFamily(); await p.openCamp(arena); await p.tapHeart(); await p.message(/Saved/); assert.deepEqual(await p.savedCamps(), [arena.name]); assert.equal(await p.savedTab(), 'Saved camps (1)'); await p.unsave(arena); assert.deepEqual(await p.savedCamps(), []);
});

// ---------------- look and access ----------------
const PLACES = ['home', 'results', 'filters', 'camp', 'provider', 'calendar', 'all kids', 'entry', 'family', 'add child', 'saved', 'portal', 'privacy', 'sign up'];
t('no emoji or old pictures on any page; nothing wider than the screen (320 and 390 wide)', ON, async (p) => {
  await p.newFamily(); await p.addChild('Leo', '6'); await p.openCamp(steve); await p.addToCalendar('Leo', J5, J9);
  for (const width of [320, 390]) for (const place of PLACES) { await p.resize(width, 844); await p.visit(place); const x = await p.screen(); assert.doesNotMatch(x.text, /[\p{Emoji_Presentation}♥♡⚠✏☀]/u, place); assert.ok(x.width <= width, `${place} is ${x.width} wide on ${width}`); }
});
t('every button, link and field has a name and is at least 44 px high (text links in a sentence excepted); text contrast is at least 4.5', ON, async (p) => {
  await p.newFamily(); await p.addChild('Leo', '6'); await p.openCamp(steve); await p.addToCalendar('Leo', J5, J9);
  for (const place of PLACES) { await p.visit(place); const x = await p.access(); assert.deepEqual(x.unnamed, [], `${place}: no name`); assert.deepEqual(x.small, [], `${place}: too small`); assert.deepEqual(x.faint, [], `${place}: contrast`); }
});
test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./redesign.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
