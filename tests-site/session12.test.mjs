// Session 12 (Dec 5, 2026): clearer sign-in windows, the camp page's session count, the Privacy Policy update.
// Reset window: "Send reset link"; once sent, the form makes way for "Check your email", the address and one "Close" (Session 25; before: "Done").
// Set a new password: "Save new password"; saved, the parent is logged in with the reset link's own session.
// Plain messages only (the service's own words go to the console). Every sign-in window has its ✕; only sign-up keeps
// "Maybe later"; log-in has no "Cancel". The camp page's count follows its list (Session 27). In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, EMAIL, PASSWORD } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const PLAIN = "That didn't work. Try again.", RAW = /simulated|security purposes|different from the old|not confirmed|registered|invalid login/i;
const MAYA = 'maya.parent@example.test';
const newAccount = async (p, email) => { await p.signUp(email); await p.closeForm('add child'); await p.logOut(); };

// ---------------- 1. "Reset your password" ----------------
t('reset: "Send reset link"; once sent the form is gone, "Check your email" and the address show, one "Close" closes it; no "Cancel" anywhere', {}, async (p) => {
  await p.signin.openReset();
  let w = await p.signin.resetWindow();
  assert.equal(w.title, 'Reset your password'); assert.deepEqual(w.buttons, ['Close', 'Send reset link']); assert.equal(w.field, true);
  w = await p.signin.sendReset(MAYA);
  assert.equal(w.title, 'Check your email'); assert.equal(w.field, false, 'the form is gone');
  assert.equal(w.text, `We sent a reset link to ${MAYA}. It can take a few minutes; check your junk folder too. Close`);
  assert.deepEqual(w.buttons, ['Close', 'Close'], 'one Close, and the ✕'); assert.equal(w.focus, true, 'Close has the focus');
  assert.deepEqual(w.sentTo, [MAYA]);
  assert.doesNotMatch(w.text, /cancel/i);
  await p.signin.done(); assert.equal(await p.signin.resetWindow(), null);
});
t('reset: the ✕ closes it before and after sending; a wrong address says so in plain words ("Enter a valid email address.")', {}, async (p) => {
  await p.signin.openReset(); await p.signin.closeReset();
  await p.signin.openReset(); let w = await p.signin.sendReset('maya', { fails: true });
  assert.equal(w.error, 'Enter a valid email address.'); assert.deepEqual(w.sentTo, []);
  await p.signin.sendReset(MAYA); await p.signin.closeReset(); assert.equal(await p.signin.resetWindow(), null);
});
t('reset: when the service refuses, the plain message, never its own words; the form stays to try again', { fail: { 'auth.resetPasswordForEmail': 1 } }, async (p) => {
  await p.signin.openReset();
  let w = await p.signin.sendReset(MAYA, { fails: true });
  assert.equal(w.error, "That didn't work. Check the address and try again."); assert.doesNotMatch(w.text, RAW);
  assert.equal(w.title, 'Reset your password'); assert.deepEqual(w.buttons, ['Close', 'Send reset link']);
  w = await p.signin.sendReset(MAYA); assert.equal(w.title, 'Check your email');
});

// ---------------- 2. "Set a new password" (from the reset link) ----------------
t('the reset link: "Save new password"; saved, "Password changed. You\'re logged in." and the parent is logged in (calendar and saved camps), the new password works', {}, async (p) => {
  await p.signUp(MAYA); await p.addChild('Maya', '7'); await p.logOut();
  await p.signin.openResetLink(MAYA);
  assert.deepEqual(await p.signin.newPasswordWindow(), { title: 'Set a new password', buttons: ['Close', 'Save new password'], error: null });
  assert.equal(await p.signin.saveNewPassword('newsecret9'), "Password changed. You're logged in.");
  assert.equal(await p.signedIn(), true, 'logged in on the site');
  await p.go('profile'); let kids = []; for (let i = 0; i < 40 && !kids.length; i++) { kids = await p.readChildren(); if (!kids.length) await p.sleep(100); }
  assert.deepEqual(kids, ['Maya, 7'], 'their family is there');
  await p.logOut(); await p.logIn(MAYA, 'newsecret9'); assert.equal(await p.signedIn(), true);
});
const REFUSE = { fail: { 'auth.updateUser': 1 } };
t('the reset link: a refused save shows the plain message, the window stays; too short says so', {}, async (p) => {
  await newAccount(p, MAYA); await p.signin.openResetLink(MAYA, REFUSE);
  let w = await p.signin.saveNewPassword('abc', { fails: true }); assert.equal(w.error, 'Password must be at least 8 characters.');
  w = await p.signin.saveNewPassword('newsecret9', { fails: true });
  assert.equal(w.error, PLAIN); assert.doesNotMatch(JSON.stringify(w), RAW);
  assert.equal(await p.signin.saveNewPassword('newsecret9'), "Password changed. You're logged in.");
});

// ---------------- 3. One pattern for closing; plain messages in sign-up and log-in ----------------
t('every sign-in window has its ✕; log-in has no "Cancel"; only sign-up keeps "Maybe later"', {}, async (p) => {
  const w = await p.signin.windows();
  for (const k of ['signUp', 'logIn', 'reset']) assert.equal(w[k].close, 'Close', `${k}: ✕`);
  assert.deepEqual(w.signUp.buttons, ['Close', 'Create account', 'Log in', 'Maybe later']);
  assert.deepEqual(w.logIn.buttons, ['Close', 'Log in', 'Sign up free', 'Reset it'], 'no "Cancel"');
  assert.deepEqual(w.reset.buttons, ['Close', 'Send reset link']);
  await p.openLogIn(); await p.closeForm('log in');
});
t('log in: a wrong password says "That email and password don\'t match. Try again or reset your password."', {}, async (p) => {
  await newAccount(p, EMAIL);
  await p.logIn(EMAIL, 'wrong-one', { fails: true }); await p.untilLogInError();
  assert.equal(await p.logInError(), "That email and password don't match. Try again or reset your password.");
});
t('log in: any other refusal says "That didn\'t work. Try again.", never the service\'s words', { fail: { 'auth.signInWithPassword': 1 } }, async (p) => {
  await p.logIn(EMAIL, PASSWORD, { fails: true }); await p.untilLogInError();
  assert.equal(await p.logInError(), PLAIN);
});
t('sign up: an address that already has an account says "That email already has an account. Log in instead."; any other refusal the plain message', {}, async (p) => {
  await newAccount(p, EMAIL);
  await p.signUp(EMAIL, PASSWORD, { fails: true }); await p.untilSignUpError(/already has an account/);
  assert.equal(await p.signUpError(), 'That email already has an account. Log in instead.');
  await p.closeForm('sign up');
  await p.cfg({ fail: { 'auth.signUp': 1 } }); await p.signUp('new.parent@example.test', PASSWORD, { fails: true }); await p.untilSignUpError(/didn't work/);
  assert.equal(await p.signUpError(), PLAIN);
});

// ---------------- 4. The camp page's count (Session 27: what the list shows, no longer date ranges) ----------------
const CAMP33 = { id: 33, name: 'Skills Institute Soccer Camp – Magnuson (Seattle)' };
const season = (sessions) => ({ seasons: 'on', moreSeasons: { camp_seasons: [{ id: 201, camp_id: 33, season_year: 2027, status: 'confirmed', last_checked_at: '2026-12-01T03:00:00Z', notes: 'Full 2027 schedule posted' }],
  camp_sessions: sessions.map(([a, b, min, max], i) => ({ id: 2001 + i, camp_season_id: 201, start_date: a, end_date: b, age_min: min, age_max: max })) } });
const groups = (a, b) => [[a, b, 5, 7], [a, b, 8, 10], [a, b, 11, 13]];
t('3 age groups on each of 2 weeks: "6 sessions", as listed below (Session 27; before: "2 weeks")', season([...groups('2027-07-05', '2027-07-09'), ...groups('2027-07-12', '2027-07-16')]), async (p) => {
  await p.openCamp(CAMP33); const c = await p.campPage();
  assert.match(c.season, /· 6 sessions$/);
  assert.equal(c.sessions.length, 6, 'every age group is still listed');
});
t('longer sessions: every row counts (Session 27; before: date ranges)', season([['2027-07-05', '2027-07-16', 5, 9], ['2027-07-05', '2027-07-16', 10, 13], ['2027-07-19', '2027-07-30', 5, 9]]), async (p) => {
  await p.openCamp(CAMP33); assert.match((await p.campPage()).season, /· 3 sessions$/);
});
t('one date range for every group: the groups are counted; a single session: just the dates (Session 27)', season(groups('2027-07-05', '2027-07-09')), async (p) => {
  await p.openCamp(CAMP33); assert.match((await p.campPage()).season, /· 3 sessions$/);
  await p.cfg(season(groups('2027-07-05', '2027-07-09').slice(0, 1))); await p.forgetDatabase(); await p.reload(); await p.openCamp(CAMP33); assert.doesNotMatch((await p.campPage()).season, /·/);
});

// ---------------- 6. Privacy Policy ----------------
t('Privacy Policy: the new Formspree and Resend lines, camp owners who contact us, one-time links only for approved owners (Session 29)', {}, async (p) => {
  await p.openPrivacy(); const text = (await p.screen()).text;
  assert.match(text, /Formspree — delivers the forms camp owners send us to add a camp or change a camp's details/);
  assert.match(text, /Resend — sends account emails, such as password reset links/);
  assert.match(text, /camp owners send changes through a form, or, once we've approved them, by logging in with a one-time link we email them \(no password\)\. We review every change before it appears on the site\./);
  assert.match(text, /by our sign-in provider\) Camp owners who contact us: their name, work email, an optional phone number, and the camp details they send/);
  assert.match(text, /Send administrative information — such as password reset emails\s/); assert.doesNotMatch(text, /email login links/i);
  assert.match(text, /Last updated December 12, 2026/);
});

// ---------------- sizes, contrast and widths ----------------
for (const [w, h] of [[320, 640], [390, 844], [1280, 800]]) {
  t(`at ${w} px: every sign-in window and the reset confirmation: controls named and 44 px, contrast 4.5, nothing wider than the screen`, {}, async (p) => {
    await p.resize(w, h);
    const check = async (where) => { assert.deepEqual(await p.access(), { unnamed: [], small: [], faint: [] }, where); assert.ok((await p.screen()).width <= w, `${where}: wider than the screen`); };
    await p.openSignUp(); await check('sign up');
    await p.openLogIn(); await check('log in');
    await p.signin.openReset(); await check('reset');
    await p.signin.sendReset('a.very.long.address.for.a.parent@some-long-family-domain.example.test'); await check('check your email');
    await p.signin.done();
    await newAccount(p, MAYA); await p.signin.openResetLink(MAYA, REFUSE);
    await p.signin.saveNewPassword('newsecret9', { fails: true }); await check('new password, refused');
  });
}

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session12.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
