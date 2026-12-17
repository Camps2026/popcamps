// Session 32 (Dec 13, 2026), from the pre-launch audit:
// F3 The Supabase code is one exact version, with its fingerprint (the browser refuses any other file).
// F7, B5 The owner login and the parents' windows say what is really wrong: no such login, too many tries, or no connection.
// Leaked passwords: sign-up and "Set a new password" refuse a password known from a data leak. Only 5 characters of its code
//   leave the page; when the service is down or slow, the parent goes on.
// F4 Fields stop at a length. Logging out empties the owner login box.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, SAMPLE, EMAIL, CAMP } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const HTML = fs.readFileSync(process.env.SITE_INDEX || new URL('../index.html', import.meta.url), 'utf8');
const LEAK = 'This password has appeared in a data leak. Please choose a different one.', MANY = 'Too many tries. Wait a few minutes and try again.', BAD = 'password1', GOOD = 'quiet-otter-42';
const five = (w) => crypto.createHash('sha1').update(w).digest('hex').toUpperCase().slice(0, 5);
const OWNER = 'owner@camp.test', { stem } = SAMPLE;
const OWNER_LINK = 'If this email has a camp owner login, a link is on its way. Nothing arrived? Email hello@popcamps.one.'; // Session 37

// ---------------- F3 ----------------
test('F3 the Supabase code: one exact version, its fingerprint, and nothing else from that address', () => {
  const tags = HTML.match(/<script[^>]*jsdelivr[^>]*>/g); assert.equal(tags.length, 1);
  assert.match(tags[0], /^<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@\d+\.\d+\.\d+\/dist\/umd\/supabase\.js" integrity="sha384-[A-Za-z0-9+/]{64}" crossorigin="anonymous">$/);
});

// ---------------- F7, B5 ----------------
t('F7 the owner login: no login for this email, too many tries, no connection, sent', {}, async (p) => {
  // Session 37: the same answer with or without a login, and for too many tries; only a lost connection is said as such
  assert.equal(await p.ownerLogin.ask('nobody@camp.test'), OWNER_LINK);
  await p.cfg({ fail: { 'auth.signInWithOtp': 'limit' } }); assert.equal(await p.ownerLogin.ask(OWNER), OWNER_LINK);
  await p.cfg({ fail: { 'auth.signInWithOtp': 'network' } }); assert.equal(await p.ownerLogin.ask(OWNER), 'That didn’t work. Check your connection and try again.');
  await p.cfg({}); await p.owner.asP.invite(OWNER); assert.equal(await p.ownerLogin.ask(OWNER), OWNER_LINK);
});
t('B5 too many tries: sign-up, log-in, reset link and new password say to wait', {}, async (p) => {
  await p.cfg({ fail: { 'auth.signUp': 'limit', 'auth.signInWithPassword': 'limit', 'auth.resetPasswordForEmail': 'limit' } });
  await p.signUp(EMAIL, GOOD, { fails: true }); await p.untilSignUpError(/./); assert.equal(await p.signUpError(), MANY);
  await p.logIn(EMAIL, GOOD, { fails: true }); await p.untilLogInError(); assert.equal(await p.logInError(), MANY); await p.closeForm('log in');
  await p.signin.openReset(); await p.signin.sendReset(EMAIL, { fails: true }); assert.equal(await p.forgotError(), MANY); await p.signin.closeReset();
  await p.cfg({}); await p.signUp(EMAIL, GOOD); await p.cancelChild(); await p.logOut(); await p.signin.openResetLink(EMAIL, { fail: { 'auth.updateUser': 'limit' } });
  assert.equal((await p.signin.saveNewPassword('brave-heron-77', { fails: true })).error, MANY);
});

// ---------------- leaked passwords ----------------
t('a leaked password at sign-up: says so, marks the field, no account; another one works; only 5 characters are sent', { leaked: [BAD] }, async (p) => {
  await p.signUp(EMAIL, BAD, { fails: true }); await p.untilSignUpError(/./); assert.equal(await p.signUpError(), LEAK);
  assert.equal((await p.scenery.marked()).length, 1); assert.deepEqual(await p.accounts(), []);
  await p.signUp(EMAIL, GOOD); assert.equal((await p.accounts()).length, 1); assert.deepEqual(p.passwordQuestions(), [five(BAD), five(GOOD)]);
});
t('a leaked password at "Set a new password": says so, nothing saved; another one is saved', { leaked: [BAD] }, async (p) => {
  await p.signUp(EMAIL, GOOD); await p.cancelChild(); await p.logOut(); await p.signin.openResetLink(EMAIL);
  assert.equal((await p.signin.saveNewPassword(BAD, { fails: true })).error, LEAK); assert.equal(await p.storedPassword(EMAIL), GOOD);
  assert.equal(await p.signin.saveNewPassword('brave-heron-77'), "Password changed. You're logged in."); assert.equal(await p.storedPassword(EMAIL), 'brave-heron-77');
});
t('a password too short is refused before anything is asked; logging in never asks', { leaked: [BAD] }, async (p) => {
  await p.signUp(EMAIL, 'abc', { fails: true }); await p.untilSignUpError(/at least 8/); await p.owner.asP.invite(EMAIL, BAD); await p.logIn(EMAIL, BAD); assert.equal(await p.signedIn(), true); assert.deepEqual(p.passwordQuestions(), []);
});
for (const how of ['down', 'slow']) t(`the leak service is ${how}: the sign-up goes on (within 3 seconds)`, { leaked: how }, async (p) => {
  const t0 = Date.now(); await p.signUp(EMAIL, BAD); assert.equal((await p.accounts()).length, 1); assert.ok(Date.now() - t0 < 4500); assert.equal(await p.signedIn(), true);
});
t('the window closed while the password is being checked: no account, no new password', { leaked: 'slow' }, async (p) => {
  await p.closeSignUpWhileSending(EMAIL, GOOD); await p.sleep(3300); assert.deepEqual(await p.accounts(), []); assert.equal(await p.signedIn(), false);
  await p.owner.asP.invite(EMAIL, GOOD); await p.signin.openResetLink(EMAIL); await p.closeNewPasswordWhileSending('brave-heron-77'); await p.sleep(3300);
  assert.equal(await p.storedPassword(EMAIL), GOOD); assert.equal(await p.hasStoredSignIn(), false, 'signed out again');
});

// ---------------- F4 ----------------
t('F4 a long text stops at the limit: child, note, sign-up email', {}, async (p) => {
  await p.openSignUp(); assert.deepEqual(await p.pasteLong('signup-email'), { 'signup-email': 254 }); await p.signUp(OWNER, GOOD);
  assert.deepEqual(await p.pasteLong('child-name'), { 'child-name': 40 }); await p.cancelChild(); await p.logOut();
  await p.newFamily(); await p.openEditChild('Maya'); assert.deepEqual(await p.pasteLong('edit-child-name'), { 'edit-child-name': 40 }); await p.closeForm('edit child');
  await p.openEntry('Maya', CAMP.steve, '2027-07-05'); assert.deepEqual(await p.pasteLong('popup-note'), { 'popup-note': 1000 });
});
t('F4 the camp owner forms: add, change and the dashboard', { seasons: 'on', magicLink: 'click' }, async (p) => {
  await p.campOwner.openAdd(); assert.deepEqual(await p.pasteLong('add-camp-name', 'add-website', 'add-sender-name', 'add-sender-email'), { 'add-camp-name': 120, 'add-website': 300, 'add-sender-name': 80, 'add-sender-email': 254 });
  await p.openAddress(`#owners-change-${stem.id}`);
  assert.deepEqual(await p.pasteLong(['change-field', 'camp_name'], ['change-field', 'website_url'], ['change-field', 'city_state'], ['change-field', 'description'], 'change-sender-name', 'change-sender-email', 'change-sender-phone'),
    { camp_name: 120, website_url: 300, city_state: 60, description: 2000, 'change-sender-name': 80, 'change-sender-email': 254, 'change-sender-phone': 30 });
  await p.owner.asP.invite(OWNER); await p.owner.asP.addOwner(OWNER, stem); await p.owner.logIn(OWNER);
  assert.deepEqual(await p.pasteLong('owner-name', 'owner-website', 'owner-city', 'owner-description', 'owner-hours', 'owner-reg-text', 'owner-reg-url', 'owner-week-label'),
    { 'owner-name': 120, 'owner-website': 300, 'owner-city': 60, 'owner-description': 2000, 'owner-hours': 100, 'owner-reg-text': 100, 'owner-reg-url': 300, 'owner-week-label': 100 });
});

// ---------------- the owner login box ----------------
for (const how of ['Log out', 'another tab']) t(`the owner login box is empty after logging out (${how})`, { seasons: 'on', magicLink: 'click' }, async (p) => {
  await p.owner.asP.invite(OWNER); await p.owner.asP.addOwner(OWNER, stem); await p.owner.logIn(OWNER); assert.deepEqual(await p.ownerLogin.box(), { email: OWNER, message: OWNER_LINK });
  if (how === 'Log out') await p.owner.logOut(); else { await p.otherTab.logsOut(); await p.untilScreen('search'); }
  assert.deepEqual(await p.ownerLogin.box(), { email: '', message: null }); assert.deepEqual(await p.wordsLeft(OWNER), []);
});
