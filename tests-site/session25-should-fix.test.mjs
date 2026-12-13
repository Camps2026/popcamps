// Session 25 (Dec 11, 2026): the pre-launch "should fix" round. P's numbers:
// 1 the footer's year and the Terms date line; 2 used or expired emailed links; 3 the password-reset windows; 4 where the age
// warning sits; 5 the camp's link and ID on P's review page; 6 the age filter and camps with no ages; 7 logging out;
// 8 one camp-type list. Plus: N1 Privacy's #family links, N2 messages that stay, N3 closing "Set a new password" signs out.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE, EMAIL, PASSWORD } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve } = CAMP, { stem, orkila } = SAMPLE;
const ON = { seasons: 'on' }, LINK = { seasons: 'on', magicLink: 'click' };
const OWNER = 'owner@camp.test', ADMIN = 'p@popcamps.test', MAYA = 'maya.parent@example.test';
const approved = async (p, camp = stem) => { await p.owner.asP.invite(OWNER); await p.owner.asP.addOwner(OWNER, camp); await p.owner.asP.invite(ADMIN); await p.owner.asP.makeAdmin(ADMIN); };
const newAccount = async (p, email) => { await p.signUp(email); await p.closeForm('add child'); await p.logOut(); };
const EXPIRED = '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired';
const NINE = ['Sports', 'Arts', 'STEM', 'Outdoor / Nature', 'Music', 'Dance', 'Cooking', 'Academic', 'Variety'];

// ---------------- 1 ----------------
t('1 the footer shows this year; the Terms date line has the look of the Privacy one', {}, async (p) => {
  assert.equal(await p.footerCopyright(), `© ${new Date().getFullYear()} PopCamps`);
  await p.openPrivacy(); const privacy = await p.updatedLine('privacy');
  await p.scenery.openTerms(); const terms = await p.updatedLine('terms');
  assert.equal(privacy.text, 'Last updated December 12, 2026'); assert.equal(terms.text, 'Last updated December 12, 2026');
  assert.deepEqual(terms.look, privacy.look);
});
t('N1 Privacy\'s four links name and open #family', {}, async (p) => {
  await p.openPrivacy();
  assert.deepEqual(await p.privacyLinks(), Array(4).fill(['https://popcamps.one/#family', 'https://popcamps.one/#family']));
});

// ---------------- 2 ----------------
t('2 a used or expired link says so, offers a new reset link right there, and leaves a clean address', {}, async (p) => {
  await p.openAddress(EXPIRED);
  let w = await p.signin.resetWindow();
  assert.equal(w.title, 'This link doesn’t work anymore');
  assert.equal(w.sub, 'This link has expired or was already used. Enter your email and we’ll send a new link to reset your password.');
  assert.deepEqual(w.buttons, ['Close', 'Send reset link', 'Get a new login link']); assert.match(w.text, /Camp owner\? Get a new login link/);
  assert.equal(await p.address(), '', 'the error is gone from the address'); assert.equal(await p.onScreen(), 'home');
  w = await p.signin.sendReset(MAYA); assert.equal(w.title, 'Check your email'); assert.deepEqual(w.sentTo, [MAYA]); assert.doesNotMatch(w.text, /Camp owner/);
  await p.signin.done();
  await p.openCamp(steve); assert.equal(await p.address(), `#camp-${steve.id}`, 'page addresses work');
  await p.refresh(); assert.equal(await p.signin.resetWindow(), null, 'a refresh does not say it again'); assert.equal(await p.onScreen(), 'camp');
});
t('2 another link error: "This link didn’t work."; an error after the "?" too, keeping the rest; never the service\'s own words', {}, async (p) => {
  await p.openAddress('#error=server_error&error_code=unexpected_failure&error_description=Database+trouble');
  let w = await p.signin.resetWindow(); assert.match(w.sub, /^This link didn’t work\. Enter your email/); assert.doesNotMatch(JSON.stringify(w), /Database|server_error/);
  await p.openAddress('?utm_source=mail&error=access_denied&error_code=otp_expired'); w = await p.signin.resetWindow(); assert.match(w.sub, /expired/);
  const now = (await p.addressesSeen()).pop(); assert.match(now, /\?utm_source=mail$/);
});
t('2 the camp owner line opens the owner login; ordinary addresses and a search show no such window', {}, async (p) => {
  await p.openAddress(EXPIRED); await p.linkWindowOwner(); assert.equal(await p.address(), '#admin-login');
  for (const a of ['#search?name=error%3D', `#camp-${steve.id}`, '']) { await p.openAddress(a); assert.equal(await p.signin.resetWindow(), null, a); assert.equal(await p.address(), a); }
});
t('2 an expired link leaves a signed-in parent signed in', {}, async (p) => {
  await p.newFamily(); await p.openAddress(EXPIRED); assert.ok(await p.signin.resetWindow()); await p.signin.closeReset(); assert.equal(await p.signedIn(), true);
});

// ---------------- 3 ----------------
t('3 "Confirm new password": a mismatch says so and saves nothing; the message stays until something is typed; the same twice is saved', {}, async (p) => {
  await newAccount(p, MAYA); await p.signin.openResetLink(MAYA);
  const w = await p.signin.saveNewPassword('newsecret9', { fails: true, confirm: 'newsecret8' }); assert.equal(w.error, 'The passwords don’t match. Try again.');
  await p.sleep(4400); assert.equal(await p.newPasswordError(), 'The passwords don’t match. Try again.', 'N2 still there after 4 seconds');
  await p.typeNewPassword('newsecret7'); assert.equal(await p.newPasswordError(), null, 'N2 gone on typing');
  assert.equal(await p.signin.saveNewPassword('newsecret9'), "Password changed. You're logged in."); assert.equal(await p.signedIn(), true);
  await p.logOut(); await p.logIn(MAYA, 'newsecret9'); assert.equal(await p.signedIn(), true);
});
for (const how of ['x', 'outside']) t(`N3 "Set a new password" closed (${how}) without saving: signed out, on the page and underneath; the old password still works`, {}, async (p) => {
  await newAccount(p, MAYA); await p.signin.openResetLink(MAYA); assert.equal(await p.hasStoredSignIn(), true, 'the link signed them in');
  await p.closeNewPassword(how); await p.message(/Logged out/);
  assert.equal(await p.signedIn(), false); assert.equal(await p.hasStoredSignIn(), false); assert.deepEqual((await p.signOuts()).map((x) => x.scope), ['local']);
  await p.reload(); assert.equal(await p.signedIn(), false, 'also after coming back');
  await p.logIn(MAYA); assert.equal(await p.signedIn(), true);
});
t('N2 log in and reset: the message stays past 4 seconds and goes when something is typed; closing the window takes it away', {}, async (p) => {
  await newAccount(p, EMAIL); await p.logIn(EMAIL, 'wrong-one', { fails: true }); await p.untilLogInError();
  await p.sleep(4400); assert.equal(await p.logInErrorShown(), true); await p.typeLogInPassword('x'); assert.equal(await p.logInErrorShown(), false);
  await p.logIn(EMAIL, 'wrong-two', { fails: true }); await p.untilLogInError(); await p.closeForm('log in'); await p.openLogIn(); assert.equal(await p.logInErrorShown(), false, 'a new window starts clean'); await p.closeForm('log in');
  await p.signin.openReset(); await p.signin.sendReset('maya', { fails: true }); await p.sleep(4400); assert.equal(await p.resetErrorShown(), true);
  await p.typeResetEmail(MAYA); assert.equal(await p.resetErrorShown(), false);
});

// ---------------- 4 ----------------
t('4 the camp\'s age warning sits between the child picker and the dates; a session\'s own right under the sessions, one at a time', ON, async (p) => {
  await p.signUp(); await p.addChild('Maya', '8'); await p.addChild('Leo', '4', { from: 'profile' }); await p.addChild('Sam', '15', { from: 'profile' });
  await p.openCamp(stem); await p.tapAddToCalendar(); await p.untilOpen('add camp');
  assert.match(await p.ageWarning(), /^Sam is 15; this camp is/); assert.deepEqual(await p.ageWarningOrder(), ['children', 'warning', 'sessions', 'dates', 'button']);
  await p.scenery.tapSession(0); assert.match(await p.ageWarning(), /^Sam is 15; this session is for ages 5–11\. You can still add them\.$/);
  assert.deepEqual(await p.ageWarningOrder(), ['children', 'sessions', 'warning', 'dates', 'button']);
  await p.chooseChild('Maya'); assert.equal(await p.ageWarning(), null);
  await p.chooseChild('Leo'); assert.match(await p.ageWarning(), /^Leo is 4; this session/, 'the chosen session still counts');
});

// ---------------- 5 ----------------
t('5 each pending edit: the camp name opens its public page in a new tab, with its ID and city; a camp no longer there says so', LINK, async (p) => {
  const gone = { id: 99999 }; await approved(p); await p.owner.asP.addOwner(OWNER, gone);
  await p.owner.logIn(OWNER); await p.owner.sendRaw(stem.id, { listing: { description: 'Robots.' } }); await p.owner.sendRaw(gone.id, { listing: { description: 'Old' } });
  await p.owner.logOut(); await p.owner.logIn(ADMIN);
  const cards = await p.reviewCamps();
  assert.deepEqual(cards.find((c) => c.link), { name: stem.name, link: `#camp-${stem.id}`, target: '_blank', id: `Camp ID ${stem.id} · Issaquah` });
  assert.deepEqual(cards.find((c) => !c.link), { name: 'Camp ID 99999 (no longer listed)', link: null, target: null, id: null });
  for (const w of [320, 390, 1280]) { await p.resize(w, 844); assert.deepEqual(await p.access(), { unnamed: [], small: [], faint: [] }, `${w}`); assert.ok((await p.screen()).width <= w); }
});

// ---------------- 6 ----------------
t('6 a camp with no ages is left out when an age is chosen, and stays under "Any age"; "up to 14" and "5 and up" still count', { campPatch: { [steve.id]: { age_min: null, age_max: null }, [orkila.id]: { age_min: 0, age_max: 14 }, [CAMP.arena.id]: { age_min: 5, age_max: null } } }, async (p) => {
  const ids = async (age) => { await p.search({ age }); while (await p.moreButton()) await p.showMore(); return (await p.resultIds()).map(Number); };
  const any = await ids('Any'); for (const c of [steve, orkila, CAMP.arena]) assert.ok(any.includes(c.id), c.name);
  const one = await ids('1'); assert.equal(one.includes(steve.id), false, 'no ages: not for age 1'); assert.ok(one.includes(orkila.id)); assert.equal(one.includes(CAMP.arena.id), false);
  const eight = await ids('8'); assert.equal(eight.includes(steve.id), false, 'nor for any other age'); assert.ok(eight.includes(orkila.id)); assert.ok(eight.includes(CAMP.arena.id));
});
t('6 2027 sessions with ages count for a camp whose listing has none', { seasons: 'on', campPatch: { [stem.id]: { age_min: null, age_max: null } } }, async (p) => {
  await p.search({ age: '8' }); assert.ok((await p.resultIds()).includes(String(stem.id))); await p.search({ age: '15' }); assert.equal((await p.resultIds()).includes(String(stem.id)), false);
});

// ---------------- 7 ----------------
t('7 log out: home at once though the service is slow, this device only; a log-in right after waits and stays', { signOutDelay: 1500 }, async (p) => {
  await p.newFamily();
  const now = await p.logOutTap(); assert.equal(now.home, true, 'home right at the tap'); assert.match(now.account, /log in/i);
  await p.message(/Logged out\. See you soon!/); assert.deepEqual(await p.readCalendar(), {}, 'nothing of the family left');
  await p.logIn(); assert.equal(await p.signedIn(), true);
  assert.deepEqual(await p.signOuts(), [{ scope: 'local', done: true }]); assert.deepEqual((await p.logInCalls()).map((c) => c.duringSignOut), [false], 'the log-in waited for the log-out');
  await p.sleep(400); assert.equal(await p.hasStoredSignIn(), true); await p.reload(); assert.equal(await p.signedIn(), true);
});
t('7 from a camp page or the results too: the home page; without an answer from the service the sign-in is still gone', { fail: { 'auth.signOut': 1 } }, async (p) => {
  await p.newFamily(); await p.search({}); assert.equal(await p.onScreen(), 'results');
  await p.logOut(); assert.equal(await p.onScreen(), 'home'); assert.equal(await p.address(), ''); assert.equal(await p.hasStoredSignIn(), false);
  await p.reload(); assert.equal(await p.signedIn(), false);
});
for (const [who, email] of [['owner', OWNER], ['P', ADMIN]]) t(`7 the dashboard's Log out (${who}): home at once, never an empty dashboard`, { ...LINK, signOutDelay: 1200 }, async (p) => {
  await approved(p); await p.owner.logIn(email);
  const now = await p.logOutTap('dashboard'); assert.equal(now.home, true);
  await p.message(/Logged out/); assert.equal(await p.onScreen(), 'home'); assert.equal(await p.dashboardEntry(), null);
  await p.sleep(1400); assert.equal(await p.onScreen(), 'home'); assert.equal(await p.signedIn(), false);
});

// ---------------- 8 ----------------
t('8 one list of 9 types: the dashboard, both Change boxes and the old hidden form', LINK, async (p) => {
  assert.deepEqual(await p.oldListTypes(), NINE);
  await p.campOwner.choose('STEM Camp – Issaquah', stem); assert.deepEqual(await p.changeTypes(), [['', ...NINE], ['', ...NINE]]);
  await approved(p); await p.owner.logIn(OWNER); assert.deepEqual(await p.ownerTypes(), { value: 'STEM', options: NINE });
  await p.owner.edit({ fields: { type: 'Outdoor / Nature' } }); await p.owner.send();
  assert.deepEqual((await p.stored('camp_edit_requests'))[0].edits.listing, { camp_type: 'Outdoor / Nature' }, 'sent as the database writes it');
});
for (const type of ['Sports, Outdoor / Nature', 'Chess']) t(`8 a camp's own "${type}" stays chosen on the dashboard and is not sent as a change`, { ...LINK, campPatch: { [stem.id]: { camp_type: type } } }, async (p) => {
  await approved(p); await p.owner.logIn(OWNER); assert.deepEqual(await p.ownerTypes(), { value: type, options: [type, ...NINE] });
  assert.equal((await p.owner.send()).error, 'Nothing has changed yet.');
});
