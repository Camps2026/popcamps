// Session 31 (Dec 13, 2026): the page never says "saved" when the sign-in is over, and follows what other tabs do.
// B1 A sign-in that ended (other tab, other device): every change says nothing was changed and opens the log-in window.
// B2 Logged out, or another person logged in, in another tab: nothing of the old account stays on this one.
// B3 The reset link: only the tab it opened asks for a new password.
// B4 Hearts tapped while signed out are stored when the parent signs up or logs in, each once.
// B6 "Clear my data" signs out on this device also when the service doesn't answer.
// otherTab.* is the same browser's other tab (the stand-in's); told: false = this tab was asleep and heard nothing.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE, EMAIL } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, arena } = CAMP, { stem } = SAMPLE, J5 = '2027-07-05', J9 = '2027-07-09', S1 = `${steve.name} ${J5}|${J9}`;
const OTHER = 'zoe@example.test', OWNER = 'owner@camp.test', ADMIN = 'p@popcamps.test', OWNERS = { seasons: 'on', magicLink: 'click' };
const ENDED = /^You’ve been logged out, so nothing was changed\. Log in and try again\.$/, RETRY = /^That wasn't saved\. Please check your connection and try again\.$/, GONE = /^Nothing was saved: this is no longer in your account\. Please reload the page\.$/;
const TABLES = ['user_children', 'user_schedules', 'user_saved_camps', 'user_profiles'];
const everything = async (p) => { const out = {}; for (const x of TABLES) out[x] = await p.stored(x); return out; };
const family = async (p) => { await p.newFamily(); await p.tapHeart(steve); await p.message(/^Saved$/); };
const savedIds = async (p) => (await p.stored('user_saved_camps')).map((r) => r.camp_supabase_id).sort((a, b) => a - b);
const nothingLeft = async (p, ...words) => { assert.equal(await p.signedIn(), false); assert.deepEqual(await p.wordsLeft(...words), [], 'left in the page'); };

// ---------------- B1 ----------------
const CHANGES = {
  'a note': async (p) => { await p.openEntry('Maya', steve, J5); return () => p.saveNote('Maya', steve, J5, 'bring sunscreen', { stay: true }); },
  'registered': async (p) => () => p.markRegistered('Maya', steve, J5),
  'removing a camp': async (p) => () => p.removeEntry('Maya', steve, J5),
  'a heart': async (p) => { await p.openCamp(arena); return () => p.tapHeart(); },
  'removing a heart': async (p) => { await p.openCamp(steve); return () => p.tapHeart(); },
  'a child\'s name': async (p) => () => p.editChild('Maya', { name: 'Mia' }, { fails: true }),
  'removing a child': async (p) => () => p.removeChild('Maya', { fails: true }),
  'another child': async (p) => () => p.addChild('Leo', '6', { from: 'profile', fails: true }),
  'Clear my data': async (p) => () => p.clearData(),
};
for (const [what, ready] of Object.entries(CHANGES)) t(`B1 the sign-in has ended, then ${what}: nothing changed and the page says so; logging in brings everything back`, {}, async (p) => {
  await family(p); const was = await everything(p), act = await ready(p);
  await p.otherTab.logsOut({ told: false });
  await act().catch(() => {}); // the window it waits for has made way for the log-in window
  await p.message(ENDED); assert.ok(!(await p.messages()).some((m) => /Note saved|Marked as|Removed|^Saved$|Updated|added|cleared/.test(m)), JSON.stringify(await p.messages()));
  assert.deepEqual(await p.openForms(), ['log in']); assert.deepEqual(await everything(p), was); await nothingLeft(p, 'Maya');
  await p.logIn(); await p.message(/Welcome back/); await p.calendarIs({ Maya: [S1] }); assert.equal((await p.savedCamps()).length, 1);
});
t('B1 an expired sign-in that can\'t be renewed without a connection: the retry message, still signed in, nothing changed', {}, async (p) => {
  await family(p); const was = await everything(p); await p.openCamp(steve);
  await p.cfg({ fail: { 'auth.getSession': 1 } }); await p.tapHeart(); await p.message(RETRY);
  assert.equal(await p.heart(), true, 'the heart is back'); assert.equal(await p.signedIn(), true); assert.deepEqual(await everything(p), was);
  await p.tapHeart(); await p.message(/^Removed from saved$/); assert.deepEqual(await savedIds(p), []);
});
t('B1 an entry already removed on another device: a note says it isn\'t there; removing it just works', {}, async (p) => {
  await p.newFamily(); await p.removeStoredEntries();
  assert.match(await p.saveNote('Maya', steve, J5, 'hello', { stay: true }), GONE); await p.closeEntry();
  assert.match(await p.removeEntry('Maya', steve, J5), /^Removed from calendar$/); await p.calendarIs({ Maya: [] });
});
t('B1 another person is signed in by now: a change goes to nobody, and the page shows that person', {}, async (p) => {
  await p.owner.asP.invite(OTHER); await family(p); await p.openCamp(arena); const was = await everything(p);
  await p.otherTab.logsIn(OTHER, { told: false }); await p.tapHeart(); await p.message(/^Nothing was changed: you’re now logged in as zoe@example\.test\.$|^You’re now logged in as zoe@example\.test\.$/);
  assert.deepEqual(await everything(p), was); assert.deepEqual(await p.wordsLeft('Maya', EMAIL), []); assert.equal((await p.navBadgeSoon('Z')).initial, 'Z');
});

// ---------------- B2 ----------------
for (const told of [true, false]) t(`B2 logged out in another tab (${told ? 'heard at once' : 'noticed when coming back'}): the children, the windows and the email are gone; the page stays`, {}, async (p) => {
  await family(p); await p.openEntry('Maya', steve, J5);
  await p.otherTab.logsOut({ told }); if (!told) await p.backOnThisTab();
  await p.message(/^You’ve been logged out\.$/); assert.deepEqual(await p.openForms(), []); await nothingLeft(p, 'Maya', EMAIL);
  assert.equal(await p.address(), '#calendar', 'the same page'); assert.deepEqual(await p.readCalendar(), {});
});
for (const told of [true, false]) t(`B2 another parent logs in, in another tab (${told ? 'heard at once' : 'noticed when coming back'}): only their family shows`, {}, async (p) => {
  await p.signUp(OTHER); await p.addChild('Zed', '9'); await p.logOut(); await family(p); await p.go('profile');
  await p.otherTab.logsIn(OTHER, { told }); if (!told) await p.backOnThisTab();
  await p.message(/^You’re now logged in as zoe@example\.test\.$/); await p.childrenSoon(['Zed, 9']); assert.deepEqual(await p.wordsLeft('Maya', EMAIL), []);
});
t('B2 coming back while still signed in changes nothing, also without a connection', {}, async (p) => {
  await family(p); await p.go('profile'); await p.backOnThisTab(); await p.cfg({ fail: { 'auth.getSession': 1 } }); await p.backOnThisTab(); await p.sleep(200);
  assert.equal(await p.signedIn(), true); assert.deepEqual(await p.readChildren(), ['Maya, 8']);
});
t('B2 "Log out" here still says only its own message', {}, async (p) => { await family(p); await p.logOut(); await p.sleep(200); assert.deepEqual(await p.messages(), ['Logged out. See you soon!']); });

// ---------------- B2: the camp owner's dashboard and P's review page ----------------
// (Not checked: the person's own email typed in the owner login box stays there, hidden, as after "Log out" since Session 8.)
const staff = async (p) => { await p.owner.asP.invite(OWNER); await p.owner.asP.addOwner(OWNER, stem); await p.owner.asP.invite(ADMIN); await p.owner.asP.makeAdmin(ADMIN); await p.owner.asP.invite(OTHER); };
const homeNoDashboard = async (p) => { await p.untilScreen('search'); assert.equal(await p.address(), ''); assert.equal(await p.dashboardInMenu(), false, 'no dashboard in the menu'); };
for (const told of [true, false]) {
  const how = told ? 'heard at once' : 'noticed when coming back';
  t(`B2 the camp owner's dashboard, logged out in another tab (${how}): the home page, nothing typed is left, nothing is sent`, OWNERS, async (p) => {
    await staff(p); assert.equal((await p.owner.logIn(OWNER)).form, true); await p.owner.edit({ fields: { hours: '9am–4:44pm' } });
    await p.otherTab.logsOut({ told }); if (!told) await p.backOnThisTab();
    await p.message(/^You’ve been logged out\.$/); await homeNoDashboard(p); await nothingLeft(p, '9am–4:44pm');
    assert.deepEqual(await p.stored('camp_edit_requests'), []);
  });
  t(`B2 P's review page, logged out in another tab (${how}): the home page, no request or sender is left; it is still pending`, OWNERS, async (p) => {
    await staff(p); await p.owner.logIn(OWNER); await p.owner.edit({ fields: { hours: '9am–4:44pm' } }); await p.owner.send(); await p.owner.logOut();
    assert.equal((await p.owner.logIn(ADMIN)).admin, true); assert.equal((await p.owner.requests()).length, 1);
    await p.otherTab.logsOut({ told }); if (!told) await p.backOnThisTab();
    await p.message(/^You’ve been logged out\.$/); await homeNoDashboard(p); await nothingLeft(p, '9am–4:44pm', OWNER);
    assert.deepEqual((await p.stored('camp_edit_requests')).map((r) => r.status), ['pending']);
  });
}
t('B2 the dashboard, and a parent logs in, in another tab: the home page as that parent, no dashboard', OWNERS, async (p) => {
  await staff(p); await p.owner.logIn(OWNER); await p.owner.edit({ fields: { hours: '9am–4:44pm' } }); await p.otherTab.logsIn(OTHER);
  await p.message(/^You’re now logged in as zoe@example\.test\.$/); await homeNoDashboard(p); assert.equal((await p.navBadgeSoon('Z')).initial, 'Z'); assert.deepEqual(await p.wordsLeft('9am–4:44pm'), []);
});
t('B2 asleep, the sign-in ended: "Send for review" asks to log in again and sends nothing; "Approve" fails and publishes nothing', OWNERS, async (p) => {
  await staff(p); await p.owner.logIn(OWNER); await p.owner.edit({ fields: { hours: '9am–4:44pm' } }); await p.otherTab.logsOut({ told: false });
  await p.tapOwnerSend(); await p.message(/^Please log in again\.$/); assert.deepEqual(await p.stored('camp_edit_requests'), []);
  await p.owner.logIn(OWNER); await p.owner.edit({ fields: { hours: '9am–4:44pm' } }); await p.owner.send(); await p.owner.logOut(); await p.owner.logIn(ADMIN);
  await p.otherTab.logsOut({ told: false }); await p.tapApprove(); await p.untilReviewError(/still pending/); assert.deepEqual((await p.stored('camp_edit_requests')).map((r) => r.status), ['pending']);
});

// ---------------- B3 ----------------
t('B3 the reset link opened in another tab: this one doesn\'t ask for a password, signed in or not', {}, async (p) => {
  await family(p); await p.otherTab.opensResetLink(EMAIL); await p.sleep(300); assert.equal(await p.newPasswordOpen(), false); assert.equal(await p.signedIn(), true); await p.calendarIs({ Maya: [S1] });
  await p.logOut(); await p.otherTab.opensResetLink(EMAIL); await p.sleep(300); assert.equal(await p.newPasswordOpen(), false); assert.equal(await p.signedIn(), false);
});
t('B3 the link was another person\'s: this tab shows nothing of the old account', {}, async (p) => {
  await p.owner.asP.invite(OTHER); await family(p); await p.otherTab.opensResetLink(OTHER); await p.message(/^You’ve been logged out\.$/); assert.equal(await p.newPasswordOpen(), false); await nothingLeft(p, 'Maya', EMAIL);
});
t('B3 the tab opened from the link asks, once: a second link opened elsewhere doesn\'t ask here again', {}, async (p) => {
  await family(p); await p.logOut(); await p.signin.openResetLink(EMAIL); await p.signin.saveNewPassword('newsecret9'); await p.calendarIs({ Maya: [S1] });
  await p.otherTab.opensResetLink(EMAIL); await p.sleep(300); assert.equal(await p.newPasswordOpen(), false); assert.equal(await p.signedIn(), true);
});

// ---------------- B4 ----------------
const guest = async (p) => { await p.tapHeart(steve); await p.message(/^Saved$/); await p.tapHeart(arena); await p.message(/^Saved$/); };
t('B4 hearts tapped while signed out, then sign-up: stored, and there after a reload; one taken back is not', {}, async (p) => {
  await guest(p); await p.tapHeart(arena); await p.message(/Removed from saved/); await p.signUp(); await p.cancelChild(); await p.storedCount('user_saved_camps', 1);
  await p.reload(); await p.savedSoon([steve.name]);
});
t('B4 hearts, then log-in: added to the saved ones, each once', {}, async (p) => {
  await family(p); await p.logOut(); await guest(p); await p.logIn(); await p.storedCount('user_saved_camps', 2); await p.sleep(200);
  assert.equal(new Set(await savedIds(p)).size, 2); await p.savedSoon([steve.name, arena.name]);
});
t('B4 storing them fails: the hearts go off and the page says so', { fail: { 'user_saved_camps.insert': 1 } }, async (p) => {
  await guest(p); await p.signUp(); await p.message(RETRY); await p.cancelChild(); await p.savedSoon([]); assert.deepEqual(await savedIds(p), []);
});
t('B4 "Log out" takes the hearts with it: the next person doesn\'t get them', {}, async (p) => {
  await family(p); await p.logOut(); await p.signUp(OTHER); await p.cancelChild(); await p.sleep(200); assert.deepEqual((await p.accounts()).length, 2); assert.equal((await savedIds(p)).length, 1); await p.savedSoon([]);
});

// ---------------- B6 ----------------
t('B6 "Clear my data" when the service doesn\'t answer the sign-out: cleared, and signed out here, also after a reload', { fail: { 'auth.signOut': 1 } }, async (p) => {
  await family(p); await p.clearData(); await p.message(/has been cleared/); for (const x of TABLES) assert.deepEqual(await p.stored(x), [], x);
  await nothingLeft(p, 'Maya', EMAIL); assert.deepEqual((await p.signOuts()).map((x) => x.scope), ['local']); await p.reload(); assert.equal(await p.signedIn(), false);
});
