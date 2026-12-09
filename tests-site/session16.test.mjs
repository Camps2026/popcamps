// Session 16 (Dec 7, 2026): scenery on every page and one way to do each thing. The approved drawings (camp headers by type,
// the mini scene, the empty screens, the footer treeline) are checked path by path against scenery-design-paths.json, made
// from the design files themselves. Then the consistency fixes (Part B) and the signed-in fixes (Part C).
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const DESIGN = JSON.parse(fs.readFileSync(new URL('./scenery-design-paths.json', import.meta.url), 'utf8'));
const ON = { motion: 'on' }, REDUCE = { motion: 'reduce' };
const { stem, orkila } = SAMPLE, SENDER = { name: 'Dana Director', email: 'dana@arenasports.net' };
const DEEP = 'rgb(20, 52, 48)', PILL = 'rgb(218, 232, 226)', WASH = 'rgba(20, 52, 48, 0.42)';
const asType = (type, extra = {}) => ({ campPatch: { [orkila.id]: { camp_type: type } }, ...extra });
// The longest camp name on the site (90 letters, Nov 24 backup) and the place line "Multiple Locations, WA"
const LONGEST = 'Seattle Parks & Recreation – Specialized Programs Overnight Camp (Youth with Disabilities)';
const sameWeek = { seasons: 'on', moreSeasons: { camp_seasons: [{ id: 301, camp_id: 33, season_year: 2027, status: 'confirmed', last_checked_at: '2026-12-01T03:00:00Z', notes: 'Full 2027 schedule posted' }],
  camp_sessions: [{ id: 3001, camp_season_id: 301, start_date: '2027-07-12', end_date: '2027-07-16', label: 'Soccer skills and a very long theme name that needs two lines on a phone', age_min: 5, age_max: 12 },
    { id: 3002, camp_season_id: 301, start_date: '2027-07-12', end_date: '2027-07-16', label: 'Goalkeepers', age_min: 5, age_max: 12 },
    { id: 3003, camp_season_id: 301, start_date: '2027-07-19', end_date: '2027-07-23', label: 'Week 2', age_min: 5, age_max: 12 }] } };
const SKILLS = { id: 33, name: 'Skills Institute Soccer Camp – Magnuson (Seattle)' };

// ---- Part A: the drawings ----
const TYPES = [['Sports', 'Sports'], ['STEM', 'STEM'], ['Science', 'STEM'], ['Arts & Crafts', 'Arts'], ['Music', 'Music'], ['Academic', 'Academic'], ['Chess', 'Academic'],
  ['Dance', 'Dance'], ['Cooking', 'Cooking'], ['Outdoor / Nature', 'Outdoor'], ['Variety', 'Variety'], ['Neurodiversity', 'Variety']];
for (const [type, art] of TYPES) {
  t(`camp page of a ${type} camp: the approved ${art} drawing, path for path, behind the header; hidden from screen readers`, asType(type), async (p) => {
    await p.openCamp(orkila); const h = await p.scenery.header();
    assert.equal(h.id, art); assert.deepEqual(h.d, DESIGN.headers[art]); assert.equal(h.hidden, true); assert.equal(h.first, true); assert.deepEqual(h.touching, []);
  });
}
t('a provider page (several programs): its own type drawing behind the header', {}, async (p) => {
  await p.scenery.openProvider(1837); const h = await p.scenery.header('umbrella');
  assert.equal(h.id, 'Arts'); assert.deepEqual(h.d, DESIGN.headers.Arts); assert.deepEqual(h.touching, []);
});
for (const w of [320, 390, 1280]) {
  t(`at ${w} px, the longest camp name and "Multiple Locations": title, place and type never touch the drawing; nothing wider than the screen`, asType('Outdoor / Nature', { campPatch: { [orkila.id]: { camp_type: 'Outdoor / Nature', camp_name: LONGEST, city_state: 'Multiple Locations, WA' } } }), async (p) => {
    await p.resize(w, 844); await p.openCamp({ id: orkila.id, name: LONGEST }); const h = await p.scenery.header();
    assert.deepEqual(h.touching, []); assert.equal(await p.navFits(), true);
  });
}
t('owner page: the mini camp scene (150 px) at the foot of a sky header; no small label, no outline drawing; words never touch it', ON, async (p) => {
  const o = (await p.campOwner.openPage(), await p.scenery.owner());
  assert.deepEqual(o.art.d, DESIGN.mini); assert.equal(o.art.height, 150); assert.deepEqual(o.art.sun, [300]); // moved left like the sign-up banner (P, Dec 7) assert.equal(o.art.bottom, 0); assert.deepEqual(o.art.sides, [0, 0]);
  assert.equal(o.label, false); assert.equal(o.oldDrawing, false); assert.match(o.sky, /linear-gradient/);
  assert.equal((await p.campOwner.layout()).overlap, false);
});
for (const [form, open] of [['signup-form', 'openSignUp'], ['login-form', 'openLogIn']]) {
  // Session 18: the banner is gone (P, Dec 9): no picture; on a phone the handle sits centred just above the title
  t(`${form === 'signup-form' ? 'sign-up' : 'log-in'} sheet: no picture at the top; the handle sits centred just above the title`, {}, async (p) => {
    await p[open](); const b = await p.scenery.sheetTop(form);
    assert.equal(b.art, null); assert.ok(b.handle && b.handle.centred, JSON.stringify(b)); assert.ok(b.handle.gapToTitle >= 4 && b.handle.gapToTitle <= 16, JSON.stringify(b)); assert.ok(b.titleTop < 40, JSON.stringify(b));
  });
}
t('owner thank-you: no picture on the card (Session 18)', { seasons: 'on' }, async (p) => {
  await p.campOwner.fromCampPage(stem); await p.campOwner.set({ description: 'New words' }); await p.campOwner.sendChange(SENDER);
  assert.equal(await p.scenery.thanks(), null);
});
t('empty screens: no results, empty calendar, no saved camps show the same words and button, with no picture (Session 18)', {}, async (p) => {
  await p.search({ city: 'Nowhere' }); let e = await p.scenery.empty('no-results'); assert.equal(e.art, null); assert.match(e.text, /^No camps match your filters/);
  await p.signUp(); await p.cancelChild(); await p.go('calendar'); e = await p.scenery.empty('calendar-empty'); assert.equal(e.art, null); assert.match(e.text, /^Your summer calendar is empty.*Find camps$/);
  await p.savedCamps(); e = await p.scenery.empty('saved-empty'); assert.equal(e.art, null); assert.match(e.text, /^No saved camps yet ?Tap the heart on any camp to save it here\. ?Find camps$/);
});
for (const w of [390, 1280]) {
  t(`footer at ${w} px: deep green, full width, the treeline above the words; the words still readable`, {}, async (p) => {
    await p.resize(w, 844); const f = await p.scenery.footer();
    assert.deepEqual(f.art.d, DESIGN.footer); assert.equal(f.art.first, true); assert.equal(f.bg, 'rgb(20, 52, 48)'); assert.equal(f.width, w);
    assert.match(f.text, /Listings updated.*© 20\d\d PopCamps.*Privacy policy.*Terms and conditions/); // Session 18: sentence case
    assert.deepEqual((await p.access()).faint, []);
  });
}
for (const [w, n] of [[320, 1], [390, 1], [900, 3], [1280, 5], [1920, 5], [2560, 7]]) {
  t(`footer at ${w} px: the phone-size treeline (400 × 76) repeated side by side: ${n} tile${n > 1 ? 's' : ''}, one in the middle, each overlapping the next by 1 px, nothing wider than the screen`, {}, async (p) => {
    await p.resize(w, 844); await p.sleep(100); const f = await p.scenery.footerTiles();
    const { overlaps, ...rest } = f; assert.deepEqual(rest, { count: n, sizes: ['400x76'], centred: true, covers: true, fits: true });
    assert.equal(overlaps.length, n - 1); for (const o of overlaps) assert.ok(o >= 1, `neighbouring copies overlap by at least 1 px: ${overlaps}`); // no seam (P, Dec 7)
  });
}
t('the 2027 sessions box: dates in one fixed column on one line, every description starting at the same place', { seasons: 'on' }, async (p) => {
  await p.openCamp(stem); const r = await p.scenery.sessionRows(); assert.ok(r.length >= 4);
  assert.equal(new Set(r.map((x) => x.descX)).size, 1); assert.equal(new Set(r.map((x) => x.dateWidth)).size, 1); assert.ok(r.every((x) => x.dateLines === 1), JSON.stringify(r));
});

// ---- the drawings move gently, once, and only on screen ----
t('motion: the header rises in once per visit, sun glow and mist loop; seen again, it no longer rises', ON, async (p) => {
  await p.openCamp(orkila); let a = await p.scenery.anims(); assert.ok(a.some((x) => x.name === 'st-in'), JSON.stringify(a)); assert.ok(a.some((x) => x.name === 'st-halo'));
  await p.sleep(3500); // (the last layer finishes rising after about 2.4 s)
  await p.goHome(); await p.openCamp(orkila); a = await p.scenery.anims();
  assert.ok(!a.some((x) => x.name === 'st-in'), 'rose again'); assert.ok(a.some((x) => x.name === 'st-halo'));
});
t('motion: off screen the drawings pause; back on screen they run', ON, async (p) => {
  await p.openCamp(orkila); await p.sleep(200); await p.scenery.scrollTo(4000); await p.sleep(300);
  assert.ok((await p.scenery.anims()).filter((x) => x.art === 'camp-art:Outdoor').every((x) => x.state === 'paused'));
  await p.scenery.scrollTo(0); await p.sleep(300); assert.ok((await p.scenery.anims()).filter((x) => x.art === 'camp-art:Outdoor').some((x) => x.state === 'running'));
});
t('reduced motion: every drawing is still', REDUCE, async (p) => {
  await p.openCamp(orkila); await p.campOwner.openPage(); assert.deepEqual(await p.scenery.anims(), []);
});

// ---- Part B: one way to do each thing ----
t('every back button is the same round arrow (44 px), named for where it goes', {}, async (p) => {
  const seen = [];
  await p.search({}); seen.push(await p.scenery.back());
  await p.openCamp(stem); seen.push(await p.scenery.back());
  await p.openPrivacy(); seen.push(await p.scenery.back());
  await p.campOwner.openChange(); seen.push(await p.scenery.back());
  for (const b of seen) { assert.ok(b, 'a back button'); assert.deepEqual(b.size, [44, 44]); assert.equal(b.arrow, true); assert.match(b.cls, /iconbtn/); assert.ok(b.name && /^Back/.test(b.name), b.name); }
  assert.equal(new Set(seen.map((b) => b.radius + b.bg)).size, 1);
});
t('owner thank-you: "Back to <camp>" is the round arrow at the top left', { seasons: 'on' }, async (p) => {
  await p.campOwner.fromCampPage(stem); await p.campOwner.set({ description: 'New words' }); await p.campOwner.sendChange(SENDER);
  const b = await p.scenery.back(); assert.equal(b.name, `Back to ${stem.name}`); assert.deepEqual(b.size, [44, 44]);
});
t('one backdrop: pop-ups, the Filters sheet and the menu all darken the page the same deep teal', {}, async (p) => {
  await p.openSignUp(); assert.equal(await p.scenery.wash('signup-form'), WASH); await p.scenery.escape();
  await p.motion.openFiltersSheet(); assert.equal(await p.scenery.wash('filters-scrim'), WASH); await p.scenery.escape();
  await p.scenery.openMenu(); assert.equal(await p.scenery.wash('menu-scrim'), WASH); await p.scenery.closeMenu();
});
t('the menu marks the page you are on (Session 18: bold deep green on a pale sage pill, no dot), and only that one', {}, async (p) => {
  await p.go('calendar'); await p.scenery.openMenu(); let c = await p.scenery.current();
  assert.deepEqual(c.map((x) => x.text), ['My calendar']); assert.equal(c[0].weight, '800'); assert.equal(c[0].color, DEEP); assert.equal(c[0].bg, PILL); assert.equal(c[0].marker, 'rgba(0, 0, 0, 0)'); await p.scenery.closeMenu();
  await p.openCamp(stem); await p.scenery.openMenu(); c = await p.scenery.current(); assert.deepEqual(c.map((x) => x.text), ['Find camps']);
});
t('"Clear My Data": asked in our own pop-up, "Cancel" keeps everything; no browser question', {}, async (p) => {
  await p.newFamily(); await p.clearDataCancel();
  assert.equal(await p.signedIn(), true); assert.equal((await p.stored('user_children')).length, 1); assert.deepEqual(await p.dialogs(), []);
});
t('a field to fix has a red outline (sign-up email and password); it goes as soon as you type', {}, async (p) => {
  await p.signUp('not-an-email', '12', { fails: true }); await p.untilSignUpError(/./);
  const m = await p.scenery.marked(); assert.ok(m.length >= 1, JSON.stringify(m)); for (const x of m) assert.match(x.outline, /^solid 2px rgb\(/);
  await p.scenery.typeSignUpEmail('maria@example.test'); assert.ok((await p.scenery.marked()).length < m.length);
});
t('"Copy email address" says "Email address copied" in the message bubble', {}, async (p) => {
  await p.campOwner.openPage(); const c = await p.campOwner.copyEmail(); assert.equal(c.said, 'Email address copied');
});
t('a saved camp\'s heart is filled deep teal', {}, async (p) => {
  await p.signUp(); await p.cancelChild(); await p.openCamp(stem); await p.tapHeart(); await p.message(/Saved/);
  assert.equal(await p.scenery.heartFill(), DEEP);
});
t('"Registered" has a tick and a green tint, in the same place for one child and for All kids', {}, async (p) => {
  await p.newFamily(); await p.addChild('Leo', '5'); await p.openCamp(orkila); await p.tapAddToCalendar(); await p.untilOpen('add camp'); await p.addToCalendar('Maya', '2027-07-12', '2027-07-16', true);
  await p.selectChild('Maya'); await p.showFullSummer(); const one = (await p.scenery.badges()).filter((b) => /Registered/.test(b.text));
  await p.scenery.selectAllKids(); await p.showFullSummer(); const all = (await p.scenery.badges()).filter((b) => /Registered/.test(b.text));
  assert.ok(one.length && all.length); for (const b of [...one, ...all]) { assert.equal(b.tick, true); assert.notEqual(b.bg, 'rgba(0, 0, 0, 0)'); }
  assert.equal(one[0].right, all[0].right);
});
t('Change form: sessions are soft cards with their title inside; hours come from our own time picker (no phone time box)', { seasons: 'on' }, async (p) => {
  await p.campOwner.fromCampPage(stem); const s = await p.scenery.ownerSessions();
  assert.equal(s.border, '0px'); assert.equal(s.titleInside, true); assert.equal(s.timeBoxes, 0); assert.notEqual(s.radius, '0px');
  const c = await p.campOwner.timeChoices('hours_start'); assert.equal(c.times[0], '06:00'); assert.equal(c.times.at(-1), '21:00'); assert.equal(c.times.length, 61);
  await p.campOwner.set({ hours_start: '08:30' }); assert.equal((await p.campOwner.timeChoices('hours_start')).chosen, '08:30');
});
t('Privacy and Terms headings are in sentence case (names kept)', {}, async (p) => {
  await p.openPrivacy(); const h = await p.scenery.headings('page-privacy');
  const sentence = (x) => x.replace(/Privacy Policy|Terms and Conditions|United States|California|Washington|PopCamps|Google Analytics|Supabase|\bI\b/g, 'name').replace(/^[^A-Za-z]*\S+/, '');
  assert.equal(h[0], 'Privacy policy'); // Session 18 for (const x of h.slice(1)) assert.doesNotMatch(sentence(x), /\b[A-Z][a-z]/, x);
  await p.scenery.openTerms(); const ht = await p.scenery.headings('page-terms'); assert.equal(ht[0], 'Terms and conditions'); for (const x of ht.slice(1)) assert.doesNotMatch(sentence(x), /\b[A-Z][a-z]/, x);
});

// ---- Part C: signed in ----
t('signed in, the header shows a round badge with the email\'s first letter, named "Account"', {}, async (p) => {
  await p.signUp(); await p.cancelChild(); assert.deepEqual(await p.navBadge(), { initial: 'M', name: 'Account' }); assert.equal(await p.navFits(), true);
  assert.deepEqual((await p.access()).small, []);
});
t('account window: a long email breaks only after the "@", never at its dots or hyphens', {}, async (p) => {
  await p.signUp('maria.lopez-fernandez@verylongexampledomain.test'); await p.cancelChild(); const a = await p.scenery.accountTitle();
  assert.equal(a.fits, true); assert.deepEqual(a.lines, ['maria.lopez-fernandez@', 'verylongexampledomain.test']);
  await p.logOut(); await p.signUp('maria.lopez-fernandez.family.account.name@x.test'); await p.cancelChild();
  assert.equal((await p.scenery.accountTitle()).fits, true, 'an address too long even at 13 px still fits the window');
});
t('My Family\'s Account box: Email and Member since only', {}, async (p) => {
  await p.signUp(); await p.cancelChild(); assert.deepEqual(await p.scenery.accountBox(), ['Email', 'Member since']);
});
t('My Family\'s Account box: a long email breaks only after the "@" (P, Dec 7); one too long even alone still stays in the box', {}, async (p) => {
  await p.signUp('maria.lopez-fernandez@verylongexampledomain.test'); await p.cancelChild();
  assert.deepEqual(await p.scenery.accountBoxEmail(), { lines: ['maria.lopez-fernandez@', 'verylongexampledomain.test'], fits: true });
  await p.logOut(); await p.signUp('maria.lopez-fernandez.family.account.name.extra@x.test'); await p.cancelChild(); assert.equal((await p.scenery.accountBoxEmail()).fits, true);
});
t('Add to calendar: two sessions in the same week are told apart (only the one tapped is chosen); long names wrap; no inner scroll', sameWeek, async (p) => {
  await p.newFamily(); await p.openCamp(SKILLS); await p.tapAddToCalendar(); await p.untilOpen('add camp');
  let s = await p.scenery.addSessions(); assert.equal(s.chips.length, 3); assert.equal(s.innerScroll, false); assert.ok(s.chips.every((c) => !c.cut), JSON.stringify(s.chips));
  await p.scenery.tapSession(1); s = await p.scenery.addSessions(); assert.deepEqual(s.chips.map((c) => c.chosen), [false, true, false]);
  await p.scenery.tapSession(0); s = await p.scenery.addSessions(); assert.deepEqual(s.chips.map((c) => c.chosen), [true, false, false]);
});
t('"Find camps" from a child\'s calendar searches for that child\'s age; from All kids, any age', {}, async (p) => {
  await p.newFamily(); await p.selectChild('Maya'); await p.findCampInGap(0); assert.equal(await p.scenery.searchAge(), '8');
  await p.addChild('Leo', '5'); await p.selectChild('Leo'); await p.scenery.findFromEmptyCalendar(); assert.equal(await p.scenery.searchAge(), '5');
  await p.scenery.selectAllKids(); await p.findCampInGap(0); assert.equal(await p.scenery.searchAge(), 'Any'); // (Leo makes two children, so All kids shows)
});
t('several children: the child buttons wrap and "+ Add child" is always on screen', {}, async (p) => {
  await p.newFamily(); for (const [n, a] of [['Alexandra', '6'], ['Benjamin', '9'], ['Christopher', '11']]) await p.addChild(n, a);
  await p.go('calendar'); const c = await p.scenery.childButtons(); assert.ok(c.rows >= 2, JSON.stringify(c)); assert.equal(c.addOnScreen, true); assert.equal(await p.navFits(), true);
});
t('sign-up says "Welcome to PopCamps" (no "!")', {}, async (p) => {
  await p.signUp(); assert.ok((await p.messages()).includes('Welcome to PopCamps'));
});

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session16.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
