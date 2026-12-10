// Sign-up → child → add camp: one test (or more) per item of BUILD1_DESIGN_AND_FLOW.md Part 2, in plain actions only (page.mjs
// knows the elements). What each test guarantees is listed in FLOW_CONTRACT.md. Run with SCHEDULES_UNIQUE=old as well: tests that
// need two weeks of one camp are then skipped (the old database rule refuses the second week; see constraint.test.mjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite, OLD_RULE } from './harness.mjs';
import { newPage, CAMP } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const tWeeks = (name, cfg, fn) => (OLD_RULE ? test(name, { skip: 'needs a second week of one camp' }, () => {}) : t(name, cfg, fn));
const { steve, arena, noDates, umbrella, program } = CAMP;
const J5 = '2027-07-05', J9 = '2027-07-09', J12 = '2027-07-12', J16 = '2027-07-16', J19 = '2027-07-19', J23 = '2027-07-23';
const W1 = `${J5}|${J9}`, W2 = `${J12}|${J16}`, S1 = `${steve.name} ${W1}`, S2 = `${steve.name} ${W2}`;
const RETRY = /^That wasn't saved\. Please check your connection and try again\.$/;
const rowsOf = async (p) => (await p.stored('user_schedules')).map((x) => `${x.camp_supabase_id} ${x.custom_dates}`);
const kidsOf = async (p) => (await p.stored('user_children')).map((c) => c.name);
const showsFamily = (p) => p.calendarIs({ Maya: [S1] });
// Session 16: signed in, the header shows a round badge with the email's first letter, named "Account" (was the cut-off email)
const navOk = async (p) => { const n = await p.navBadge(); assert.deepEqual(n, { initial: 'M', name: 'Account' }, `nav shows ${JSON.stringify(n)}`); };
const startAdd = async (p, camp) => { await p.openCamp(camp); await p.tapAddToCalendar(); };

// ---------------- #1 and #10 ----------------
t('#1 returning parent: reload, camps ready before the account check — child and camp show, nav has a name', { authDelay: 150 }, async (p) => {
  await p.newFamily(); await p.reload(); await showsFamily(p); await navOk(p);
});
t('#1 returning parent: reload, account check before the camps', { campsDelay: 200 }, async (p) => { await p.newFamily(); await p.reload(); await showsFamily(p); await navOk(p); });
t('#1 returning parent: reload, the session found only by the fallback check', {}, async (p) => {
  await p.newFamily(); await p.cfg({ noInitialSession: true }); await p.reload(); await showsFamily(p); await navOk(p);
});
t('#1 returning parent: log out, log in — child and camp show, nav has a name, the login window closes', {}, async (p) => {
  await p.newFamily(); await p.logOut(); assert.deepEqual(await p.readCalendar(), {}, 'nothing left on screen');
  await p.logIn(); assert.equal(await p.message(/Welcome back/), 'Welcome back!'); assert.deepEqual(await p.openForms(), []);
  await showsFamily(p); await navOk(p); assert.deepEqual((await p.childTabs()).length, 1, 'one tab, not two');
});
t('#1 logging in while the camps are still loading: the calendar fills when they arrive', {}, async (p) => {
  await p.newFamily(); await p.logOut(); await p.cfg({ campsDelay: 900 }); await p.reload({ ready: false });
  await p.logIn(); await p.campsReady(); await showsFamily(p);
});
t('#1 a problem in the nav never stops the calendar from loading', {}, async (p) => { await p.newFamily(); await p.logOut(); await p.breakAccountBox(); await p.logIn(); await showsFamily(p); });
// Session 16 replaces "still sees the first name in the nav": the nav is now a badge with the email's letter; the name shows in the account window
t('#1 a parent with a stored name: the header badge shows the email\'s letter, the account window the name', {}, async (p) => {
  await p.newFamily(); await p.changeStored('user_profiles', { full_name: 'Maria Lopez' }); await p.reload(); await showsFamily(p);
  await navOk(p); assert.match((await p.accountTexts())[1], /Maria Lopez/);
});
t('#1 #10 right after sign-up: nav, profile and account window have no blank, "null" or "undefined"; fits a phone', {}, async (p) => {
  await p.signUp(); await p.untilOpen('add child'); await navOk(p); await p.cancelChild();
  for (const x of await p.accountTexts()) { assert.doesNotMatch(x, /null|undefined/); assert.match(x, /maria@example\.test/); }
  assert.ok(await p.navFits(), 'nav wider than the phone');
});
t('#1 #10 a very long email does not push the nav off a phone', {}, async (p) => {
  await p.signUp('a.very.long.parent.address.for.testing@example-domain-name.test'); await p.untilOpen('add child'); assert.ok(await p.navFits());
});

// ---------------- #2 ----------------
t('#2 login from the sign-up window keeps the camp the parent tapped', {}, async (p) => {
  await p.newFamily(); await p.logOut(); await startAdd(p, arena); await p.logIn(); await p.untilOpen('add camp');
  assert.ok((await p.addFormText()).includes(arena.name)); assert.match(await p.addToCalendar('Maya', J12, J16), /Added/);
  assert.deepEqual(await rowsOf(p), [`8 ${W1}`, `34 ${W2}`]);
});
t('#2 "Sign up free" from the login window keeps it too, and leaves no login window behind', {}, async (p) => {
  await startAdd(p, arena); await p.openLogIn(); await p.openSignUp(); assert.deepEqual(await p.openForms(), ['sign up']);
  await p.signUp(); await p.addChild(); await p.untilOpen('add camp'); assert.match(await p.addToCalendar('Maya', J5, J9), /Added/); assert.deepEqual(await rowsOf(p), [`34 ${W1}`]);
});
t('#2 a wrong password first, then the right one: still kept; plain login opens nothing', {}, async (p) => {
  await p.newFamily(); await p.logOut(); await startAdd(p, arena); await p.logIn(undefined, 'wrong', { fails: true }); await p.untilLogInError();
  await p.logIn(); await p.untilOpen('add camp'); await p.closeForm('add camp');
  await p.logOut(); await p.logIn(); await showsFamily(p); assert.deepEqual(await p.openForms(), []);
});

// ---------------- #3 ----------------
for (const from of ['calendar', 'profile']) {
  t(`#3 "+ Add Child" on the ${from} page → sign up → one add-child form only`, {}, async (p) => {
    await p.startAddChild(from); await p.signUp(); await p.untilOpen('add child'); assert.deepEqual(await p.openForms(), ['add child']);
    await p.addChild(); await p.sleep(150); assert.deepEqual(await p.openForms(), [], 'a second child form opened'); assert.deepEqual(await kidsOf(p), ['Maya']);
  });
}

// ---------------- #4 ----------------
t('#4 sign up, then Cancel on "Add your child first": a clear message, and adding the camp still works', {}, async (p) => {
  await startAdd(p, steve); await p.signUp(); await p.untilOpen('add child'); await p.cancelChild();
  const msg = await p.message(/isn't on your calendar yet/); assert.match(msg, /account is ready/); assert.match(msg, /Add to my calendar/);
  await navOk(p); assert.deepEqual(await rowsOf(p), []);
  await p.tapAddToCalendar(); await p.addChild(); await p.untilOpen('add camp'); assert.match(await p.addToCalendar('Maya', J5, J9), /Added/); await showsFamily(p);
});
t('#4 the same when the parent taps outside the form, or signed up with no camp in mind', {}, async (p) => {
  await startAdd(p, steve); await p.signUp(); await p.untilOpen('add child'); await p.tapOutside(); await p.message(/isn't on your calendar yet/); await p.logOut();
  await p.signUp('second@example.test'); await p.untilOpen('add child'); await p.cancelChild(); assert.doesNotMatch(await p.message(/account is ready/), /camp isn't/);
});

// ---------------- #7 ----------------
tWeeks('#7 two different weeks of the same camp are both allowed', {}, async (p) => {
  await p.newFamily(); await p.openCamp(steve); assert.equal(await p.addButton(), '✓ Added for Maya (Jul 5–9) · Add more dates');
  await p.tapAddToCalendar(); await p.untilOpen('add camp'); assert.match(await p.addFormText(), /Already added: Jul 5–9/);
  await p.addToCalendar('Maya', J12, J16); assert.deepEqual(await rowsOf(p), [`8 ${W1}`, `8 ${W2}`]); await p.calendarIs({ Maya: [S1, S2] });
  await p.openCamp(steve); assert.equal(await p.addButton(), '✓ Added for Maya (Jul 5–9, Jul 12–16) · Add more dates');
  await p.reload(); await p.calendarIs({ Maya: [S1, S2] }); await p.openCamp(steve); assert.match(await p.addButton(), /Jul 5–9, Jul 12–16/);
  await p.removeEntry('Maya', steve, J5); await p.calendarIs({ Maya: [S2] }); assert.deepEqual(await rowsOf(p), [`8 ${W2}`], 'the other week stays');
  await p.openCamp(steve); assert.match(await p.addButton(), /Added for Maya \(Jul 12–16\)/);
});
for (const [what, a, b] of [['the same dates', J5, J9], ['dates sharing one day', J9, '2027-07-13'], ['dates inside', '2027-07-06', '2027-07-07'], ['dates around', '2027-07-01', '2027-07-31']]) {
  t(`#7 the same camp, child and overlapping dates is blocked: ${what}`, {}, async (p) => {
    await p.newFamily(); await p.openCamp(steve); assert.equal(await p.chooseDates('Maya', a, b), false, 'refused');
    await p.message(/^Already on Maya's calendar for Jul 5–9\./); assert.deepEqual(await p.openForms(), ['add camp'], 'the window stays, so other dates can be chosen'); assert.deepEqual(await rowsOf(p), [`8 ${W1}`]);
    const said = await p.addToCalendar('Maya', J19, J23);
    if (OLD_RULE) { assert.match(said, RETRY); assert.equal((await rowsOf(p)).length, 1); } else { assert.match(said, /Added/); assert.equal((await rowsOf(p)).length, 2); }
  });
}
t('#7 the same dates of another camp, and the same week for another child, are allowed; the label names each child with the dates', {}, async (p) => {
  await p.newFamily(); await p.openCamp(arena); assert.match(await p.addButton(), /Add to my calendar/); assert.match(await p.addToCalendar('Maya', J5, J9), /Added/);
  await p.addChild('Leo', '6');
  for (const tab of ['Leo', 'Maya']) { await p.selectChild(tab); await p.openCamp(steve); assert.match(await p.addButton(), /Added for Maya \(Jul 5–9\)/, `with ${tab}'s tab open`); }
  await p.tapAddToCalendar(); await p.untilOpen('add camp');
  assert.deepEqual((await p.childOptions()).map((o) => [/Maya|Leo/.exec(o.text)[0], o.disabled, /Already added: Jul 5–9/.test(o.text)]), [['Maya', false, true], ['Leo', false, false]]);
  assert.equal(await p.chooseDates('Maya', J5, J9), false); await p.message(/Already on Maya's calendar/);
  assert.match(await p.addToCalendar('Leo', J5, J9), /Added to Leo's calendar/); assert.equal((await rowsOf(p)).length, 3);
  await p.openCamp(steve); assert.match(await p.addButton(), /Added for Maya \(Jul 5–9\), Leo \(Jul 5–9\)/);
});
t('#7 dates confirmed for one child are not used for another', {}, async (p) => {
  await p.newFamily(); await p.addChild('Leo', '6'); await p.openCamp(steve); assert.equal(await p.chooseDates('Leo', J5, J9), true);
  await p.chooseChild('Maya'); assert.equal(await p.asksRegistered(), false, 'the dates are asked again');
});
tWeeks('#7 changing dates can\'t make a duplicate; moving to a free week, or keeping part of its own, works', {}, async (p) => {
  await p.newFamily(); await p.openCamp(steve); await p.addToCalendar('Maya', J12, J16);
  assert.match(await p.editDates('Maya', steve, J12, '2027-07-08', J16), /^Already on Maya's calendar for Jul 5–9\./);
  await p.calendarIs({ Maya: [S1, S2] }); assert.deepEqual(await rowsOf(p), [`8 ${W1}`, `8 ${W2}`]);
  assert.equal(await p.editDates('Maya', steve, J12, '2027-07-13', J16), 'Dates updated'); assert.equal((await rowsOf(p))[1], '8 2027-07-13|2027-07-16');
  assert.equal(await p.editDates('Maya', steve, '2027-07-13', '2027-08-02', '2027-08-06'), 'Dates updated'); await p.calendarIs({ Maya: [S1, `${steve.name} 2027-08-02|2027-08-06`] });
});
tWeeks('#7 an old entry without dates does not stop a week from being added', {}, async (p) => {
  await p.newFamily(); await p.changeStored('user_schedules', { custom_dates: null }); await p.reload(); await p.calendarIs({ Maya: [`${steve.name} no dates`] });
  await p.openCamp(steve); assert.match(await p.addButton(), /Added for Maya \(dates not set\)/); assert.match(await p.addToCalendar('Maya', J5, J9), /Added/); assert.equal((await rowsOf(p)).length, 2);
});
tWeeks('#7 a conflict marks only the week that overlaps, not another week of the same camp', {}, async (p) => {
  await p.newFamily(); await p.openCamp(steve); await p.addToCalendar('Maya', J12, J16); await p.openCamp(arena); await p.addToCalendar('Maya', J12, J16);
  await p.calendarIs({ Maya: [S1, `${arena.name} ${W2} overlap`, `${S2} overlap`] }); assert.ok(await p.overlapNote());
});
t('#7 two camps on the same dates are marked as overlapping, for the same child only', {}, async (p) => {
  await p.newFamily(); await p.openCamp(arena); await p.addToCalendar('Maya', J5, J9); await p.addChild('Leo', '6'); await p.openCamp(arena); await p.addToCalendar('Leo', J5, J9);
  await p.calendarIs({ Maya: [`${arena.name} ${W1} overlap`, `${S1} overlap`], Leo: [`${arena.name} ${W1}`] });
});
t('#7 two quick taps on "Not yet" add it once', { latency: 120 }, async (p) => {
  await startAdd(p, steve); await p.signUp(); await p.addChild(); await p.chooseDates('Maya', J5, J9); await p.answerRegistered(false, { taps: 2 });
  await p.untilPage('calendar'); await p.sleep(400); assert.ok(!(await p.messages()).some((m) => RETRY.test(m)), 'no false "wasn\'t saved" from the second tap'); await showsFamily(p); assert.deepEqual(await rowsOf(p), [`8 ${W1}`]);
});
t('#7 the label follows: after a reload it is there; removing the camp brings "Add to my calendar" back; so does logging out', {}, async (p) => {
  await p.newFamily(); await p.reload(); await showsFamily(p); await p.openCamp(steve); assert.match(await p.addButton(), /Added for Maya/);
  await p.removeEntry('Maya', steve, J5); await p.openCamp(steve); await p.untilAddButton(/Add to my calendar/); assert.deepEqual(await rowsOf(p), []);
  assert.match(await p.addToCalendar('Maya', J5, J9), /Added/); await p.openCamp(steve); await p.logOut(); await p.untilAddButton(/Add to my calendar/);
});
t('a camp added as already registered is stored and shown as registered', {}, async (p) => {
  await p.newFamily(); await p.openCamp(arena); await p.addToCalendar('Maya', J12, J16, true); await p.calendarIs({ Maya: [S1, `${arena.name} ${W2} registered`] });
  assert.deepEqual((await p.stored('user_schedules')).map((x) => x.registered), [false, true]);
});

// ---------------- sub-programs (found while testing #1 and #13) ----------------
t('#1 #13 a sub-program is really saved, shows after a reload, and opens from the calendar', {}, async (p) => {
  await p.openProgram(umbrella, program); await p.tapAddToCalendar(); await p.signUp(); await p.addChild(); await p.untilOpen('add camp');
  assert.match(await p.addToCalendar('Maya', J5, J9), /Added to Maya's calendar/); assert.deepEqual(await rowsOf(p), [`1838 ${W1}`]);
  await p.reload(); await p.calendarIs({ Maya: [`${program.name} ${W1}`] }); await p.openEntry('Maya', program, J5); await p.viewCamp();
  await p.untilPage('camp'); assert.equal(await p.campName(), program.name); assert.match(await p.addButton(), /Added for Maya/);
  await p.backFromCamp(); assert.match(await p.umbrellaName(), /Dandylyon/);
});

// ---------------- #9 ----------------
t('#9 after adding a camp: "Added to Maya\'s calendar"', {}, async (p) => { await p.newFamily(); assert.equal(await p.message(/calendar/), "Added to Maya's calendar"); });

// ---------------- #11 / #12 ----------------
t('#11 the calendar and the full summer are in 2027', {}, async (p) => {
  await p.newFamily(); assert.equal(await p.weekOf(steve), 'Jul 5', 'Jul 5 is a Monday in 2027'); await p.showFullSummer(); const weeks = await p.weeks();
  assert.deepEqual([weeks[0], weeks[weeks.length - 1], weeks.length], ['Jun 7', 'Aug 30', 13], 'Mondays of 2027, the 13 weeks Jun 7 to Aug 30 (Session 20), no others');
  assert.equal(new Set(weeks).size, weeks.length, 'a week twice (another year)'); assert.equal(await p.weekOf(steve), 'Jul 5');
  assert.deepEqual(await p.findCampInFirstOpenWeek(), ['2027-06-07', '2027-06-11']);
});
t('#11 a camp with no chosen dates is placed in 2027', {}, async (p) => {
  await p.newFamily(arena); await p.changeStored('user_schedules', { custom_dates: null }); await p.reload(); await p.calendarIs({ Maya: [`${arena.name} no dates`] });
  assert.equal(await p.weekOf(arena), 'Jul 5', 'its first dates, Jul 6–10, are in the week of Monday Jul 5 in 2027 (in 2026, of Jul 6)');
});
t('#11 #12 no 2025 or 2026 in the calendar or the add-camp window, also for a camp without dates', {}, async (p) => {
  await p.newFamily(); await p.showFullSummer(); assert.doesNotMatch(await p.calendarText(), /\b202[0-6]\b/);
  for (const camp of [steve, noDates]) { await startAdd(p, camp); await p.untilOpen('add camp'); assert.doesNotMatch(await p.addFormText(), /\b202[0-6]\b/); await p.closeForm('add camp'); }
});

// ---------------- #13 ----------------
for (const [how, f] of [['refused', true], ['no connection', 'network']]) {
  t(`#13 adding a camp fails (${how}): a retry message, nothing added, the window stays; trying again works`, {}, async (p) => {
    await startAdd(p, steve); await p.signUp(); await p.addChild(); await p.chooseDates('Maya', J5, J9);
    await p.cfg({ fail: { 'user_schedules.insert': f } }); await p.answerRegistered(); await p.message(RETRY); assert.deepEqual([await rowsOf(p), await p.openForms()], [[], ['add camp']]);
    await p.cfg({}); await p.answerRegistered(); await p.message(/Added to Maya's calendar/); await showsFamily(p); assert.deepEqual(await rowsOf(p), [`8 ${W1}`]);
  });
}
t('#13 adding a child fails (first child, and a later one): a retry message, no child shown; trying again works', {}, async (p) => {
  await p.signUp(); await p.untilOpen('add child'); await p.cfg({ fail: { 'user_children.insert': true } }); await p.addChild('Maya', '8', { fails: true }); await p.message(RETRY);
  assert.deepEqual([await p.openForms(), await p.childTabs(), await kidsOf(p)], [['add child'], [], []]); await p.cfg({}); await p.addChild('Maya', '8');
  await p.cfg({ fail: { 'user_children.insert': 1 } }); await p.addChild('Leo', '6', { fails: true }); await p.message(RETRY); assert.deepEqual([await p.openForms(), (await p.childTabs()).length], [['add child'], 1]);
  await p.addChild('Leo', '6'); await p.go('profile'); assert.deepEqual([await p.readChildren(), await kidsOf(p)], [['Maya, 8', 'Leo, 6'], ['Maya', 'Leo']]);
});
t('#13 editing or removing a child fails: the old values stay', {}, async (p) => {
  await p.newFamily(); await p.cfg({ fail: { 'user_children.update': 1, 'user_children.delete': 1 } });
  await p.editChild('Maya', { name: 'Maia' }, { fails: true }); await p.message(RETRY); assert.deepEqual([await p.readChildren(), await p.openForms()], [['Maya, 8'], ['edit child']]);
  await p.removeChild('Maya', { fails: true }); await p.message(RETRY); await p.closeForm('edit child'); await showsFamily(p); assert.deepEqual([await kidsOf(p), await rowsOf(p)], [['Maya'], [`8 ${W1}`]]);
  await p.editChild('Maya', { name: 'Maia', age: '9' }); await p.calendarIs({ Maia: [S1] }); await p.reload(); await p.calendarIs({ Maia: [S1] }); await p.go('profile'); assert.deepEqual(await p.readChildren(), ['Maia, 9']); await p.removeChild('Maia'); assert.deepEqual([await p.readChildren(), await kidsOf(p), await rowsOf(p)], [[], [], []]);
});
// Maya has two camps in two weeks, Leo one (two weeks of one camp: journey.test.mjs and constraint.test.mjs)
const A2 = `${arena.name} ${W2}`, BOTH = { Maya: [S1, A2], Leo: [S1] };
const familyOfTwo = async (p) => { await p.newFamily(); await p.openCamp(arena); await p.addToCalendar('Maya', J12, J16); await p.addChild('Leo', '6'); await p.openCamp(steve); await p.addToCalendar('Leo', J5, J9); await p.calendarIs(BOTH); };
const storedFamily = async (p) => [await kidsOf(p), (await rowsOf(p)).sort()];
const ALL = [['Maya', 'Leo'], [`34 ${W2}`, `8 ${W1}`, `8 ${W1}`]], LEO = [['Leo'], [`8 ${W1}`]];
t('#13 removing a child: that child\'s camps go too; other children keep theirs', {}, async (p) => {
  await familyOfTwo(p); await p.removeChild('Maya'); await p.message(/Removed Maya/); await p.calendarIs({ Leo: [S1] }); assert.deepEqual(await storedFamily(p), LEO); await p.reload(); await p.calendarIs({ Leo: [S1] });
});
for (const [how, f] of [['refused', 1], ['no connection', 'network']]) {
  t(`#13 removing a child: the calendar step fails (${how}) — retry message, nothing removed; trying again works`, {}, async (p) => {
    await familyOfTwo(p); await p.cfg({ fail: { 'user_schedules.delete': f } }); await p.removeChild('Maya', { fails: true }); await p.message(RETRY);
    assert.deepEqual(await storedFamily(p), ALL); await p.closeForm('edit child'); await p.calendarIs(BOTH);
    await p.cfg({}); await p.removeChild('Maya'); await p.message(/Removed Maya/); await p.calendarIs({ Leo: [S1] }); assert.deepEqual(await storedFamily(p), LEO);
  });
  t(`#13 removing a child: the child step fails (${how}) — retry message, the screen and the stored calendar stay; trying again works`, {}, async (p) => {
    await familyOfTwo(p); await p.cfg({ fail: { 'user_children.delete': f } }); await p.removeChild('Maya', { fails: true }); await p.message(RETRY);
    assert.deepEqual(await storedFamily(p), ALL); await p.closeForm('edit child'); await p.calendarIs(BOTH);
    // the entries on screen are the stored ones: a change to one is really saved
    await p.markRegistered('Maya', arena, J12); assert.deepEqual((await p.stored('user_schedules')).filter((r) => r.registered).map((r) => r.custom_dates), [W2]);
    await p.cfg({}); await p.removeChild('Maya'); await p.message(/Removed Maya/); await p.calendarIs({ Leo: [S1] }); assert.deepEqual(await storedFamily(p), LEO);
  });
}
t('#13 removing a child: the child step fails and the rows can\'t be put back either — screen unchanged, trying again finishes', {}, async (p) => {
  await familyOfTwo(p); await p.cfg({ fail: { 'user_children.delete': 1, 'user_schedules.insert': true } }); await p.removeChild('Maya', { fails: true }); await p.message(RETRY);
  await p.closeForm('edit child'); await p.calendarIs(BOTH); await p.removeChild('Maya'); await p.message(/Removed Maya/); await p.calendarIs({ Leo: [S1] }); assert.deepEqual(await storedFamily(p), LEO);
});
for (const via of ['popup']) {   // the list under the calendar (the other way) was removed on Dec 1, 2026
  t(`#13 marking registered, and removing a camp, fail (${via}): nothing changes on screen; trying again works`, {}, async (p) => {
    await p.newFamily(); await p.cfg({ fail: { 'user_schedules.update': 1, 'user_schedules.delete': 1 } });
    assert.match(await p.markRegistered('Maya', steve, J5, ), RETRY); await showsFamily(p); assert.match(await p.removeEntry('Maya', steve, J5, ), RETRY); await showsFamily(p);
    assert.match(await p.markRegistered('Maya', steve, J5, ), /Marked as Registered/); await p.calendarIs({ Maya: [`${S1} registered`] }); assert.equal((await p.stored('user_schedules'))[0].registered, true);
    assert.match(await p.markRegistered('Maya', steve, J5, ), /Not Yet Registered/); await showsFamily(p); assert.equal((await p.stored('user_schedules'))[0].registered, false);
    assert.match(await p.removeEntry('Maya', steve, J5, ), /Removed/); await p.calendarIs({ Maya: [] }); assert.deepEqual(await rowsOf(p), []);
  });
}
t('#13 changing dates: really saved; on failure a retry message and the old dates', {}, async (p) => {
  await p.newFamily(); await p.cfg({ fail: { 'user_schedules.update': 1 } }); assert.match(await p.editDates('Maya', steve, J5, J5, '2027-07-08'), RETRY); await showsFamily(p); assert.deepEqual(await rowsOf(p), [`8 ${W1}`]);
  assert.equal(await p.editDates('Maya', steve, J5, J5, '2027-07-08'), 'Dates updated'); assert.deepEqual(await rowsOf(p), ['8 2027-07-05|2027-07-08']); await p.reload(); await p.calendarIs({ Maya: [`${steve.name} 2027-07-05|2027-07-08`] });
});
t('#13 notes: really saved, still there after a reload; an emptied note is stored as no note', {}, async (p) => {
  await p.newFamily(); assert.equal(await p.saveNote('Maya', steve, J5, 'bring sunscreen'), 'Note saved'); assert.equal((await p.stored('user_schedules'))[0].notes, 'bring sunscreen');
  await p.reload(); await p.calendarIs({ Maya: [`${S1} "bring sunscreen"`] }); assert.equal(await p.saveNote('Maya', steve, J5, ''), 'Note saved'); assert.equal((await p.stored('user_schedules'))[0].notes, null); await p.reload(); await showsFamily(p);
});
t('#13 notes: a failed save says so, keeps what was typed, and does not show the note as saved', {}, async (p) => {
  await p.newFamily(); await p.cfg({ fail: { 'user_schedules.update': 1 } }); assert.match(await p.saveNote('Maya', steve, J5, 'bring sunscreen', { stay: true }), RETRY);
  assert.deepEqual(await p.noteField(), { text: 'bring sunscreen', canSave: true }); await p.closeEntry(); await showsFamily(p);
});
t('#13 notes: without the database column the honest retry message and nothing else breaks; once the column exists the same note is saved', { notesColumn: false }, async (p) => {
  await p.newFamily(); assert.match(await p.saveNote('Maya', steve, J5, 'bring sunscreen', { stay: true }), RETRY); assert.equal('notes' in (await p.stored('user_schedules'))[0], false);
  await p.cfg({}); assert.equal(await p.saveNoteAgain(), 'Note saved'); await p.closeEntry(); assert.equal((await p.stored('user_schedules'))[0].notes, 'bring sunscreen');
  await p.cfg({ notesColumn: false }); assert.equal(await p.editDates('Maya', steve, J5, J5, '2027-07-08'), 'Dates updated');
  await p.cfg({}); await p.reload(); await p.calendarIs({ Maya: [`${steve.name} 2027-07-05|2027-07-08 "bring sunscreen"`] });
});
t('#13 saving a camp (heart) fails, or removing it: the heart goes back', {}, async (p) => {
  await p.newFamily(); await p.cfg({ fail: { 'user_saved_camps.insert': 1, 'user_saved_camps.delete': 1 } }); await p.openCamp(arena);
  const tap = async (re, on, n) => { await p.tapHeart(); await p.message(re); assert.deepEqual([await p.heart(), (await p.stored('user_saved_camps')).length], [on, n]); };
  await tap(RETRY, false, 0); await tap(/Saved/, true, 1); await tap(RETRY, true, 1); await tap(/Removed from saved/, false, 0);
});
t('#13 the heart on a search card: same, and it survives a reload', {}, async (p) => {
  await p.newFamily(); await p.cfg({ fail: { 'user_saved_camps.insert': 1 } }); await p.tapHeart(arena); await p.message(RETRY); assert.equal(await p.heart(arena), false);
  await p.tapHeart(arena); await p.message(/Saved/); assert.equal(await p.heart(arena), true); await p.reload(); await showsFamily(p); await p.go('search'); await p.campsReady(); await p.openCamp(arena); assert.equal(await p.heart(), true);
});
t('#13 the profile row fails at sign-up: says so; "Try again" finishes without a second account', {}, async (p) => {
  await p.cfg({ fail: { 'user_profiles.insert': 1 } }); await p.signUp(undefined, undefined, { fails: true }); await p.untilSignUpError(/try again/); assert.ok(!(await p.messages()).some((m) => /Welcome/.test(m))); assert.equal((await p.stored('user_profiles')).length, 0);
  await p.signUpAgain(); await p.untilOpen('add child'); assert.deepEqual([(await p.stored('user_profiles')).length, (await p.accounts()).length], [1, 1]);
});
t('#13 "Clear My Data" fails: says so, still signed in, data still there; then works', {}, async (p) => {
  await p.newFamily(); await p.cfg({ fail: { 'user_schedules.delete': 1 } }); await p.clearData(); await p.message(RETRY); assert.equal(await p.signedIn(), true); await showsFamily(p); assert.deepEqual(await kidsOf(p), ['Maya']);
  await p.openCamp(arena); await p.tapHeart(); await p.message(/Saved/); assert.equal((await p.stored('user_saved_camps')).length, 1);
  const asked = await p.clearData(); await p.message(/has been cleared/); assert.equal(await p.signedIn(), false); for (const x of ['user_children', 'user_schedules', 'user_saved_camps', 'user_profiles']) assert.deepEqual(await p.stored(x), [], x);
  // Session 16: asked in our own pop-up (was the browser's confirm()); the same words, and no browser question at all
  assert.deepEqual(await p.dialogs(), []);
  assert.equal(asked, "Clear my data?This permanently deletes your children's profiles, your calendar and your saved camps, then signs you out. To also close your login, email us at hello@popcamps.one.Clear my dataCancel");
  assert.equal((await p.accounts()).length, 1, 'the login itself stays (closing it is done by email)');
});
t('#13 the calendar can\'t be read at login: says so, and no "Add your child first" over an unread calendar', {}, async (p) => {
  await p.newFamily(); await p.logOut(); await p.cfg({ fail: { 'user_children.select': true } }); await startAdd(p, arena); await p.logIn(); await p.message(/couldn't load your calendar/i); assert.deepEqual(await p.openForms(), []);
  await p.cfg({}); await p.reload(); await showsFamily(p);
});

// ---------------- #15 ----------------
// The links open in a new tab; the test checks the links and opens their addresses itself (a tab of its own can't be watched).
t('#15 sign-up names the Terms and Privacy policy, linked to those pages; the camp is still kept', {}, async (p) => {
  await startAdd(p, steve); const terms = await p.signUpTerms(); assert.match(terms.text, /By creating an account you agree to the Terms and Privacy policy/);
  assert.deepEqual(terms.links, [['Terms', '#terms', '_blank', 'noopener'], ['Privacy policy', '#privacy', '_blank', 'noopener']]); await p.signUp(); await p.addChild(); await p.untilOpen('add camp');
});
t('#15 the addresses #terms and #privacy open those pages; any other address opens the search page as before', {}, async (p) => {
  for (const [hash, name] of [['#terms', 'terms'], ['#privacy', 'privacy'], ['#other', 'search']]) { await p.open({ hash, ready: false }); await p.untilPage(name); }
});
