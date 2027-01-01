// Session 37 (Dec 17, 2026): the camp-owner audit fixes D-1 to D-5 and the one owner-login message.
// D-1 approving an older request while a newer one exists asks first. D-2 websites and registration links are checked (dashboard
// and Approve). D-3 the same changes are not sent twice. D-4 Enter in the owner login box presses the button. D-5 (database rule,
// modelled by the stand-in): an owner's request must be 'pending'. Login: one answer whether or not the email has a login.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const CFG = { seasons: 'on', magicLink: 'click' };
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { stem } = SAMPLE;
const OWNER = 'owner@camp.test', ADMIN = 'p@popcamps.test';
const OWNER_LINK = 'If this email has a camp owner login, a link is on its way. Nothing arrived? Email hello@popcamps.one.';
const NO_CONNECTION = 'That didn’t work. Check your connection and try again.';
const SITE_BAD = "Enter your camp's website, for example mycamp.org", REG_BAD = 'The registration link must be a web address, for example https://mycamp.org/register';
const WAITING = 'These changes are already waiting for review.', SENT = 'Changes sent for review!', APPROVED = 'Changes approved and published!';
const approved = async (p) => { await p.owner.asP.invite(OWNER); await p.owner.asP.addOwner(OWNER, stem); await p.owner.asP.invite(ADMIN); await p.owner.asP.makeAdmin(ADMIN); };
const requests = async (p) => (await p.stored('camp_edit_requests')).sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
const statuses = async (p) => (await requests(p)).map((r) => r.status);
const hours = async (p) => ((await p.stored('camp_seasons')).find((s) => String(s.camp_id) === String(stem.id)) || {}).hours;
// The owner sends hours 9am–4pm, then corrects them to 9am–5pm; then P logs in. Returns the two ids, older first.
async function twoRequests(p) {
  const o = p.owner; await approved(p); await o.logIn(OWNER);
  await o.edit({ fields: { hours: '9am–4pm' } }); assert.equal((await o.send()).message, SENT);
  await p.sleep(5);
  await o.edit({ fields: { hours: '9am–5pm' } }); assert.equal((await o.send()).message, SENT);
  await o.logOut(); await o.logIn(ADMIN);
  return (await requests(p)).map((r) => r.id);
}
const ASK_TEXT = (status) => new RegExp(`^A newer request for ${stem.name.replace(/[+]/g, '\\+')}, sent [A-Z][a-z]{2} \\d+, \\d+:\\d\\d [AP]M, ${status}\\. Approving this older one can undo its changes\\.$`);

// ---------------- D-1 ----------------
t('D-1 a newer request still waiting: Approve on the older one asks first; Cancel changes nothing; yes approves it', CFG, async (p) => {
  const [older, newer] = await twoRequests(p);
  const r = await p.approveRequest(older);
  assert.deepEqual({ ...r.asked, text: ASK_TEXT('is still waiting').test(r.asked.text) }, { title: 'Approve the older request?', text: true, buttons: ['Approve older request', 'Cancel'] });
  assert.deepEqual(await p.olderAnswer(false), { message: null, error: null });
  assert.deepEqual(await statuses(p), ['pending', 'pending'], 'Cancel: both still waiting');
  await p.approveRequest(older);
  assert.deepEqual(await p.olderAnswer(true, older), { message: APPROVED, error: null });
  assert.equal(await hours(p), '9am–4pm'); assert.deepEqual(await statuses(p), ['approved', 'pending']);
  assert.ok(newer);
});
t('D-1 the newer one approved first: the older one says "was already approved"; the newest alone never asks', CFG, async (p) => {
  const [older, newer] = await twoRequests(p);
  assert.deepEqual(await p.approveRequest(newer), { asked: null, message: APPROVED, error: null }, 'the newest: no question');
  assert.equal(await hours(p), '9am–5pm');
  const r = await p.approveRequest(older);
  assert.match(r.asked.text, ASK_TEXT('was already approved'));
  await p.olderAnswer(false); assert.deepEqual(await statuses(p), ['pending', 'approved']); assert.equal(await hours(p), '9am–5pm', 'Cancel keeps 5pm');
});
t('D-1 a newer request that was rejected does not count: no question', CFG, async (p) => {
  const [older] = await twoRequests(p);
  await p.rejectAsk(stem.name); await p.rejectAnswer(true);   // the top card: the newer one
  assert.deepEqual(await statuses(p), ['pending', 'rejected']);
  assert.deepEqual(await p.approveRequest(older), { asked: null, message: APPROVED, error: null });
  assert.equal(await hours(p), '9am–4pm');
});

// ---------------- D-2 ----------------
t('D-2 dashboard: a website that is not a web address, or emptied, is refused; a bad registration link too; nothing sent', CFG, async (p) => {
  const o = p.owner; await approved(p); await o.logIn(OWNER);
  await o.edit({ fields: { website: 'call us at 425-555-0100', regUrl: 'https://call us' } });
  let r = await o.send(); assert.deepEqual(r.problems.sort(), [REG_BAD, SITE_BAD].sort()); assert.equal(r.message, null);
  await o.edit({ fields: { website: '', regUrl: '' } });
  r = await o.send(); assert.deepEqual(r.problems, [SITE_BAD], 'emptied: refused, as in "Change my camp\'s info"');
  await o.edit({ fields: { website: 'javascript:alert(1)' } }); assert.deepEqual((await o.send()).problems, [SITE_BAD]);
  await o.edit({ fields: { website: 'https://arenasports.net', regUrl: 'arenasports.net/register' } }); assert.deepEqual((await o.send()).problems, ['The registration link must start with https://']);
  assert.equal((await p.stored('camp_edit_requests')).length, 0);
});
t('D-2 dashboard: "arenasports.org" is sent as https://arenasports.org; the same address without https is no change', CFG, async (p) => {
  const o = p.owner; await approved(p); await o.logIn(OWNER);
  await o.edit({ fields: { website: 'www.arenasports.net/camps/summer-camp/' } }); // the listing has https://www.arenasports.net/camps/summer-camp/
  assert.equal((await o.send()).error, 'Nothing has changed yet.');
  await o.edit({ fields: { website: 'arenasports.org', regUrl: 'https://arenasports.org/register' } }); assert.equal((await o.send()).message, SENT);
  const [req] = await requests(p);
  assert.deepEqual([req.edits.listing, req.edits.season], [{ website_url: 'https://arenasports.org' }, { registration_url: 'https://arenasports.org/register' }]);
});
t('D-2 Approve: a crafted website or registration link is refused (still pending); an older "mycamp.org" is published as https://', CFG, async (p) => {
  const o = p.owner; await approved(p); await o.logIn(OWNER);
  assert.equal(await o.sendRaw(stem.id, { listing: { website_url: 'call us at 425-555-0100' } }), null); await p.sleep(5);
  assert.equal(await o.sendRaw(stem.id, { season: { registration_url: 'https://call us' } }), null); await p.sleep(5);
  assert.equal(await o.sendRaw(stem.id, { listing: { website_url: 'arenasports.org' } }), null);
  await o.logOut(); await o.logIn(ADMIN);
  const [web, reg, plain] = (await requests(p)).map((r) => r.id);
  // the newest first (no question); then the older two, answering yes
  assert.deepEqual(await p.approveRequest(plain), { asked: null, message: APPROVED, error: null });
  assert.equal((await p.owner.storedCamp(stem.id)).website_url, 'https://arenasports.org');
  await p.approveRequest(reg); assert.deepEqual(await p.olderAnswer(true, reg), { message: null, error: `Checking the request failed: ${REG_BAD} The request is still pending.` });
  await p.approveRequest(web); assert.deepEqual(await p.olderAnswer(true, web), { message: null, error: 'Checking the request failed: The website isn’t a web address. The request is still pending.' });
  assert.deepEqual(await statuses(p), ['pending', 'pending', 'approved']);
  assert.equal((await p.owner.storedCamp(stem.id)).website_url, 'https://arenasports.org');
});

// ---------------- D-3 ----------------
t('D-3 the same changes again: "already waiting", nothing sent; also after a refresh; different changes are sent', CFG, async (p) => {
  const o = p.owner; await approved(p); await o.logIn(OWNER);
  await o.edit({ fields: { hours: '9am–4pm' }, add: [{ start: '2027-08-09', end: '2027-08-13', label: 'Session 7', ageMin: 5, ageMax: 11 }] }); assert.equal((await o.send()).message, SENT);
  let r = await o.send(); assert.deepEqual([r.message, r.error], [null, WAITING]);
  await p.refresh(); await p.untilScreen('owner'); await p.untilOwnerToolsRead();
  await o.edit({ fields: { hours: '9am–4pm' }, add: [{ start: '2027-08-09', end: '2027-08-13', label: 'Session 7', ageMin: 5, ageMax: 11 }] });
  r = await o.send(); assert.deepEqual([r.message, r.error], [null, WAITING], 'after a refresh: compared with the request still waiting');
  assert.equal((await p.stored('camp_edit_requests')).length, 1);
  await o.edit({ fields: { hours: '9am–5pm' } }); assert.equal((await o.send()).message, SENT, 'different changes: sent');
  assert.equal((await p.stored('camp_edit_requests')).length, 2);
});
t('D-3 after P rejects the request, the same changes can be sent again', CFG, async (p) => {
  const o = p.owner; await approved(p); await o.logIn(OWNER);
  await o.edit({ fields: { hours: '9am–4pm' } }); assert.equal((await o.send()).message, SENT);
  await o.logOut(); await o.logIn(ADMIN); await p.rejectAsk(stem.name); await p.rejectAnswer(true); await o.logOut();
  await o.logIn(OWNER); await o.edit({ fields: { hours: '9am–4pm' } }); assert.equal((await o.send()).message, SENT);
  assert.deepEqual(await statuses(p), ['rejected', 'pending']);
});

// ---------------- D-4 and the login message ----------------
t('D-4 Enter pressed twice quickly in the owner login box: one link, one answer', { latency: 400 }, async (p) => {
  assert.deepEqual(await p.ownerLogin.enterTwice('nobody@camp.test'), { links: 1, message: OWNER_LINK });
});
t('the owner login: the same answer with a login, without one, and for too many tries; no connection says so; the new intro', {}, async (p) => {
  assert.equal(await p.ownerLogin.intro(), 'Already manage a camp on PopCamps? Log in to update your listing.');
  assert.equal(await p.ownerLogin.ask('nobody@camp.test'), OWNER_LINK);
  await p.owner.asP.invite(OWNER); assert.equal(await p.ownerLogin.ask(OWNER), OWNER_LINK);
  await p.cfg({ fail: { 'auth.signInWithOtp': 'limit' } }); assert.equal(await p.ownerLogin.ask(OWNER), OWNER_LINK);
  await p.cfg({ fail: { 'auth.signInWithOtp': 'limit' } }); assert.equal(await p.ownerLogin.ask('nobody@camp.test'), OWNER_LINK);
  await p.cfg({ fail: { 'auth.signInWithOtp': 'network' } }); assert.equal(await p.ownerLogin.ask(OWNER), NO_CONNECTION);
  assert.deepEqual(await p.wordsLeft('couldn’t find a camp owner login', 'Login link sent', 'claimed'), []);
});

// ---------------- D-5 (the stand-in models the rule of session37-2-owner-requests-pending-2026-12-17.sql) ----------------
t('D-5 an owner\'s request straight to the database must be pending; before the rule it was stored', CFG, async (p) => {
  await approved(p); await p.owner.logIn(OWNER);
  assert.equal(await p.owner.sendRaw(stem.id, {}, 'approved'), '42501');
  assert.equal(await p.owner.sendRaw(stem.id, {}, 'rejected'), '42501');
  assert.equal(await p.owner.sendRaw(stem.id, { listing: { description: 'x' } }), null, 'pending: stored');
  await p.cfg({ ...CFG, rules: 'beforeD5' });
  assert.equal(await p.owner.sendRaw(stem.id, {}, 'approved'), null, 'the old rule stored it');
});
