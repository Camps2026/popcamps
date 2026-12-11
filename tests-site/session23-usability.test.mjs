// Session 23 (Dec 11, 2026): five fixes from the usability test.
// 1. An owner whose latest edit was rejected sees it on the dashboard ("Your last changes were not published …"), until they send again.
// 2. P's "Reject" asks first ("Reject these changes?"); Cancel leaves the request pending. Approve & publish does not ask.
// 3. "Add to my calendar": the usual child is still preselected; a child outside the camp's ages (or the chosen session's)
//    gets a short warning, and adding still works. No ages listed: no warning.
// 4. A signed-in owner (or P) is no longer pulled to the dashboard from every page: only right after signing in, or at
//    #owner / #admin. The menu's "Camp dashboard" ("Review edits" for P) leads back.
// 5. A fresh magic link and a fresh invite link still open the dashboard, even though Supabase clears the address at once.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve } = CAMP, { stem, orkila } = SAMPLE;
const CFG = { seasons: 'on', magicLink: 'click' };
const OWNER = 'owner@camp.test', ADMIN = 'p@popcamps.test';
const approved = async (p) => { await p.owner.asP.invite(OWNER); await p.owner.asP.addOwner(OWNER, stem); await p.owner.asP.invite(ADMIN); await p.owner.asP.makeAdmin(ADMIN); };
const requests = async (p) => (await p.stored('camp_edit_requests')).map((r) => r.status);
const J5 = '2027-07-05', J9 = '2027-07-09';

// ---------------- 1 + 2: rejected edits ----------------
t('1+2 P\'s Reject asks first (Cancel keeps it pending); the owner then sees "not published" until they send again', CFG, async (p) => {
  const o = p.owner;
  await approved(p);
  assert.deepEqual(await o.logIn(OWNER), { owner: true, admin: false, form: true });
  assert.deepEqual(await p.ownerBanners(), { rejected: false, pending: false, rejectedText: 'Your last changes were not published. Your live listing is unchanged. Email hello@popcamps.one if you have questions.' }, 'no banner before any request');
  await o.edit({ fields: { hours: '9am–4pm' } }); assert.equal((await o.send()).message, 'Changes sent for review!');
  await o.logOut();

  assert.deepEqual(await o.logIn(ADMIN), { owner: false, admin: true, form: false });
  const ask = await p.rejectAsk(stem.name);
  assert.deepEqual({ ...ask, text: ask.text.includes('The owner will see that they were not published.') }, { title: 'Reject these changes?', text: true, buttons: ['Reject changes', 'Cancel'], messages: [] }, 'asks; nothing rejected yet');
  assert.deepEqual(await requests(p), ['pending']);
  await p.rejectAnswer(false);
  assert.deepEqual(await requests(p), ['pending'], 'Cancel: still pending');
  assert.equal((await o.requests()).length, 1, 'still on the review page');
  await p.rejectAsk(stem.name); await p.rejectAnswer(true);
  assert.deepEqual(await requests(p), ['rejected']);
  await o.logOut();

  await o.logIn(OWNER);
  const b = await p.ownerBanners();
  assert.deepEqual([b.rejected, b.pending], [true, false], 'the owner is told; nothing under review');
  await p.refresh(); await p.untilScreen('owner');
  assert.deepEqual([(await p.ownerBanners()).rejected, (await p.ownerBanners()).pending], [true, false], 'still there after a refresh');
  await o.edit({ fields: { hours: '9am–5pm' } }); assert.equal((await o.send()).message, 'Changes sent for review!');
  let a = await p.ownerBanners(); assert.deepEqual([a.rejected, a.pending], [false, true], 'a new request: "under review" instead');
  await p.refresh(); await p.untilScreen('owner'); await p.untilOwnerToolsRead();
  a = await p.ownerBanners(); assert.deepEqual([a.rejected, a.pending], [false, true], 'and after a refresh');
});

t('2 Approve & publish does not ask', CFG, async (p) => {
  const o = p.owner;
  await approved(p); await o.logIn(OWNER);
  await o.edit({ fields: { hours: '9am–4pm' } }); await o.send(); await o.logOut();
  await o.logIn(ADMIN);
  assert.equal((await o.review(stem.name, 'approve')).message, 'Changes approved and published!');
  assert.deepEqual(await requests(p), ['approved']);
});

// ---------------- 3: age check when adding to the calendar ----------------
t('3 two children, the camp is for ages 4–12: the usual child (the active one) is preselected with the warning; Maya (8): none; adding Sam still works', {}, async (p) => {
  await p.signUp(); await p.addChild('Maya', '8'); await p.addChild('Sam', '15', { from: 'profile' });
  await p.openCamp(steve); await p.tapAddToCalendar(); await p.untilOpen('add camp');
  assert.equal((await p.chosenChild())[0], 'Sam', 'the active child (the one added last), as before');
  assert.equal(await p.ageWarning(), 'Sam is 15; this camp is for ages 4–12. You can still add them.');
  await p.chooseChild('Maya'); assert.equal(await p.ageWarning(), null, 'Maya (8) fits: no warning');
  await p.chooseChild('Sam'); assert.equal(await p.ageWarning(), 'Sam is 15; this camp is for ages 4–12. You can still add them.', 'picked again: back');
  assert.equal(await p.addToCalendar('Sam', J5, J9), 'Added to Sam\'s calendar');
});

t('3 no child fits: the usual child is still preselected and the warning shows at once (no "Please select a child first" at the end)', {}, async (p) => {
  await p.signUp(); await p.addChild('Sam', '15'); await p.addChild('Ava', '16', { from: 'profile' });
  await p.openCamp(steve); await p.tapAddToCalendar(); await p.untilOpen('add camp');
  assert.equal((await p.chosenChild())[0], 'Ava', 'the active child, as before (not nobody)');
  assert.equal(await p.ageWarning(), 'Ava is 16; this camp is for ages 4–12. You can still add them.');
  assert.equal(await p.addToCalendar('Ava', J5, J9), 'Added to Ava\'s calendar');
});

t('3 one child: no picker, the warning shows at once', {}, async (p) => {
  await p.signUp(); await p.addChild('Sam', '15');
  await p.openCamp(steve); await p.tapAddToCalendar(); await p.untilOpen('add camp');
  assert.equal(await p.ageWarning(), 'Sam is 15; this camp is for ages 4–12. You can still add them.');
});

t('3 a session with its own ages: a 4-year-old fits the camp (3½–11) but not a 5–11 session; the 3½–11 session is fine', { seasons: 'on' }, async (p) => {
  await p.signUp(); await p.addChild('Leo', '4');
  await p.openCamp(stem); await p.tapAddToCalendar(); await p.untilOpen('add camp');
  assert.equal(await p.ageWarning(), null, 'the camp as a whole: fits');
  await p.scenery.tapSession(0);
  assert.equal(await p.ageWarning(), 'Leo is 4; this session is for ages 5–11. You can still add them.');
  await p.scenery.tapSession(5);
  assert.equal(await p.ageWarning(), null, 'the 3½–11 session: fits');
});

t('3 a camp with no ages listed: no warning', { campPatch: { [steve.id]: { age_min: null, age_max: null } } }, async (p) => {
  await p.signUp(); await p.addChild('Sam', '15');
  await p.openCamp(steve); await p.tapAddToCalendar(); await p.untilOpen('add camp');
  assert.equal(await p.ageWarning(), null);
});

// ---------------- 4 + 5: owners and P can browse; sign-in links still open the dashboard ----------------
t('4 a signed-in owner opens a camp link, a contact link and the home page and stays there; "Camp dashboard" leads back; a refresh on #owner stays', CFG, async (p) => {
  const o = p.owner;
  await approved(p);
  assert.deepEqual(await o.logIn(OWNER), { owner: true, admin: false, form: true }, 'signing in: the dashboard, as before');
  assert.equal(await p.dashboardEntry(), 'Camp dashboard');
  for (const [hash, screen] of [[`#camp-${steve.id}`, 'camp'], [`#contact-${orkila.id}`, null], ['', 'home']]) {
    await p.openAddress(hash); await p.untilOwnerToolsRead(); await p.sleep(300);
    const on = await p.onScreen();
    if (screen) assert.equal(on, screen, `${hash || 'home'}: stays`); else assert.notEqual(on, 'owner', `${hash}: not the dashboard`);
  }
  await p.openDashboard(); assert.equal(await p.onScreen(), 'owner'); assert.equal(await p.address(), '#owner');
  await p.refresh(); await p.untilScreen('owner');
  assert.equal(await p.address(), '#owner', 'a refresh on the dashboard stays there');
  await o.logOut(); assert.equal(await p.dashboardEntry(), null, 'logged out: no menu entry');
});

t('4 P (admin): browsing works too, and "Review edits" opens the review page', CFG, async (p) => {
  const o = p.owner;
  await approved(p);
  assert.deepEqual(await o.logIn(ADMIN), { owner: false, admin: true, form: false });
  await p.openAddress(`#camp-${steve.id}`); await p.untilOwnerToolsRead(); await p.sleep(300);
  assert.equal(await p.onScreen(), 'camp');
  assert.equal(await p.dashboardEntry(), 'Review edits');
  await p.openDashboard(); assert.equal(await p.onScreen(), 'admin'); assert.equal(await p.address(), '#admin');
  await p.refresh(); await p.untilScreen('admin');
});

t('4 a parent (not an owner) sees no dashboard entry', {}, async (p) => {
  await p.signUp(); await p.addChild('Maya', '8');
  assert.equal(await p.dashboardEntry(), null);
});

for (const type of ['magiclink', 'invite']) {
  t(`5 a fresh ${type} link opens the owner dashboard (the address is cleared at once, before the page reads it)`, CFG, async (p) => {
    await approved(p);
    await p.openSignInLink(OWNER, type, CFG); await p.untilScreen('owner');
    assert.equal(await p.owner.formShown(), true);
    assert.equal(await p.address(), '#owner');
    // the same owner later opens a camp link: stays on the camp
    await p.openAddress(`#camp-${steve.id}`); await p.untilOwnerToolsRead(); await p.sleep(300);
    assert.equal(await p.onScreen(), 'camp');
  });
}

t('5 a fresh magic link for P opens the review page', CFG, async (p) => {
  await approved(p);
  await p.openSignInLink(ADMIN, 'magiclink', CFG); await p.untilScreen('admin');
});
