// Sign-up → child → add camp: one test (or more) per item of BUILD1_DESIGN_AND_FLOW.md Part 2.
// Camps of camps.sample.json used here: 8 Steve & Kate's, 34 Arena Sports, 122 (no dates), 1837 umbrella with 1838–1840.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await site.newPage(cfg); await p.open(); await fn(p); await p.finish(); });
const showsFamily = async (p) => {
  await p.ev(() => showPage('schedule'));
  await p.until(() => [].some.call(document.querySelectorAll('.children-tabs [data-child-id]'), (x) => x.textContent.includes('Maya')), 'Maya\'s tab');
  await p.until(() => document.getElementById('sched-calendar').textContent.includes("Steve & Kate's Camp") && document.getElementById('sched-layout').style.display !== 'none', 'the camp in the calendar');
};
const navOk = async (p) => { const n = await p.text('#nav-signup-btn'); assert.match(n, /maria@example\.test|My account/, `nav shows "${n}"`); };
const RETRY = /try again/;

// ---------------- #1 and #10 ----------------
t('#1 returning parent: reload, camps ready before the account check — child and camp show, nav has a name', { authDelay: 150 }, async (p) => {
  await p.newFamily(); await p.reload(); await showsFamily(p); await navOk(p);
});
t('#1 returning parent: reload, account check before the camps', { campsDelay: 200 }, async (p) => { await p.newFamily(); await p.reload(); await showsFamily(p); await navOk(p); });
t('#1 returning parent: reload, the session found only by the fallback check', {}, async (p) => {
  await p.newFamily(); await p.cfg({ noInitialSession: true }); await p.reload(); await showsFamily(p); await navOk(p);
});
t('#1 returning parent: log out, log in — child and camp show, nav has a name, the login window closes', {}, async (p) => {
  await p.newFamily(); await p.logOut();
  assert.equal(await p.ev(() => children.length + scheduleItems.length), 0);
  await p.click('#nav-signup-btn'); await p.click('#signup-modal span', 'Log in'); await p.logIn();
  await p.until(() => !document.getElementById('login-modal'), 'login window closed');
  await showsFamily(p); await navOk(p);
  assert.equal(await p.count('.children-tabs [data-child-id]'), 1, 'one tab, not two');
  assert.match(await p.untilToast(/Welcome back/), /^Welcome back! 👋$/);
});
t('#1 logging in while the camps are still loading: the calendar fills when they arrive', {}, async (p) => {
  await p.newFamily(); await p.logOut(); await p.cfg({ campsDelay: 900 }); await p.reload({ ready: false });
  await p.ev(() => showLoginModal()); await p.logIn(); await p.until(() => _campsReady, 'camps ready'); await showsFamily(p);
});
t('#1 a problem in the nav never stops the calendar from loading', {}, async (p) => {
  await p.newFamily(); await p.logOut(); await p.ev(() => { window.renderProfileAccount = function () { throw new Error('nav problem'); }; showLoginModal(); });
  await p.logIn(); await showsFamily(p);
});
t('#1 a parent with a stored name still sees the first name', {}, async (p) => {
  await p.newFamily(); await p.ev(() => { var d = JSON.parse(localStorage.getItem('__fake_db')); d.tables.user_profiles[0].full_name = 'Maria Lopez'; localStorage.setItem('__fake_db', JSON.stringify(d)); });
  await p.reload(); await p.until(() => document.getElementById('nav-signup-btn').textContent === '👤 Maria', 'first name');
});
t('#1 #10 right after sign-up: nav, profile and account window have no blank, "null" or "undefined"; fits a phone', {}, async (p) => {
  await p.click('#nav-signup-btn'); await p.signUpForm(); await p.until(() => !!document.getElementById('first-child-modal'), 'child form'); await navOk(p);
  await p.ev(() => { closeOverlay('first-child-modal'); showPage('profile'); showAccountModal(); });
  for (const sel of ['#profile-account-box', '#account-modal']) { const x = await p.text(sel); assert.doesNotMatch(x, /null|undefined/, sel); assert.match(x, /maria@example\.test/, sel); }
  assert.ok(await p.ev(() => document.querySelector('nav').scrollWidth <= 390), 'nav wider than the phone');
});
t('#1 #10 a very long email does not push the nav off a phone', {}, async (p) => {
  await p.click('#nav-signup-btn'); await p.signUpForm('a.very.long.parent.address.for.testing@example-domain-name.test'); await p.until(() => !!currentUser && !!document.getElementById('first-child-modal'), 'signed up');
  const r = await p.ev(() => { var h = document.querySelector('.hamburger').getBoundingClientRect(); return { w: document.documentElement.scrollWidth, right: h.right, h: document.querySelector('nav').getBoundingClientRect().height }; });
  assert.ok(r.w <= 390 && r.right <= 390, JSON.stringify(r));
});

// ---------------- #2 ----------------
t('#2 login from the sign-up window keeps the camp the parent tapped', {}, async (p) => {
  await p.newFamily(8); await p.logOut(); await p.openCamp(34);
  await p.click('#detail-cta-card button', 'Add to My Calendar'); await p.click('#signup-modal span', 'Log in'); await p.logIn();
  await p.until(() => (document.getElementById('add-sched-modal') || {}).textContent?.includes('Arena Sports Flag Football Camp'), 'the add-camp window for the tapped camp');
  await p.pickDates('2027-07-12', '2027-07-16'); await p.click('#add-sched-modal button', 'Not yet');
  await p.until(() => JSON.parse(localStorage.getItem('__fake_db')).tables.user_schedules.length === 2, 'camp saved');
  assert.deepEqual((await p.db('user_schedules')).map((x) => x.camp_supabase_id), [8, 34]);
});
t('#2 "Sign up free" from the login window keeps it too, and leaves no login window behind', {}, async (p) => {
  await p.openCamp(34); await p.click('#detail-cta-card button', 'Add to My Calendar');
  await p.click('#signup-modal span', 'Log in'); await p.click('#login-modal span', 'Sign up free');
  assert.equal(await p.count('#login-modal'), 0); await p.signUpForm(); await p.firstChild(); await p.pickDates(); await p.click('#add-sched-modal button', 'Not yet');
  await p.until(() => JSON.parse(localStorage.getItem('__fake_db')).tables.user_schedules.length === 1, 'camp saved');
});
t('#2 a wrong password first, then the right one: still kept; plain login opens nothing', {}, async (p) => {
  await p.newFamily(8); await p.logOut(); await p.openCamp(34); await p.click('#detail-cta-card button', 'Add to My Calendar'); await p.click('#signup-modal span', 'Log in');
  await p.logIn('maria@example.test', 'wrong'); await p.until(() => document.querySelector('#login-error').style.display === 'block', 'login error'); await p.logIn();
  await p.until(() => !!document.getElementById('add-sched-modal'), 'add-camp window');
  await p.ev(() => closeOverlay('add-sched-modal')); await p.logOut(); await p.ev(() => showLoginModal()); await p.logIn(); await showsFamily(p);
  assert.equal(await p.count('#add-sched-modal, #first-child-modal, #add-child-modal'), 0);
});

// ---------------- #3 ----------------
t('#3 "+ Add Child" → sign up → one add-child form only', {}, async (p) => {
  await p.ev(() => showPage('schedule')); await p.click('.add-child-tab'); await p.signUpForm();
  await p.until(() => document.getElementById('add-child-modal') || document.getElementById('first-child-modal'), 'a child form');
  assert.equal(await p.count('#add-child-modal, #first-child-modal'), 1);
  if (await p.count('#first-child-modal')) await p.firstChild(); else { await p.fill('#new-child-name', 'Maya'); await p.click('#add-child-modal button', 'Add Child'); }
  await p.until(() => children.length === 1, 'child added'); await p.sleep(150);
  assert.equal(await p.count('#add-child-modal, #first-child-modal'), 0, 'a second child form opened');
  assert.equal((await p.db('user_children')).length, 1);
});
t('#3 the same from the Profile page', {}, async (p) => {
  await p.ev(() => showPage('profile')); await p.click('#page-profile button', '+ Add Child'); await p.signUpForm();
  await p.until(() => document.getElementById('add-child-modal') || document.getElementById('first-child-modal'), 'a child form');
  if (await p.count('#first-child-modal')) await p.firstChild(); else { await p.fill('#new-child-name', 'Maya'); await p.click('#add-child-modal button', 'Add Child'); }
  await p.until(() => children.length === 1, 'child added'); await p.sleep(150);
  assert.equal(await p.count('#add-child-modal, #first-child-modal'), 0);
});

// ---------------- #4 ----------------
t('#4 sign up, then Cancel on "Add your child first": a clear message, and adding the camp still works', {}, async (p) => {
  await p.openCamp(8); await p.click('#detail-cta-card button', 'Add to My Calendar'); await p.signUpForm(); await p.click('#first-child-modal button', 'Cancel');
  const msg = await p.untilToast(/isn't on your calendar yet/); assert.match(msg, /account is ready/); assert.match(msg, /Add to My Calendar/);
  await navOk(p); assert.equal((await p.db('user_schedules')).length, 0);
  await p.click('#detail-cta-card button', 'Add to My Calendar'); await p.firstChild(); await p.pickDates(); await p.click('#add-sched-modal button', 'Not yet');
  await p.until(() => JSON.parse(localStorage.getItem('__fake_db')).tables.user_schedules.length === 1, 'camp saved');
});
t('#4 the same when the parent taps outside the form, or signed up with no camp in mind', {}, async (p) => {
  await p.openCamp(8); await p.click('#detail-cta-card button', 'Add to My Calendar'); await p.signUpForm(); await p.until(() => !!document.getElementById('first-child-modal'), 'child form');
  await p.clickAt(5, 840); await p.untilToast(/isn't on your calendar yet/); await p.logOut();
  await p.click('#nav-signup-btn'); await p.signUpForm('second@example.test'); await p.click('#first-child-modal button', 'Cancel');
  assert.doesNotMatch(await p.untilToast(/account is ready/), /camp isn't/);
});

// ---------------- #7 ----------------
const rowsOf = async (p) => (await p.db('user_schedules')).map((x) => `${x.camp_supabase_id} ${x.custom_dates}`);
const notYet = async (p, n) => { await p.click('#add-sched-modal button', 'Not yet'); await p.until((k) => JSON.parse(localStorage.getItem('__fake_db')).tables.user_schedules.length === k, `${n} rows saved`, n); };
t('#7 two different weeks of the same camp are both allowed', {}, async (p) => {
  await p.newFamily(8); await p.openCamp(8); assert.equal(await p.text('#detail-cta-card #detail-sched-btn'), '✓ Added for Maya (Jul 5–9) · Add more dates');
  await p.click('#detail-sched-btn'); assert.match(await p.text('#add-sched-modal'), /Already added: Jul 5–9/);
  await p.pickDates('2027-07-12', '2027-07-16'); await notYet(p, 2);
  assert.deepEqual(await rowsOf(p), ['8 2027-07-05|2027-07-09', '8 2027-07-12|2027-07-16']);
  const cal = await p.text('#sched-calendar'); assert.match(cal, /Jul 5–9/); assert.match(cal, /Jul 12–16/);
  await p.openCamp(8); assert.equal(await p.text('#detail-sched-btn'), '✓ Added for Maya (Jul 5–9, Jul 12–16) · Add more dates');
  await p.reload(); await p.until(() => scheduleItems.length === 2, 'both weeks after a reload'); await p.openCamp(8); assert.match(await p.text('#detail-sched-btn'), /Jul 5–9, Jul 12–16/);
  await p.ev(() => removeFromScheduleById(scheduleItems.find((i) => i.customStart === '2027-07-05').localId)); await p.until(() => scheduleItems.length === 1, 'one week removed');
  assert.deepEqual(await rowsOf(p), ['8 2027-07-12|2027-07-16'], 'the other week stays'); assert.match(await p.text('#detail-sched-btn'), /Added for Maya \(Jul 12–16\)/);
});
for (const [what, a, b] of [['the same dates', '2027-07-05', '2027-07-09'], ['dates sharing one day', '2027-07-09', '2027-07-13'], ['dates inside', '2027-07-06', '2027-07-07'], ['dates around', '2027-07-01', '2027-07-31']]) {
  t(`#7 the same camp, child and overlapping dates is blocked: ${what}`, {}, async (p) => {
    await p.newFamily(8); await p.openCamp(8); await p.click('#detail-sched-btn'); await p.pickDates(a, b);
    await p.untilToast(/Already on Maya's calendar for Jul 5–9/);
    assert.deepEqual([await p.ev(() => [].some.call(document.querySelectorAll('#add-sched-modal button'), (x) => x.textContent.includes('Not yet') && x.getClientRects().length)), (await p.db('user_schedules')).length], [false, 1]);
    await p.pickDates('2027-07-19', '2027-07-23'); await notYet(p, 2);   // the window stays, so other dates can be chosen
  });
}
t('#7 the same dates of another camp, and the same week for another child, are allowed; the label names each child with the dates', {}, async (p) => {
  await p.newFamily(8); await p.openCamp(34); assert.match(await p.text('#detail-sched-btn'), /Add to My Calendar/);
  await p.click('#detail-sched-btn'); await p.pickDates(); await notYet(p, 2);
  await p.addChildInCalendar('Leo');
  for (const tab of ['Leo', 'Maya']) {
    await p.ev(() => showPage('schedule')); await p.click('.children-tabs [data-child-id]', tab); await p.openCamp(8);
    assert.match(await p.text('#detail-sched-btn'), /Added for Maya \(Jul 5–9\)/, `with ${tab}'s tab open`);
  }
  await p.click('#detail-sched-btn'); await p.until(() => !!document.getElementById('add-sched-modal'), 'add-camp window');
  assert.deepEqual(await p.ev(() => [].map.call(document.querySelectorAll('#add-sched-modal button'), (b) => b).filter((b) => /Maya|Leo/.test(b.textContent)).map((b) => [b.disabled, /Already added: Jul 5–9/.test(b.textContent)])), [[false, true], [false, false]]);
  await p.click('#add-sched-modal button', 'Maya'); await p.pickDates(); await p.untilToast(/Already on Maya's calendar/);
  await p.click('#add-sched-modal button', 'Leo'); await p.pickDates(); await notYet(p, 3);
  await p.openCamp(8); assert.match(await p.text('#detail-sched-btn'), /Added for Maya \(Jul 5–9\), Leo \(Jul 5–9\)/);
});
t('#7 dates confirmed for one child are not used for another', {}, async (p) => {
  await p.newFamily(8); await p.addChildInCalendar('Leo'); await p.openCamp(8); await p.click('#detail-sched-btn');
  await p.click('#add-sched-modal button', 'Leo'); await p.pickDates(); await p.click('#add-sched-modal button', 'Maya');
  assert.equal(await p.ev(() => [].some.call(document.querySelectorAll('#add-sched-modal button'), (x) => x.textContent.includes('Not yet') && x.getClientRects().length)), false, 'the dates are asked again');
});
t('#7 changing dates can\'t make a duplicate; moving to a free week, or keeping part of its own, works', {}, async (p) => {
  await p.newFamily(8); await p.openCamp(8); await p.click('#detail-sched-btn'); await p.pickDates('2027-07-12', '2027-07-16'); await notYet(p, 2);
  await p.ev(() => openEventPopup(scheduleItems[1].localId)); await p.fill('#ep-start', '2027-07-08'); await p.click('#event-popup button', 'Save dates'); await p.untilToast(/Already on Maya's calendar for Jul 5–9/);
  assert.deepEqual([await rowsOf(p), await p.ev(() => scheduleItems[1].customStart)], [['8 2027-07-05|2027-07-09', '8 2027-07-12|2027-07-16'], '2027-07-12']);
  await p.fill('#ep-start', '2027-07-13'); await p.click('#event-popup button', 'Save dates'); await p.untilToast(/Dates updated/); assert.equal((await rowsOf(p))[1], '8 2027-07-13|2027-07-16');
});
t('#7 an old entry without dates does not stop a week from being added', {}, async (p) => {
  await p.newFamily(8); await p.ev(() => { var d = JSON.parse(localStorage.getItem('__fake_db')); d.tables.user_schedules[0].custom_dates = null; localStorage.setItem('__fake_db', JSON.stringify(d)); });
  await p.reload(); await p.until(() => scheduleItems.length === 1, 'loaded'); await p.openCamp(8); assert.match(await p.text('#detail-sched-btn'), /Added for Maya \(dates not set\)/);
  await p.click('#detail-sched-btn'); await p.pickDates(); await notYet(p, 2);
});
t('#7 a conflict marks only the week that overlaps, not another week of the same camp', {}, async (p) => {
  await p.newFamily(8); await p.openCamp(8); await p.click('#detail-sched-btn'); await p.pickDates('2027-07-12', '2027-07-16'); await notYet(p, 2);
  await p.openCamp(34); await p.click('#detail-sched-btn'); await p.pickDates('2027-07-12', '2027-07-16'); await notYet(p, 3);
  assert.deepEqual(await p.ev(() => [].map.call(document.querySelectorAll('#sched-calendar .sched-event'), (e) => [/Jul 5–9/.test(e.textContent), e.classList.contains('sched-event-conflict')])), [[true, false], [false, true], [false, true]]);
});
t('#7 two quick taps on "Not yet" add it once', { latency: 120 }, async (p) => {
  await p.openCamp(8); await p.click('#detail-cta-card button', 'Add to My Calendar'); await p.signUpForm(); await p.firstChild(); await p.pickDates();
  await p.ev(() => { var b = [].find.call(document.querySelectorAll('#add-sched-modal button'), (x) => x.textContent.includes('Not yet')); b.click(); b.click(); });
  await p.until(() => document.getElementById('page-schedule').classList.contains('active'), 'calendar'); await p.sleep(400);
  assert.deepEqual([(await p.db('user_schedules')).length, await p.ev(() => scheduleItems.length)], [1, 1]);
});
t('#7 the label follows: after a reload it is there; removing the camp brings "Add to My Calendar" back; so does logging out', {}, async (p) => {
  await p.newFamily(8); await p.reload(); await p.until(() => scheduleItems.length === 1, 'loaded'); await p.openCamp(8); assert.match(await p.text('#detail-cta-card button'), /Added for Maya/);
  await p.ev(() => removeFromScheduleById(scheduleItems[0].localId)); await p.until(() => /Add to My Calendar/.test(document.querySelector('#detail-cta-card button').textContent), 'label back');
  assert.equal((await p.db('user_schedules')).length, 0);
  await p.click('#detail-cta-card button', 'Add to My Calendar'); await p.pickDates(); await p.click('#add-sched-modal button', 'Not yet'); await p.until(() => scheduleItems.length === 1, 'added'); await p.openCamp(8); await p.logOut();
  await p.until(() => /Add to My Calendar/.test(document.querySelector('#detail-cta-card button').textContent), 'label back after logging out');
});

// ---------------- sub-programs (found while testing #1 and #13) ----------------
t('#1 #13 a sub-program is really saved, shows after a reload, and opens from the calendar', {}, async (p) => {
  await p.ev(() => { openUmbrellaDetail(camps.find((c) => c.supabaseId === 1837).id); openUWProgramDetail(window.subPrograms.find((c) => c.supabaseId === 1838).id); });
  await p.click('#uw-sched-btn'); await p.signUpForm(); await p.firstChild(); await p.pickDates(); await p.click('#add-sched-modal button', 'Not yet');
  await p.untilToast(/Added to Maya's calendar/); assert.deepEqual((await p.db('user_schedules')).map((x) => x.camp_supabase_id), [1838]);
  await p.reload(); await p.until(() => scheduleItems.length === 1, 'loaded'); await p.ev(() => showPage('schedule'));
  assert.match(await p.text('#sched-calendar'), /Storytellers/);
  await p.ev(() => openEventPopup(scheduleItems[0].localId)); await p.click('#event-popup button', 'View camp details');
  await p.until(() => document.getElementById('page-detail').classList.contains('active') && /Storytellers/.test(document.getElementById('detail-name').textContent), 'program page');
  assert.match(await p.text('#uw-sched-btn'), /Added for Maya/);
  await p.click('#detail-back-btn'); assert.match(await p.text('#umb-name'), /Dandylyon/);
});

// ---------------- #9 ----------------
t('#9 after adding a camp: "Added to Maya\'s calendar"', {}, async (p) => { await p.newFamily(8); assert.equal(await p.untilToast(/calendar/), "Added to Maya's calendar"); });

// ---------------- #11 / #12 ----------------
t('#11 the calendar and the full summer are in 2027', {}, async (p) => {
  await p.newFamily(8); await p.click('#full-cal-toggle');
  const labels = await p.ev(() => [].map.call(document.querySelectorAll('#sched-calendar .week-label'), (x) => x.textContent).filter(Boolean));
  assert.deepEqual([labels[0], labels[labels.length - 1], labels.length], ['Jun 7', 'Sep 6', 14], 'Mondays of 2027, Jun 8 to Sep 7, no others');
  assert.equal(new Set(labels).size, labels.length, 'a week twice (another year)');
  assert.match(await p.ev(() => [].find.call(document.querySelectorAll('#sched-calendar .week-row'), (r) => r.textContent.includes("Steve & Kate's")).textContent), /^Jul 5/);
  await p.click('#sched-calendar .week-row', 'Find a camp');
  assert.match(await p.ev(() => document.getElementById('date-start').value), /^2027-/);
});
t('#11 a camp with no chosen dates is placed in 2027', {}, async (p) => {
  await p.newFamily(8); await p.ev(() => { scheduleItems[0].customStart = scheduleItems[0].customEnd = null; scheduleItems[0].session = 'Jul 12–16'; renderSchedule(); });
  assert.match(await p.text('#sched-calendar .week-row'), /^Jul 12/, 'Jul 12 is a Monday in 2027');
});
t('#11 #12 one constant; no 2025 or 2026 in the calendar or the add-camp window', {}, async (p) => {
  const r = await p.ev(() => ({ year: typeof SEASON_YEAR === 'undefined' ? null : SEASON_YEAR, cal: /\b202[56]\b/.test(renderSchedule.toString()), add: /\b202[56]\b/.test(showAddToScheduleModal.toString()), uses: /SEASON_YEAR/.test(renderSchedule.toString()) && /SEASON_YEAR/.test(showAddToScheduleModal.toString()) }));
  assert.deepEqual(r, { year: 2027, cal: false, add: false, uses: true });
});
t('#12 the add-camp window says "Summer 2027" when a camp has no dates', {}, async (p) => {
  await p.newFamily(8); await p.openCamp(122); await p.ev(() => { currentCamp.dates = ''; showAddToScheduleModal(); });
  assert.match(await p.text('#add-sched-modal'), /Summer 2027/);
});

// ---------------- #13 ----------------
for (const [how, f] of [['refused', true], ['no connection', 'network']]) {
  t(`#13 adding a camp fails (${how}): a retry message, nothing added, the window stays; trying again works`, {}, async (p) => {
    await p.openCamp(8); await p.click('#detail-cta-card button', 'Add to My Calendar'); await p.signUpForm(); await p.firstChild(); await p.pickDates();
    await p.cfg({ fail: { 'user_schedules.insert': f } }); await p.click('#add-sched-modal button', 'Not yet'); await p.untilToast(RETRY);
    assert.deepEqual([await p.ev(() => scheduleItems.length), (await p.db('user_schedules')).length, await p.count('#add-sched-modal')], [0, 0, 1]);
    await p.cfg({}); await p.click('#add-sched-modal button', 'Not yet'); await p.untilToast(/Added to Maya's calendar/);
    assert.equal((await p.db('user_schedules')).length, 1);
  });
}
t('#13 adding a child fails (both forms): a retry message, no child shown; trying again works', {}, async (p) => {
  await p.click('#nav-signup-btn'); await p.cfg({ fail: { 'user_children.insert': true } }); await p.signUpForm(); await p.firstChild(); await p.untilToast(RETRY);
  assert.deepEqual([await p.ev(() => children.length), await p.count('#first-child-modal'), await p.count('.children-tabs [data-child-id]')], [0, 1, 0]);
  await p.cfg({}); await p.click('#first-child-modal button', 'Add Child & Continue'); await p.until(() => children.length === 1, 'added');
  await p.cfg({ fail: { 'user_children.insert': 1 } }); await p.ev(() => showPage('schedule')); await p.click('.add-child-tab'); await p.fill('#new-child-name', 'Leo'); await p.click('#add-child-modal button', 'Add Child'); await p.untilToast(RETRY);
  assert.deepEqual([await p.ev(() => children.length), await p.count('#add-child-modal')], [1, 1]);
  await p.click('#add-child-modal button', 'Add Child'); await p.until(() => children.length === 2, 'added'); assert.equal((await p.db('user_children')).length, 2);
});
t('#13 editing or removing a child fails: the old values stay', {}, async (p) => {
  await p.newFamily(8); await p.cfg({ fail: { 'user_children.update': 1, 'user_children.delete': 1 } });
  await p.ev(() => showEditChildModal(0)); await p.fill('#edit-child-name', 'Maia'); await p.click('#edit-child-modal button', 'Save Changes'); await p.untilToast(RETRY);
  assert.deepEqual([await p.ev(() => children[0].name), await p.count('#edit-child-modal')], ['Maya', 1]);
  await p.click('#edit-child-modal button', 'Remove Child'); await p.click('#confirm-remove-yes'); await p.sleep(200); await p.untilToast(RETRY);
  assert.deepEqual([await p.ev(() => [children.length, scheduleItems.length]), (await p.db('user_children')).length], [[1, 1], 1]);
  await p.click('#edit-child-modal button', 'Save Changes'); await p.until(() => children[0].name === 'Maia', 'saved');
  await p.ev(() => showEditChildModal(0)); await p.click('#edit-child-modal button', 'Remove Child'); await p.click('#confirm-remove-yes'); await p.until(() => children.length === 0, 'removed');
  assert.equal((await p.db('user_children')).length, 0);
});
const removeMaya = async (p) => { await p.ev(() => showEditChildModal(children.findIndex((c) => c.name === 'Maya'))); await p.click('#edit-child-modal button', 'Remove Child'); await p.click('#confirm-remove-yes'); };
const familyOfTwo = async (p) => { // Maya has two weeks, Leo one
  await p.newFamily(8); await p.openCamp(8); await p.click('#detail-sched-btn'); await p.pickDates('2027-07-12', '2027-07-16'); await notYet(p, 2);
  await p.addChildInCalendar('Leo'); await p.openCamp(8); await p.click('#detail-sched-btn'); await p.click('#add-sched-modal button', 'Leo'); await p.pickDates(); await notYet(p, 3);
};
const state = async (p) => ({ screen: await p.ev(() => [children.map((c) => c.name), scheduleItems.length, document.querySelectorAll('.children-tabs [data-child-id]').length]), kids: (await p.db('user_children')).map((c) => c.name), rows: (await p.db('user_schedules')).map((x) => x.custom_dates).sort() });
const W1 = '2027-07-05|2027-07-09', W2 = '2027-07-12|2027-07-16';
t('#13 removing a child: that child\'s calendar rows are deleted first, then the child; other children keep theirs', {}, async (p) => {
  await familyOfTwo(p); await p.ev(() => { window.__fakeLog.length = 0; }); await removeMaya(p); await p.untilToast(/Removed Maya/);
  assert.deepEqual(await state(p), { screen: [['Leo'], 1, 1], kids: ['Leo'], rows: [W1] });
  const log = await p.ev(() => window.__fakeLog.filter((l) => /\.delete$/.test(l.key)).map((l) => [l.key, l.filters.map((f) => f[0])]));
  assert.deepEqual(log, [['user_schedules.delete', ['user_id', 'child_id']], ['user_children.delete', ['id']]]);
});
for (const [how, f] of [['refused', 1], ['no connection', 'network']]) {
  t(`#13 removing a child: the calendar step fails (${how}) — retry message, nothing removed, the child step not tried; trying again works`, {}, async (p) => {
    await familyOfTwo(p); await p.cfg({ fail: { 'user_schedules.delete': f } }); await p.ev(() => { window.__fakeLog.length = 0; }); await removeMaya(p); await p.untilToast(RETRY);
    assert.deepEqual(await state(p), { screen: [['Maya', 'Leo'], 3, 2], kids: ['Maya', 'Leo'], rows: [W1, W1, W2] });
    assert.equal(await p.ev(() => window.__fakeLog.some((l) => l.key === 'user_children.delete')), false);
    await p.cfg({}); await p.click('#confirm-remove-yes'); await p.untilToast(/Removed Maya/); assert.deepEqual((await state(p)).kids, ['Leo']);
  });
  t(`#13 removing a child: the child step fails (${how}) — retry message, the screen and the stored calendar stay; trying again works`, {}, async (p) => {
    await familyOfTwo(p); await p.cfg({ fail: { 'user_children.delete': f } }); await removeMaya(p); await p.untilToast(RETRY);
    await p.until(() => !document.getElementById('confirm-remove-yes').disabled, 'finished');
    assert.deepEqual(await state(p), { screen: [['Maya', 'Leo'], 3, 2], kids: ['Maya', 'Leo'], rows: [W1, W1, W2] });
    // the entries on screen are the stored ones: a change to one is really saved
    await p.ev(() => toggleRegisteredById(scheduleItems.find((i) => i.customStart === '2027-07-12').localId)); await p.until(() => JSON.parse(localStorage.getItem('__fake_db')).tables.user_schedules.some((r) => r.registered && r.custom_dates === '2027-07-12|2027-07-16'), 'really saved');
    await p.cfg({}); await p.click('#confirm-remove-yes'); await p.untilToast(/Removed Maya/); assert.deepEqual(await state(p), { screen: [['Leo'], 1, 1], kids: ['Leo'], rows: [W1] });
  });
}
t('#13 removing a child: the child step fails and the rows can\'t be put back either — screen unchanged, trying again finishes', {}, async (p) => {
  await familyOfTwo(p); await p.cfg({ fail: { 'user_children.delete': 1, 'user_schedules.insert': true } }); await removeMaya(p); await p.untilToast(RETRY);
  await p.until(() => !document.getElementById('confirm-remove-yes').disabled, 'finished');
  assert.deepEqual((await state(p)).screen, [['Maya', 'Leo'], 3, 2]);
  await p.click('#confirm-remove-yes'); await p.untilToast(/Removed Maya/); assert.deepEqual(await state(p), { screen: [['Leo'], 1, 1], kids: ['Leo'], rows: [W1] });
});
t('#13 marking registered, and removing a camp, fail: nothing changes on screen', {}, async (p) => {
  await p.newFamily(8); await p.cfg({ fail: { 'user_schedules.update': 1, 'user_schedules.delete': 1 } });
  await p.ev(() => toggleRegisteredById(scheduleItems[0].localId)); await p.untilToast(RETRY); assert.equal(await p.ev(() => scheduleItems[0].registered), false);
  await p.ev(() => removeFromScheduleById(scheduleItems[0].localId)); await p.untilToast(RETRY); assert.equal(await p.ev(() => scheduleItems.length), 1);
  await p.ev(() => toggleRegisteredById(scheduleItems[0].localId)); await p.untilToast(/Marked as Registered/); assert.equal((await p.db('user_schedules'))[0].registered, true);
  await p.ev(() => removeFromScheduleById(scheduleItems[0].localId)); await p.until(() => scheduleItems.length === 0, 'removed'); assert.equal((await p.db('user_schedules')).length, 0);
});
t('#13 changing dates: really saved; on failure a retry message and the old dates', {}, async (p) => {
  await p.newFamily(8); await p.cfg({ fail: { 'user_schedules.update': 1 } }); await p.ev(() => openEventPopup(scheduleItems[0].localId));
  await p.fill('#ep-end', '2027-07-08'); await p.click('#event-popup button', 'Save dates'); await p.untilToast(RETRY);
  assert.deepEqual([await p.ev(() => scheduleItems[0].customEnd), (await p.db('user_schedules'))[0].custom_dates], ['2027-07-09', '2027-07-05|2027-07-09']);
  await p.click('#event-popup button', 'Save dates'); await p.untilToast(/Dates updated/);
  assert.equal((await p.db('user_schedules'))[0].custom_dates, '2027-07-05|2027-07-08');
  await p.reload(); await p.until(() => scheduleItems.length === 1, 'loaded'); assert.equal(await p.ev(() => scheduleItems[0].customEnd), '2027-07-08');
});
t('#13 notes: really saved when the database has the column', { notesColumn: true }, async (p) => {
  await p.newFamily(8); await p.ev(() => openEventPopup(scheduleItems[0].localId)); await p.fill('#event-popup textarea', 'bring sunscreen'); await p.click('#event-popup button', 'Save note'); await p.untilToast(/Note saved/);
  assert.equal((await p.db('user_schedules'))[0].notes, 'bring sunscreen'); await p.reload(); await p.until(() => scheduleItems.length === 1 && scheduleItems[0].notes === 'bring sunscreen', 'note after reload');
});
t('#13 notes: a failed save says so, keeps what was typed, and does not show the note as saved', {}, async (p) => {
  await p.newFamily(8); await p.ev(() => openEventPopup(scheduleItems[0].localId)); await p.fill('#event-popup textarea', 'bring sunscreen'); await p.click('#event-popup button', 'Save note'); await p.untilToast(RETRY);
  assert.deepEqual([await p.ev(() => scheduleItems[0].notes || null), await p.ev(() => document.querySelector('#event-popup textarea').value), await p.visible('#event-popup textarea + button')], [null, 'bring sunscreen', true]);
});
t('#13 notes: without the database column the honest retry message and nothing else breaks; once the column exists the same note is saved', {}, async (p) => {
  await p.newFamily(8); await p.ev(() => openEventPopup(scheduleItems[0].localId)); await p.fill('#event-popup textarea', 'bring sunscreen'); await p.click('#event-popup button', 'Save note');
  assert.equal(await p.untilToast(RETRY), "That wasn't saved. Please check your connection and try again."); assert.equal('notes' in (await p.db('user_schedules'))[0], false);
  await p.fill('#ep-end', '2027-07-08'); await p.click('#event-popup button', 'Save dates'); await p.untilToast(/Dates updated/);
  await p.cfg({ notesColumn: true }); await p.click('#event-popup button', 'Save note'); await p.untilToast(/Note saved/);
  assert.equal((await p.db('user_schedules'))[0].notes, 'bring sunscreen'); await p.reload(); await p.until(() => scheduleItems.length === 1 && scheduleItems[0].notes === 'bring sunscreen', 'note after reload');
  await p.ev(() => openEventPopup(scheduleItems[0].localId)); await p.fill('#event-popup textarea', ''); await p.click('#event-popup button', 'Save note'); await p.untilToast(/Note saved/); assert.equal((await p.db('user_schedules'))[0].notes, null, 'an emptied note is stored as no note');
});
t('#13 saving a camp (heart) fails, or removing it: the heart goes back', {}, async (p) => {
  await p.newFamily(8); await p.cfg({ fail: { 'user_saved_camps.insert': 1, 'user_saved_camps.delete': 1 } }); await p.openCamp(34);
  const heart = () => p.text('#detail-save-btn');
  await p.click('#detail-save-btn'); await p.untilToast(RETRY); assert.equal(await heart(), '♡'); assert.equal(await p.ev(() => savedCamps.size), 0);
  await p.click('#detail-save-btn'); await p.untilToast(/Saved ♥/); assert.equal(await heart(), '♥'); assert.equal((await p.db('user_saved_camps')).length, 1);
  await p.click('#detail-save-btn'); await p.untilToast(RETRY); assert.equal(await heart(), '♥');
  await p.click('#detail-save-btn'); await p.untilToast(/Removed from saved/); assert.equal((await p.db('user_saved_camps')).length, 0);
});
t('#13 the heart on a search card: same, and it survives a reload', {}, async (p) => {
  await p.newFamily(8); await p.ev(() => showPage('search')); await p.cfg({ fail: { 'user_saved_camps.insert': 1 } });
  await p.click('#camps-grid .save-btn'); await p.untilToast(RETRY); assert.equal(await p.count('#camps-grid .save-btn.saved'), 0);
  await p.click('#camps-grid .save-btn'); await p.untilToast(/Saved ♥/); assert.equal(await p.count('#camps-grid .save-btn.saved'), 1);
  await p.reload(); await p.until(() => document.querySelectorAll('#camps-grid .save-btn.saved').length === 1, 'saved after reload');
});
t('#13 the profile row fails at sign-up: says so; "Try again" finishes without a second account', {}, async (p) => {
  await p.cfg({ fail: { 'user_profiles.insert': 1 } }); await p.click('#nav-signup-btn'); await p.signUpForm();
  await p.until(() => /try again/i.test(document.querySelector('#signup-modal')?.textContent || ''), 'retry message'); assert.doesNotMatch(await p.toast(), /Welcome/); assert.equal((await p.db('user_profiles')).length, 0);
  await p.click('#signup-modal button', 'Try again'); await p.until(() => !!document.getElementById('first-child-modal'), 'child form');
  assert.deepEqual([(await p.db('user_profiles')).length, await p.ev(() => JSON.parse(localStorage.getItem('__fake_db')).users.length)], [1, 1]);
});
t('#13 "Clear My Data" fails: says so, still signed in, data still there; then works', {}, async (p) => {
  await p.newFamily(8); await p.ev(() => { window.confirm = () => true; }); await p.cfg({ fail: { 'user_schedules.delete': 1 } });
  await p.ev(() => deleteAccount()); await p.untilToast(RETRY);
  assert.deepEqual([await p.ev(() => !!currentUser && children.length), (await p.db('user_children')).length], [1, 1]);
  await p.ev(() => deleteAccount()); await p.untilToast(/has been cleared/); assert.deepEqual([(await p.db('user_children')).length, (await p.db('user_schedules')).length, (await p.db('user_profiles')).length], [0, 0, 0]);
});
t('#13 the calendar can\'t be read at login: says so, and no "Add your child first" over an unread calendar', {}, async (p) => {
  await p.newFamily(8); await p.logOut(); await p.cfg({ fail: { 'user_children.select': true } }); await p.openCamp(34); await p.click('#detail-cta-card button', 'Add to My Calendar');
  await p.click('#signup-modal span', 'Log in'); await p.logIn(); await p.untilToast(/couldn't load your calendar/i); assert.equal(await p.count('#first-child-modal, #add-sched-modal'), 0);
  await p.cfg({}); await p.reload(); await showsFamily(p);
});

// ---------------- #15 ----------------
// The links open in a new tab; the test checks the links and opens their addresses itself (a tab of its own can't be watched).
t('#15 sign-up names the Terms and Privacy Policy, linked to those pages; the form stays as it was', {}, async (p) => {
  await p.openCamp(8); await p.click('#detail-cta-card button', 'Add to My Calendar');
  assert.match((await p.text('#signup-modal')).replace(/\s+/g, ' '), /By creating an account you agree to the Terms and Privacy Policy/);
  assert.deepEqual(await p.ev(() => [].map.call(document.querySelectorAll('#signup-modal a'), (a) => [a.textContent, a.getAttribute('href'), a.target, a.rel])), [['Terms', '#terms', '_blank', 'noopener'], ['Privacy Policy', '#privacy', '_blank', 'noopener']]);
  await p.signUpForm(); await p.firstChild(); await p.until(() => !!document.getElementById('add-sched-modal'), 'the camp is still kept');
});
t('#15 the addresses #terms and #privacy open those pages; any other address opens the search page as before', {}, async (p) => {
  for (const [hash, id] of [['#terms', 'page-terms'], ['#privacy', 'page-privacy'], ['#other', 'page-search']]) { await p.ev((h) => { history.replaceState(null, '', '/' + h); }, hash); await p.reloadHere(); await p.until((x) => document.getElementById(x).classList.contains('active'), id, id); }
});
