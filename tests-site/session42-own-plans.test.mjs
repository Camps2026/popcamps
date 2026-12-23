// Session 42 (Dec 23, 2026): own plans in My calendar ("Staying with Grandma"): not camps, in their own table (user_own_plans).
// Every place where the calendar takes an entry for a camp: the week list, All kids, the entry window, Overlap, the calendar
// file, the counts, the signed-out view, a log-out in another tab, a sign-in that ended, "Clear my data", removing a child.
// P's decisions: two own plans are never an overlap; a plan on the weekend only leaves its week open.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP, EMAIL } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, arena } = CAMP, J5 = '2027-07-05', J9 = '2027-07-09', J10 = '2027-07-10', J11 = '2027-07-11', J12 = '2027-07-12', J16 = '2027-07-16';
const GRANDMA = { title: 'Staying with Grandma', start: J12, end: J16 }, RETRY = /^That wasn't saved\. Please check your connection/, STEVE = "Steve & Kate's Camp | Mon–Fri · Jul 5–9";
const ENDED = /^You’ve been logged out, so nothing was changed\. Log in and try again\.$/;
const two = async (p) => { await p.newFamily(); await p.addChild('Leo', '5'); };   // Maya has Steve & Kate's on Jul 5–9; Leo's calendar is open
const planned = async (p) => { await p.newFamily(); await p.plans.add(GRANDMA); };

// ---- The form ----
t('add a plan: stored, on the calendar, "Added to Maya’s calendar", the keyboard on its card; still there after a reload', {}, async (p) => {
  await p.newFamily(); assert.equal(await p.plans.button(), '+ Add my own plan');
  assert.equal(await p.plans.add({ ...GRANDMA, note: 'Pack boots' }), 'Added to Maya’s calendar'); assert.equal(await p.focused(), 'calendar-entry');
  assert.deepEqual(await p.plans.stored(), [['Staying with Grandma', J12, J16, 'Pack boots']]);
  const want = { 'Jul 5–9': [STEVE], 'Jul 12–16': ['Staying with Grandma | Mon–Fri · Jul 12–16'] };
  assert.deepEqual(await p.plans.weeks(), want); await p.reload(); await p.untilCalendarSays(/Grandma/); assert.deepEqual(await p.plans.weeks(), want);
  assert.equal((await p.stored('user_schedules')).length, 1, 'the camps are untouched');
});
t('an empty calendar offers it too, under "Find camps"', {}, async (p) => {
  await p.signUp(); await p.untilOpen('add child'); await p.addChild('Maya', '8'); await p.go('calendar'); assert.equal(await p.plans.button(), '+ Add my own plan');
  await p.plans.add(GRANDMA); assert.equal(await p.plans.fine(), false, 'no line about "Registered" without a camp'); assert.match(await p.calendarText(), /1 of 13 weeks planned(?! ·)/);
});
t('what is missing is said in the form, marked, and gets the keyboard; nothing is stored', {}, async (p) => {
  await two(p); await p.plans.open(); assert.deepEqual(await p.plans.children(), ['Maya', 'Leo ✓'], 'the open child is chosen'); await p.plans.tapChild('Leo');
  assert.deepEqual(await p.plans.refused(), { says: 'Please enter a title.', marked: ['own-plan-title', 'own-plan-start-open', 'own-plan-end-open'], focus: 'own-plan-title' });
  await p.plans.fill({ title: '   ' }); assert.equal((await p.plans.refused()).says, 'Please enter a title.', 'spaces are no title');
  await p.plans.fill({ title: 'Trip' }); assert.deepEqual(await p.plans.refused(), { says: 'Please choose at least one child.', marked: ['own-plan-start-open', 'own-plan-end-open'], focus: 'own-plan-child' });
  await p.plans.tapChild('Leo'); assert.equal((await p.plans.refused()).says, 'Please choose a start and an end date.');
  await p.plans.fill({ start: J12 }); assert.deepEqual(await p.plans.stored(), []);
  assert.equal(await p.plans.save(), 'Added to Leo’s calendar'); assert.deepEqual(await p.plans.stored(), [['Trip', J12, '2027-07-13', null]], 'a start alone gives the next day as the end, as for camps');
});
t('several children: one row each; the same plan twice for a child is refused, naming the child', {}, async (p) => {
  await two(p); await p.showAllKids(); await p.plans.open(); assert.deepEqual(await p.plans.children(), ['Maya ✓', 'Leo ✓'], 'from All kids: everyone');
  await p.plans.fill({ title: 'Lake trip', start: J12, end: J16 }); assert.equal(await p.plans.save(), 'Added to Maya and Leo’s calendar');
  const rows = await p.stored('user_own_plans'); assert.equal(rows.length, 2); assert.equal(new Set(rows.map((r) => r.child_id)).size, 2);
  await p.selectChild('Leo'); await p.plans.open(); await p.plans.fill({ title: 'lake TRIP', start: J12, end: J16 }); assert.equal((await p.plans.refused()).says, 'Already on Leo’s calendar for Jul 12–16.'); assert.equal((await p.plans.stored()).length, 2);
});
t('a plan for the other child opens that child’s calendar', {}, async (p) => {
  await two(p); await p.plans.open(); await p.plans.tapChild('Leo'); await p.plans.tapChild('Maya'); await p.plans.fill(GRANDMA); assert.equal(await p.plans.save(), 'Added to Maya’s calendar'); assert.deepEqual(Object.keys(await p.plans.weeks()), ['Jul 5–9', 'Jul 12–16']);
});
t('a double tap adds it once; while it is saved, Add, Cancel and ✕ can’t be pressed and Escape does nothing', { latency: 400 }, async (p) => {
  await p.newFamily(); await p.plans.open(); await p.plans.fill(GRANDMA); await p.plans.tapSave(); await p.sleep(60); assert.deepEqual(await p.plans.busy(), [true, true, true]);
  await p.escape(); assert.equal(await p.plans.isOpen(), true); await p.message(/Added/); assert.equal((await p.plans.stored()).length, 1);
  await p.plans.open(); await p.plans.fill({ title: 'Trip', start: J5, end: J9 }); await p.plans.doubleTap(); await p.sleep(500); assert.equal((await p.plans.stored()).length, 2);
});
t('closing the form asks first only when something was filled in', {}, async (p) => {
  await p.newFamily(); await p.plans.open(); await p.plans.cancel(); assert.equal(await p.plans.isOpen(), false);
  for (const close of [() => p.plans.cancel(), () => p.escape(), () => p.tapOutside(), () => p.phoneBack()]) {
    await p.plans.open(); await p.plans.fill({ title: 'Trip' }); await close(); await p.sleep(60); assert.match(await p.plans.discardText(), /^Discard your changes\?This plan hasn’t been saved\./); await p.keepEditing(); assert.equal(await p.plans.isOpen(), true);
    await close(); await p.sleep(60); await p.plans.discard(); assert.equal(await p.plans.isOpen(), false);
  }
  assert.deepEqual(await p.plans.stored(), []);
});

// ---- The week list and the counts ----
t('one day, three weeks, over a weekend, after the summer, and the order among camps', {}, async (p) => {
  await p.newFamily();
  await p.plans.add({ title: 'Dentist', start: J5, end: J5 }); await p.plans.add({ title: 'Away', start: '2027-07-17', end: '2027-08-06' }); await p.plans.add({ title: 'Fair', start: '2027-09-13', end: '2027-09-14' });
  assert.deepEqual(await p.plans.weeks(), { 'Jul 5–9': ['Dentist | Mon · Jul 5 | overlap', `${STEVE} | overlap`], 'Jul 19–23': ['Away | Mon–Fri · Jul 17 – Aug 6 · Week 1 of 3'], 'Jul 26–30': ['Away | Mon–Fri · Jul 17 – Aug 6 · Week 2 of 3'], 'Aug 2–6': ['Away | Mon–Fri · Jul 17 – Aug 6 · Week 3 of 3'], 'Sep 13–17': ['Fair | Mon–Tue · Sep 13–14'] });
});
t('a plan on the weekend only shows in its week, but the week stays open and isn’t counted', {}, async (p) => {
  await p.newFamily(); await p.plans.add({ title: 'Camping', start: '2027-07-17', end: '2027-07-18' }); await p.plans.add({ title: 'Birthday', start: J11, end: J11 });
  assert.deepEqual(await p.plans.weeks(), { 'Jul 5–9': [STEVE, 'Birthday | Sun · Jul 11'], 'Jul 12–16': ['Camping | Sat–Sun · Jul 17–18', 'Open week'] });
  assert.equal((await p.summary()).line, '1 of 13 weeks planned · 0 of 1 camp registered'); assert.deepEqual(await p.findCampInWeek(J12), [J12, J16]);
});
t('counts: a plan fills its week; "camps registered" and My family’s "camps planned" are about camps only', {}, async (p) => {
  await planned(p); assert.deepEqual(await p.summary(), { line: '2 of 13 weeks planned · 0 of 1 camp registered', on: [J5, J12] }); assert.equal(await p.plans.fine(), true);
  await p.go('profile'); assert.match(await p.profileText(), /1 camp planned/);
});

// ---- The block, All kids ----
t('the block: neutral gray, "My own plan", no link; a note shows', {}, async (p) => {
  await p.newFamily(); await p.plans.add({ ...GRANDMA, note: 'Pack boots' }); assert.deepEqual(await p.plans.looks(), [{ bg: 'rgb(229, 234, 231)', pill: 'My own plan', links: 0, kids: [] }]); assert.match((await p.entryCards())[1], /Note: Pack boots/);
});
t('All kids: one block for a shared plan, "Whose plan?", and a change for one child splits it', {}, async (p) => {
  await two(p); await p.showAllKids(); await p.plans.add({ title: 'Lake trip', start: J12, end: J16 });
  assert.deepEqual((await p.plans.looks()).map((x) => x.kids), [['Maya', 'Leo']]); assert.deepEqual(await p.kidGaps(), [['Leo']], 'only the camp week has a gap, for Leo');
  await p.plans.openEntry('Lake trip'); assert.deepEqual(await p.plans.chooser(), { title: 'Whose plan?', kids: ['Maya', 'Leo'] }); await p.plans.choose('Leo'); assert.equal((await p.plans.window()).who, 'For Leo');
  await p.plans.fill({ title: 'Lake trip with Ben' }); assert.equal(await p.plans.save(), 'Title saved'); assert.deepEqual((await p.plans.looks()).map((x) => x.kids), [['Maya'], ['Leo']]);
});
t('All kids: a plan for Leo closes his gap; a weekend plan doesn’t; a camp still asks "Whose camp?"', {}, async (p) => {
  await two(p); await p.plans.add({ title: 'Zoo', start: J10, end: J11 }); await p.showAllKids(); assert.deepEqual(await p.kidGaps(), [['Leo']]);
  await p.selectChild('Leo'); await p.plans.add({ title: 'Grandpa', start: J5, end: J9 }); await p.showAllKids(); assert.deepEqual(await p.kidGaps(), []);
  await p.openCamp(steve); await p.addToCalendar('Leo', J5, J9); await p.showAllKids(); await p.plans.openEntry(steve.name); assert.equal((await p.plans.chooser()).title, 'Whose camp?');
});

// ---- Its window ----
t('the window: title, dates, note, Save, Remove and the calendar file; nothing about registering or a camp page', {}, async (p) => {
  await planned(p); await p.plans.openEntry(GRANDMA.title);
  assert.deepEqual(await p.plans.window(), { heading: GRANDMA.title, who: 'For Maya', title: GRANDMA.title, start: J12, end: J16, note: '', overlap: null, buttons: ['Save', 'Remove from calendar', 'Add to Google / Apple Calendar'], campThings: false });
  await p.plans.tapSave(); await p.sleep(80); assert.equal(await p.plans.isOpen(), false, 'nothing changed: it just closes');
});
t('changing it: title, dates (moving the start keeps the length), note; stored; an emptied note is no note', {}, async (p) => {
  await planned(p); assert.equal(await p.plans.edit(GRANDMA.title, { start: '2027-07-19' }), 'Dates updated'); assert.equal(await p.focused(), 'calendar-entry'); assert.deepEqual(await p.plans.stored(), [[GRANDMA.title, '2027-07-19', '2027-07-23', null]]);
  assert.equal(await p.plans.edit(GRANDMA.title, { title: 'Grandpa', note: 'Hat' }), 'Changes saved'); assert.deepEqual(await p.plans.stored(), [['Grandpa', '2027-07-19', '2027-07-23', 'Hat']]);
  assert.equal(await p.plans.edit('Grandpa', { note: '' }), 'Note saved'); assert.equal((await p.plans.stored())[0][3], null);
  await p.plans.openEntry('Grandpa'); await p.plans.fill({ title: '' }); assert.equal((await p.plans.refused()).says, 'Please enter a title.');
});
t('unsaved changes ask "Discard your changes?"; Discard stores nothing', {}, async (p) => {
  await planned(p); await p.plans.openEntry(GRANDMA.title); await p.plans.fill({ note: 'x' }); await p.plans.close(); assert.match(await p.plans.discardText(), /Your changes to this plan haven’t been saved\./);
  await p.keepEditing(); await p.escape(); await p.plans.discard(); assert.equal(await p.plans.isOpen(), false); assert.equal((await p.plans.stored())[0][3], null);
  await p.openEntry('Maya', steve, J5); await p.typeNote('y'); await p.tapClose(); assert.match(await p.plans.discardText(), /dates, note or “Registered” haven’t been saved/, 'a camp’s words are as before');
});
t('"Removed · Undo": Undo puts it back with its note; without Undo it is gone', {}, async (p) => {
  await p.newFamily(); await p.plans.add({ ...GRANDMA, note: 'Boots' }); assert.equal(await p.plans.remove(GRANDMA.title), 'Removed · Undo'); assert.equal(await p.focused(), 'toast-undo'); assert.deepEqual(await p.plans.stored(), []);
  assert.equal(await p.undo(), 'Back on Maya’s calendar'); assert.equal(await p.focused(), 'calendar-entry'); assert.deepEqual(await p.plans.stored(), [[GRANDMA.title, J12, J16, 'Boots']]);
  assert.equal(await p.plans.edit(GRANDMA.title, { note: 'Hat' }), 'Note saved', 'it is the stored row again'); assert.equal(await p.plans.remove(GRANDMA.title), 'Removed · Undo'); await p.reload(); await p.calendarIs({ Maya: [`${steve.name} ${J5}|${J9}`] });
});
t('the calendar file: title, whole days, note, marked commas; no place or website', {}, async (p) => {
  await p.newFamily(); await p.plans.add({ ...GRANDMA, title: 'Grandma, then lake', note: 'Boots; hat' }); await p.plans.openEntry('Grandma, then lake'); const f = await p.plans.calendarFile();
  for (const x of ['SUMMARY:Grandma\\, then lake', 'DTSTART;VALUE=DATE:20270712', 'DTEND;VALUE=DATE:20270717', 'DESCRIPTION:Added via PopCamps\\nBoots\\; hat']) assert.ok(f.includes(`\r\n${x}\r\n`), x);
  assert.match(f, /\r\nUID:popcamps-[\w-]+@popcamps\.one\r\n/); assert.doesNotMatch(f, /LOCATION|URL:|undefined/);
});

// ---- Overlap ----
t('a camp during a plan is an overlap: both blocks, the note on top, and both windows', {}, async (p) => {
  await p.newFamily(); await p.plans.add({ title: 'Trip', start: '2027-07-08', end: J11 });
  assert.deepEqual((await p.plans.weeks())['Jul 5–9'], [`${STEVE} | overlap`, 'Trip | Thu–Sun · Jul 8–11 | overlap']);
  assert.equal(await p.overlapText(), 'Overlap, Jul 8–9: Steve & Kate\'s Camp and Trip.Tap either one to change dates or remove it.');
  await p.plans.openEntry('Trip'); assert.equal((await p.plans.window()).overlap, 'Overlap: Steve & Kate\'s Camp (Jul 5–9)'); await p.plans.close();
  await p.openEntry('Maya', steve, J5); assert.match(await p.popupOverlap(), /Overlap: Trip \(Jul 8–11\)/);
});
t('two own plans on the same days are never an overlap (P, Dec 23)', {}, async (p) => {
  await planned(p); await p.plans.add({ title: 'Swimming', start: J12, end: J16 }); assert.equal(await p.overlapText(), null);
  assert.deepEqual((await p.plans.weeks())['Jul 12–16'], ['Staying with Grandma | Mon–Fri · Jul 12–16', 'Swimming | Mon–Fri · Jul 12–16']); await p.plans.openEntry('Swimming'); assert.equal((await p.plans.window()).overlap, null);
});
t('two plans and a camp: the camp overlaps each, the plans not each other', {}, async (p) => {
  await p.newFamily(); await p.plans.add({ title: 'A', start: J5, end: J9 }); await p.plans.add({ title: 'B', start: J5, end: J9 }); assert.equal(await p.overlapText(), 'Overlap, Jul 5–9: A and Steve & Kate\'s Camp.Overlap, Jul 5–9: B and Steve & Kate\'s Camp.Tap either one to change dates or remove it.');
});
t('a trip that starts the day the camp ends, or ends the day it starts, is no overlap (as between camps)', {}, async (p) => {
  await p.newFamily(); await p.plans.add({ title: 'After', start: J9, end: J11 }); await p.plans.add({ title: 'Before', start: '2027-07-02', end: J5 }); assert.equal(await p.overlapText(), null);
});
t('a trip ending the day the camp starts is no overlap; another child’s plan neither', {}, async (p) => {
  await two(p); await p.plans.add({ title: 'Leo away', start: J5, end: J9 }); await p.selectChild('Maya'); await p.plans.add({ title: 'Trip', start: '2027-07-01', end: J5 }); assert.equal(await p.overlapText(), null); await p.showAllKids(); assert.equal(await p.overlapText(), null);
});
t('a camp that starts on Sunday, and a plan that Sunday: both blocks say so, each in its own week', {}, async (p) => {
  await p.newFamily(); await p.openCamp(arena); await p.addToCalendar('Maya', J11, J16); await p.plans.add({ title: 'Party', start: J11, end: J11 }); const w = await p.plans.weeks();
  assert.match(w['Jul 5–9'][1], /^Party .*overlap$/); assert.match(w['Jul 12–16'][0], /overlap$/);
});
t('two camps: the same words as before, also with a plan elsewhere', {}, async (p) => {
  await p.newFamily(); await p.openCamp(arena); await p.addToCalendar('Maya', J5, J9); await p.plans.add({ title: 'Trip', start: '2027-08-02', end: '2027-08-06' }); assert.match(await p.overlapText(), /Tap either camp to change dates or remove it\.$/);
});
t('a plan never stops a camp from being added, and the camp page’s button doesn’t know it', {}, async (p) => {
  await planned(p); await p.openCamp(arena); assert.match(await p.addToCalendar('Maya', J12, J16), /^Added to Maya's calendar$/); assert.match(await p.overlapText(), /Staying with Grandma/);
});

// ---- Signed out, other tabs, a sign-in that ended ----
t('signed out: no button, and the table is never asked for', {}, async (p) => { await p.go('calendar'); assert.equal(await p.plans.button(), null); await p.go('search'); await p.campsReady(); assert.deepEqual(await p.plans.asked(), []); });
t('no button on Saved camps, nor after "Log out"; the plan is gone from the page and back after logging in', {}, async (p) => {
  await planned(p); await p.openSaved(); assert.equal(await p.plans.button(), null); await p.logOut(); await p.go('calendar'); assert.equal(await p.plans.button(), null); assert.deepEqual(await p.wordsLeft('Grandma'), []);
  await p.logIn(); await p.go('calendar'); await p.untilCalendarSays(/Staying with Grandma/);
});
for (const told of [true, false]) t(`logged out in another tab (${told ? 'heard at once' : 'noticed when coming back'}) with a plan’s window open: nothing of it is left`, {}, async (p) => {
  await planned(p); await p.plans.openEntry(GRANDMA.title); await p.plans.fill({ note: 'Secret gate' }); await p.otherTab.logsOut({ told }); if (!told) await p.backOnThisTab();
  await p.message(/^You’ve been logged out\.$/); assert.equal(await p.plans.isOpen(), false); assert.deepEqual(await p.wordsLeft('Grandma', 'Secret gate', 'Maya', EMAIL), []); assert.equal(await p.plans.button(), null);
});
t('another parent logs in, in another tab: they never see the plan', {}, async (p) => {
  await p.owner.asP.invite('zoe@example.test'); await planned(p); await p.otherTab.logsIn('zoe@example.test'); await p.message(/now logged in as zoe/); await p.sleep(200); await p.go('calendar'); assert.deepEqual(await p.wordsLeft('Grandma'), []); assert.equal((await p.plans.stored()).length, 1);
});
const ENDS = {
  adding: async (p) => { await p.plans.open(); await p.plans.fill({ title: 'Trip', start: J5, end: J9 }); return () => p.plans.tapSave(); },
  changing: async (p) => { await p.plans.openEntry(GRANDMA.title); await p.plans.fill({ note: 'x' }); return () => p.plans.tapSave(); },
  removing: async (p) => () => p.plans.remove(GRANDMA.title),
};
for (const [what, ready] of Object.entries(ENDS)) t(`the sign-in has ended, then ${what} a plan: nothing changed, the page says so; logging in brings it back`, {}, async (p) => {
  await planned(p); const was = await p.plans.stored(), act = await ready(p); await p.otherTab.logsOut({ told: false }); await act().catch(() => {}); await p.message(ENDED);
  assert.deepEqual(await p.openForms(), ['log in']); assert.deepEqual(await p.plans.stored(), was); assert.deepEqual(await p.wordsLeft('Grandma'), []); await p.logIn(); await p.go('calendar'); await p.untilCalendarSays(/Staying with Grandma/);
});
t('the sign-in has ended, then Undo: not put back, and the page says so', {}, async (p) => { await planned(p); await p.plans.remove(GRANDMA.title); await p.otherTab.logsOut({ told: false }); await p.undo().catch(() => {}); await p.message(ENDED); assert.deepEqual(await p.plans.stored(), []); });

// ---- Failures ----
for (const f of [1, 'network']) t(`a save that fails (${f === 1 ? 'refused' : 'no connection'}): add, change, remove and Undo say so and change nothing`, {}, async (p) => {
  const fail = (op) => p.cfg({ fail: { [`user_own_plans.${op}`]: f } });
  await p.newFamily(); await p.plans.open(); await p.plans.fill({ ...GRANDMA, note: 'Boots' }); await fail('insert'); assert.match(await p.plans.save(), RETRY); assert.equal(await p.plans.isOpen(), true, 'the form stays, filled in'); assert.deepEqual(await p.plans.stored(), []);
  await p.cfg({}); assert.match(await p.plans.save(), /Added/); await fail('update'); assert.match(await p.plans.edit(GRANDMA.title, { note: 'x' }), RETRY); assert.equal((await p.plans.window()).note, 'x'); await p.plans.close(); await p.plans.discard(); assert.match((await p.entryCards())[1], /Boots/);
  await fail('delete'); assert.match(await p.plans.remove(GRANDMA.title), RETRY); assert.equal((await p.entryCards()).length, 2);
  await p.cfg({}); await p.plans.remove(GRANDMA.title); await fail('insert'); assert.match(await p.undo(), RETRY); assert.equal((await p.entryCards()).length, 1);
});
t('the plans can’t be read: "Could not load your calendar", never a calendar without them; then they are back', {}, async (p) => {
  await planned(p); await p.cfg({ fail: { 'user_own_plans.select': 'network' } }); await p.open({ ready: false, hash: '#calendar' }); await p.untilCalendarSays(/Could not load your calendar/); assert.equal(await p.plans.button(), null);
  await p.cfg({}); await p.open({ ready: false, hash: '#calendar' }); await p.untilCalendarSays(/Staying with Grandma/);
});
t('changed on another device: a removed plan (change: says so; remove: just works), a removed child', {}, async (p) => {
  await planned(p); await p.plans.changeStored(null); assert.match(await p.plans.edit(GRANDMA.title, { note: 'x' }), /no longer in your account/); await p.plans.close(); await p.plans.discard(); assert.equal(await p.plans.remove(GRANDMA.title), 'Removed');
  await p.removeChildElsewhere('Maya'); await p.plans.open(); await p.plans.fill(GRANDMA); assert.match(await p.plans.save(), /something changed since this page was loaded\. Please reload/);
});

// ---- Clear my data, removing a child ----
t('"Clear my data" deletes the plans too; when that step fails it says so and shows what is left', {}, async (p) => {
  await planned(p); await p.cfg({ fail: { 'user_own_plans.delete': 1 } }); await p.clearData(); await p.message(RETRY); assert.equal(await p.signedIn(), true); await p.go('calendar'); await p.untilCalendarSays(/Staying with Grandma/); assert.equal((await p.plans.stored()).length, 1);
  await p.clearData(); await p.message(/has been cleared/); for (const x of ['user_own_plans', 'user_children', 'user_schedules', 'user_saved_camps', 'user_profiles']) assert.deepEqual(await p.stored(x), [], x);
  assert.ok((await p.plans.asked()).filter((x) => x === 'user_own_plans.delete').length >= 2, 'asked for by name, not only through the child'); assert.deepEqual(await p.wordsLeft('Grandma'), []);
});
t('removing a child: the question names plans only when there are any; that child’s go, the other’s stay', {}, async (p) => {
  await two(p); assert.equal(await p.plans.removeChildAsks('Maya'), 'Remove Maya and all their scheduled camps?'); await p.closeForm('edit child');
  await p.showAllKids(); await p.plans.add({ title: 'Lake trip', start: J12, end: J16 }); assert.equal(await p.plans.removeChildAsks('Maya'), 'Remove Maya and all their scheduled camps and plans?'); await p.removeChild('Maya');
  assert.equal((await p.plans.stored()).length, 1); await p.go('calendar'); assert.deepEqual(await p.plans.weeks(), { 'Jul 12–16': ['Lake trip | Mon–Fri · Jul 12–16'] });
});

// ---- The stand-in has the live table's rules ----
test('the database rules: limits, dates, another parent’s child and rows, signed out', async () => {
  const p = await newPage(site, {}); await p.open(); const r = await p.plans.rules();
  assert.deepEqual(r, { title200: null, title201: '23514 title_length', blank: '23514 title_not_blank', note1200: null, note1201: '23514 notes_length', backwards: '23514 dates_order', noTitle: '23502', otherChild: '23503 child_same_parent_fkey', bothOrNone: 2, bSees: 0, bAsA: '42501', signedOut: '42501' }); await p.finish();
});

// ---- Looks, words, privacy ----
const LONG = 'Grandma'.repeat(17), CODE = '<img src=x onerror="document.title=1">\'); alert(1)//';
for (const w of [320, 390, 1280]) t(`at ${w} px: calendar, form and window fit, are readable and named; a very long title too`, {}, async (p) => {
  await p.resize(w, 844); await two(p); await p.showAllKids(); await p.plans.add({ title: LONG, start: J5, end: J9 });
  const ok = async (what) => { const a = await p.access(); assert.deepEqual([a.unnamed, a.small, a.faint], [[], [], []], what); assert.equal(await p.plans.overflow(), 0, what); };
  await ok('All kids'); await p.selectChild('Maya'); await ok('one child'); await p.plans.open(); await ok('the form'); await p.plans.refused(); await ok('the form with a message'); await p.plans.cancel(); await p.plans.openEntry(LONG); await p.plans.window(); await ok('the window'); await p.plans.close(); await p.openEntry('Maya', steve, J5); await ok('the camp’s window, naming the plan');
});
t('the fields stop at 120 and 1,000 characters', {}, async (p) => {
  await p.newFamily(); await p.plans.open(); await p.plans.paste('x'.repeat(130), 'y'.repeat(1010)); await p.plans.fill({ start: J12, end: J16 }); await p.plans.save(); const [r] = await p.plans.stored(); assert.deepEqual([r[0].length, r[3].length], [120, 1000]);
});
t('code typed as a title or note is only text; nothing about plans goes to analytics', {}, async (p) => {
  await p.newFamily(); const was = await p.plans.analytics(); await p.plans.add({ title: CODE, start: J5, end: J9, note: CODE }); await p.plans.openEntry(CODE); assert.equal((await p.plans.window()).heading, CODE); await p.plans.close();
  assert.match(await p.overlapText(), /onerror/); await p.plans.edit(CODE, { title: 'Quiet trip' }); await p.plans.remove('Quiet trip'); assert.equal(await p.plans.analytics(), was);
});
t('the Privacy policy names own plans, once', {}, async (p) => { const { text } = await p.legal('privacy'); assert.equal(text.split("camp schedule data, and your own calendar plans (title, dates and an optional note) you provide directly.").length, 2); });
