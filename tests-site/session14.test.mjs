// Session 14 (Dec 5, 2026): owner flow fixes. The work checkbox looks like "closed or not running"; a thank-you that says what
// happens next; websites typed without https are completed; the Add form asks for a work email; "Showing 8 of N"; "no account"
// and "several locations" lines; "PopCamps" spelled the same everywhere; the hero question never leaves "do?" alone.
// Formspree is never reached (page.mjs answers it). In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, SAMPLE, CAMP } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const CFG = { seasons: 'on' };
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { stem } = SAMPLE;
const SENDER = { name: 'Dana Director', email: 'dana@arenasports.net' };
const ADD = { name: 'Wildwood Ranch', website: 'https://wildwood.org', sender: 'Jo Park', email: 'jo@wildwood.org' };
const SITE_BAD = "Enter your camp's website, for example mycamp.org";
const NO_PROMISE = /approved|\blive\b|within|\bdays?\b|hours?\b|!/i;
const SIZES = [[320, 640], [390, 844], [1280, 800]];

// ---------------- 1. the work checkbox ----------------
for (const [w, h] of SIZES) {
  t(`at ${w} px: "I confirm I work at this camp." — box and words on one line, like "closed or not running"; the red outline never covers a letter`, CFG, async (p) => {
    await p.resize(w, h);
    await p.campOwner.choose('Issaquah', stem);
    let l = await p.campOwner.checkLook('change'); assert.equal(l.oneLine, true); assert.equal(l.sameAsOther, true, l.label); assert.equal(l.fontSize, 15); assert.ok(l.clear > 0, `${l.clear} px`);
    await p.campOwner.sendChange({ ...SENDER, confirm: false });
    l = await p.campOwner.checkLook('change'); assert.equal(l.red, true); assert.equal(l.oneLine, true); assert.ok(l.clear >= 4, `outline to text: ${l.clear} px`); assert.equal(l.inside, true); assert.equal(l.fits, true);
    await p.campOwner.openAdd();
    l = await p.campOwner.checkLook('add'); assert.equal(l.oneLine, true); assert.equal(l.fontSize, 15); assert.ok(l.clear > 0);
    await p.campOwner.sendAdd({ ...ADD, confirm: false });
    l = await p.campOwner.checkLook('add'); assert.equal(l.red, true); assert.equal(l.oneLine, true); assert.ok(l.clear >= 4, `outline to text: ${l.clear} px`); assert.equal(l.fits, true);
  });
}

// ---------------- 2. the thank-you ----------------
t('Change from the owner page: "Thanks, Dana.", what happens next and the email; only "Back to the owner page"; no promise', CFG, async (p) => {
  await p.campOwner.choose('Issaquah', stem); await p.campOwner.set({ description: 'New words' });
  const r = await p.campOwner.sendChange(SENDER); assert.equal(r.thanks, 'Thanks, Dana.');
  const th = await p.campOwner.thanks();
  assert.equal(th.text, "We'll check your changes against your camp's website before they appear on PopCamps. If we need anything, we'll email you at dana@arenasports.net.");
  assert.equal(th.backToCamp, null); assert.equal(th.home, 'Back to the owner page'); assert.doesNotMatch(th.heading + ' ' + th.text, NO_PROMISE);
  await p.campOwner.thanksHome();
});
t('Change from a camp page: "Back to <camp>" opens that camp page; "Back to the owner page" too', CFG, async (p) => {
  await p.campOwner.fromCampPage(stem); await p.campOwner.set({ description: 'New words' });
  await p.campOwner.sendChange(SENDER);
  const th = await p.campOwner.thanks(); assert.equal(th.backToCamp, `Back to ${stem.name}`); assert.equal(th.home, 'Back to the owner page');
  assert.equal(await p.campOwner.backToCamp(), stem.name);
});
t('Add: "Thanks, Jo.", review before it appears, the email; only "Back to the owner page"; no promise', CFG, async (p) => {
  await p.campOwner.openAdd(); const r = await p.campOwner.sendAdd(ADD); assert.equal(r.thanks, 'Thanks, Jo.');
  const th = await p.campOwner.thanks();
  assert.equal(th.text, "We'll review your camp and its website before it appears on PopCamps. If we need anything, we'll email you at jo@wildwood.org.");
  assert.equal(th.backToCamp, null); assert.doesNotMatch(th.heading + ' ' + th.text, NO_PROMISE);
});
t('the name and email are shown as typed, never as page code', CFG, async (p) => {
  await p.campOwner.openAdd(); const r = await p.campOwner.sendAdd({ ...ADD, sender: '<b>Jo</b> Park', email: 'jo+<i>x</i>@wildwood.org' });
  assert.equal(r.thanks, 'Thanks, <b>Jo</b>.'); assert.match((await p.campOwner.thanks()).text, /email you at jo\+<i>x<\/i>@wildwood\.org\.$/);
});

// ---------------- 3. websites without https ----------------
t('Add: "www.mycamp.org", "mycamp.org" and "http://mycamp.org" are sent as https://…; "my camp" and "mycamp" are refused', CFG, async (p) => {
  for (const [typed, sent] of [['www.mycamp.org', 'https://www.mycamp.org'], ['mycamp.org', 'https://mycamp.org'], ['http://mycamp.org/summer', 'https://mycamp.org/summer'], ['HTTPS://MyCamp.org', 'https://MyCamp.org']]) {
    await p.campOwner.openAdd(); const r = await p.campOwner.sendAdd({ ...ADD, website: typed });
    assert.equal(r.thanks, 'Thanks, Jo.', typed); assert.equal(r.sent.pop().body.website_url, sent, typed);
  }
  for (const typed of ['my camp', 'mycamp', 'my camp.org', 'ftp://mycamp.org']) {
    await p.campOwner.openAdd(); const r = await p.campOwner.sendAdd({ ...ADD, website: typed });
    assert.deepEqual(r.problems, [SITE_BAD], typed); assert.equal(r.thanks, null);
  }
});
t('Change: a website typed as "arenasports.org" is sent as "https://arenasports.org"; "my camp" is refused; one left as it was is never checked', CFG, async (p) => {
  await p.campOwner.choose('Issaquah', stem); await p.campOwner.set({ website_url: 'my camp' });
  let r = await p.campOwner.sendChange(SENDER); assert.deepEqual(r.problems, [SITE_BAD]);
  await p.campOwner.set({ website_url: 'arenasports.org' }); r = await p.campOwner.sendChange({});
  const b = r.sent[0].body; assert.equal(b.new_website_url, 'https://arenasports.org'); assert.equal(b.changed_fields, 'website_url');
});

// ---------------- 4. the Add form's email ----------------
t('Add: "Your work email", "you@yourcamp.org" until a website is typed, then you@<its domain>; the hint makes no time promise', CFG, async (p) => {
  await p.campOwner.openAdd();
  let e = await p.campOwner.addEmail();
  assert.deepEqual(e, { label: 'Your work email', placeholder: 'you@yourcamp.org', hint: "An email at your camp's website helps us confirm it's you." });
  assert.doesNotMatch(e.hint, /fast|quick|soon|day|hour/i);
  await p.campOwner.typeAddWebsite('www.wildwood.org'); assert.equal((await p.campOwner.addEmail()).placeholder, 'you@wildwood.org');
  await p.campOwner.typeAddWebsite(''); assert.equal((await p.campOwner.addEmail()).placeholder, 'you@yourcamp.org');
  const r = await p.campOwner.sendAdd({ ...ADD, email: '' }); assert.deepEqual(r.problems, ['Please enter your work email.']);
});

// ---------------- 5. "Showing 8 of N" ----------------
t('Change search: "Showing 8 of N. Add a city to narrow it down." only when more than 8 match', { ...CFG, copies: 2 }, async (p) => {
  await p.campOwner.openChange();
  const many = await p.campOwner.search('Arena'); assert.equal(many.ids.length, 8);
  const line = await p.campOwner.moreLine('change'); const m = line && line.match(/^Showing 8 of (\d+)\. Add a city to narrow it down\.$/);
  assert.ok(m && Number(m[1]) > 8, String(line));
  const few = await p.campOwner.search('Issaquah'); assert.ok(few.ids.length >= 1 && few.ids.length <= 8, String(few.ids)); assert.equal(await p.campOwner.moreLine('change'), null);
});
t('Add box: "Showing 3 of N. Add a city to narrow it down." only when more than 3 match', { ...CFG, copies: 2 }, async (p) => {
  await p.campOwner.openAdd();
  const box = await p.campOwner.typeAddName('Arena'); assert.equal(box.ids.length, 3);
  const line = await p.campOwner.moreLine('add'); const m = line && line.match(/^Showing 3 of (\d+)\. Add a city to narrow it down\.$/);
  assert.ok(m && Number(m[1]) > 3, String(line));
  assert.ok((await p.campOwner.typeAddName('Camp Sealth')).ids.length <= 3); assert.equal(await p.campOwner.moreLine('add'), null);
});

// ---------------- 6, 7, 10. the owner page ----------------
t('owner page: "You don\'t need an account. Just send us a form." (small, plain); the several-locations line with its email link', CFG, async (p) => {
  await p.campOwner.openPage(); const n = await p.campOwner.notes();
  assert.equal(n.noAccount, "You don't need an account. Just send us a form."); assert.ok(n.noAccountSize <= 15, String(n.noAccountSize));
  assert.equal(n.several, 'Same change for several locations? Email us at hello@popcamps.one and list them.');
  assert.deepEqual(n.link, ['hello@popcamps.one', 'mailto:hello@popcamps.one?subject=Several%20locations']);
  assert.deepEqual((await p.campOwner.home()).choices.map((c) => c.title), ['My camp is not on PopCamps', 'My camp is on PopCamps', 'Something else']);
});
for (const [w, h] of [...SIZES, [360, 740], [375, 812]]) {   // (in this browser the lone "do?" showed at 360 and 375 px; on P's phone at 390)
  t(`at ${w} px: the hero question never leaves one word alone on a line`, CFG, async (p) => {
    await p.resize(w, h); await p.campOwner.openPage();
    const lines = await p.campOwner.questionLines(); assert.ok(lines.every((l) => l.split(' ').length >= 2), JSON.stringify(lines));
  });
}

// ---------------- 9. PopCamps ----------------
test('no "Popcamps" anywhere in the page (the domain popcamps.one and code names are lower case); the tab title says PopCamps', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /Popcamps|POPcamps|popCamps/);
  assert.match(html, /<title>PopCamps \| Washington Summer Camp Directory<\/title>/);
});

// ---------------- sizes, contrast, widths ----------------
for (const [w, h] of SIZES) {
  t(`at ${w} px: owner page, both forms with errors and both thank-yous — every control named and 44 px, contrast 4.5, nothing wider than the screen`, CFG, async (p) => {
    await p.resize(w, h);
    const check = async (where) => { assert.deepEqual(await p.access(), { unnamed: [], small: [], faint: [] }, where); assert.ok((await p.screen()).width <= w, `${where}: wider than the screen`); };
    await p.campOwner.openPage(); await check('owner page');
    await p.campOwner.openAdd(); await p.campOwner.sendAdd({ website: 'my camp', confirm: false }); await check('Add form with errors');
    await p.campOwner.sendAdd({ ...ADD }); await check('Add thank-you');
    await p.campOwner.fromCampPage(stem); await p.campOwner.set({ website_url: 'my camp' }); await p.campOwner.sendChange({ confirm: false }); await check('Change form with errors');
    await p.campOwner.set({ website_url: 'arenasports.org' }); await p.campOwner.sendChange(SENDER); await check('Change thank-you');
  });
}

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session14.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
