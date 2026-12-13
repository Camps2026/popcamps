// Session 31a (Dec 12, 2026): a new password needs at least 8 characters, in the page as in Supabase (P set it to 8).
// - Sign-up and "Set a new password" say "Min. 8 characters"; a shorter one says so, marks the field and saves nothing.
// - Logging in never checks the length: an account with an older, shorter password still works.
// The stand-in refuses under 8 too, as the live setting does. In plain actions only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, EMAIL } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const SEVEN = 'seven77', EIGHT = 'eight888', HINT = 'Min. 8 characters', SHORT = 'Password must be at least 8 characters.';
const oneRed = async (p) => { const m = await p.scenery.marked(); assert.equal(m.length, 1, JSON.stringify(m)); assert.match(m[0].outline, /^solid 2px rgb\(/); };

t('sign-up: 7 characters say so, the field is marked and no account is made; 8 work', {}, async (p) => {
  await p.signUp(EMAIL, SEVEN, { fails: true }); await p.untilSignUpError(/./);
  const b = await p.passwordBox('sign up'); assert.equal(b.hint, HINT); assert.equal(b.message, SHORT); await oneRed(p);
  assert.equal((await p.accounts()).length, 0, 'no account'); assert.equal(await p.signedIn(), false);
  await p.signUp(EMAIL, EIGHT); assert.equal((await p.accounts()).length, 1); assert.equal(await p.signedIn(), true);
});
t('"Set a new password": 7 characters say so and the old password stays; 8 are saved and work', {}, async (p) => {
  await p.signUp(EMAIL, 'old-secret'); await p.cancelChild(); await p.logOut(); await p.signin.openResetLink(EMAIL);
  const w = await p.signin.saveNewPassword(SEVEN, { fails: true }); assert.equal(w.error, SHORT); assert.equal((await p.passwordBox('new password')).hint, HINT); await oneRed(p);
  await p.closeNewPassword(); await p.logIn(EMAIL, SEVEN, { fails: true }); await p.untilLogInError(); await p.logIn(EMAIL, 'old-secret'); assert.equal(await p.signedIn(), true, 'the old one still works');
  await p.logOut(); await p.signin.openResetLink(EMAIL);
  assert.equal(await p.signin.saveNewPassword(EIGHT), "Password changed. You're logged in."); await p.logOut(); await p.logIn(EMAIL, EIGHT); assert.equal(await p.signedIn(), true);
});
t('an account with an older, shorter password still logs in', {}, async (p) => {
  await p.owner.asP.invite(EMAIL, 'six666'); await p.logIn(EMAIL, 'six666'); assert.equal(await p.signedIn(), true);
});
t('at 320 px both forms fit: the hint and the message are whole and on screen', {}, async (p) => {
  await p.resize(320, 640); const FITS = { hint: HINT, hintFits: true, sideways: false, message: SHORT, messageFits: true };
  await p.signUp(EMAIL, SEVEN, { fails: true }); await p.untilSignUpError(/./); assert.deepEqual(await p.passwordBox('sign up'), FITS);
  await p.signUp(EMAIL, EIGHT); await p.signin.openResetLink(EMAIL); await p.signin.saveNewPassword(SEVEN, { fails: true }); assert.deepEqual(await p.passwordBox('new password'), FITS);
});
