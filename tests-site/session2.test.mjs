// Session 2 (Dec 1, 2026): follow-ups (review page on phones, the age hint, the Privacy Policy) and camp photos, display
// only. Photos come from a planned table camp_photos (in the fake: setting photos 'on'; live it doesn't exist yet).
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, arena } = CAMP, { stem, orkila, sealth } = SAMPLE;
const PHOTOS = { seasons: 'on', photos: 'on' }, OWN = { seasons: 'on', magicLink: 'click' };
const OWNER = 'owner@camp.test', ADMIN = 'p@popcamps.test';
const approved = async (p) => { await p.owner.asP.invite(OWNER); await p.owner.asP.addOwner(OWNER, stem); await p.owner.asP.invite(ADMIN); await p.owner.asP.makeAdmin(ADMIN); };

// ---------------- A3 ----------------
test('A3 the Privacy Policy: parents sign in with email and password, camp owners with an email link; nothing "passwordless"', () => {
  const site = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), policy = site.slice(site.indexOf('PRIVACY POLICY'), site.indexOf('page-terms'));
  assert.doesNotMatch(policy, /passwordless|no passwords to steal|magic link/i);
  assert.match(policy, /parents sign in with email and password/); assert.match(policy, /camp owners sign in with a one-time link sent to their email/);
});

// ---------------- A5 ----------------
t('A5 the review page on a phone: each change a small block (What / Now / After), no word split; the desktop keeps the table', OWN, async (p) => {
  await approved(p); await p.owner.logIn(OWNER);
  await p.owner.edit({ fields: { description: 'Robots, coding and soccer for curious kids.', hours: '9am–4pm', regUrl: 'https://www.arenasports.net/camps/summer-camp/register' }, change: [{ id: 6, label: 'Session 6 (robots)' }], add: [{ start: '2027-08-09', end: '2027-08-13', label: 'Session 7' }] });
  await p.owner.send(); await p.owner.logOut(); await p.owner.logIn(ADMIN);
  const phone = await p.owner.reviewLayout(); assert.equal(phone.stacked, true); assert.deepEqual(phone.split.filter((w) => !/^https:/.test(w)), [], 'no word split (a long web address may wrap)');
  const x = await p.access(); assert.deepEqual([x.unnamed, x.small, x.faint], [[], [], []]); assert.ok((await p.screen()).width <= 390);
  await p.resize(1280, 800); const desk = await p.owner.reviewLayout(); assert.equal(desk.stacked, false); assert.deepEqual(desk.split, []);
});

// ---------------- A6 ----------------
t('A6 the owner form: under each week\'s ages, "Use .5 for half years (3.5 = 3½)"; ages elsewhere still say ½', OWN, async (p) => {
  await approved(p); await p.owner.logIn(OWNER);
  const f = await p.owner.read(); assert.equal(f.weeks[5].ageMin, '3.5');
  assert.deepEqual(await p.owner.ageHints(), Array.from({ length: 6 }, () => 'Use .5 for half years (3.5 = 3½)'));
  await p.owner.edit({ add: [{ start: '2027-08-09', end: '2027-08-13' }] }); assert.equal((await p.owner.ageHints()).length, 7);
  await p.owner.logOut(); assert.equal((await p.card(stem)).meta, 'Issaquah · Ages 3½–11 · 9am–3pm');
});

// ---------------- B1 / B5: no photos ----------------
for (const [how, cfg] of [['photos switched on but no photo table', { seasons: 'on', photos: 'missing' }], ['a photo table that can\'t be read', { seasons: 'on', photos: 'denied' }]]) {
  t(`B5 ${how}: no photos anywhere, no photo requested, no error — the site as before`, cfg, async (p) => {
    for (const c of [stem, steve]) assert.equal(await p.photos.onCard(c), null);
    await p.openCamp(stem); assert.equal(await p.photos.gallery(), null); assert.equal((await p.campPage()).hours, '9am–3pm');
    assert.deepEqual(p.photos.requested(), []);
  });
}

t('B1 the photo switch off (as live today, until the table exists): the site never asks for camp_photos; no photos', { seasons: 'on' }, async (p) => {
  await p.search({}); await p.openCamp(stem); assert.equal(await p.photos.tableAsked(), false);
  await p.reload(); await p.openCamp(steve); assert.equal(await p.photos.tableAsked(), false); assert.equal(await p.photos.gallery(), null); assert.deepEqual(p.photos.requested(), []);
});
t('B1 the photo switch on: the site asks for camp_photos', PHOTOS, async (p) => { await p.search({}); assert.equal(await p.photos.tableAsked(), true); });

// ---------------- B2 ----------------
t('B2 B5 a card with an approved photo: the cover (else the first by order), card size, 16:9 across the top, lazy, type and heart over it', PHOTOS, async (p) => {
  assert.deepEqual(await p.photos.onCard(stem), { src: 'https://ikhvkrbwwnapeofqpxdb.supabase.co/storage/v1/object/public/camp-photos/camp-36/sun-card.webp', alt: `Photo of ${stem.name}`,
    loading: 'lazy', size: ['800', '450'], first: true, ratio: 1.78, fullWidth: true, fit: 'cover', typeOver: true, heartOver: true });
  const lake = await p.photos.onCard(steve); assert.match(lake.src, /camp-8\/lake-card\.webp$/); assert.equal(lake.alt, 'Blue lake with small waves');
  assert.ok(p.photos.requested().every((x) => !/pending|rejected/.test(x)), 'pending and rejected photos are never asked for');
  await p.openCamp(stem); assert.ok(p.photos.requested().every((x) => !/pending|rejected/.test(x)));
});
test('B2 B5 the words of a card are the same, in the same order, with and without its photo', async () => {
  const parts = async (cfg, c) => { const p = await newPage(site, cfg); await p.open(); const r = await p.photos.cardParts(c); const ph = await p.photos.onCard(c); await p.finish(); return [r, !!ph]; };
  for (const c of [stem, steve]) {
    const [without, a] = await parts({ seasons: 'on' }, c), [withPhoto, b] = await parts(PHOTOS, c);
    assert.deepEqual([a, b], [false, true]); assert.deepEqual(withPhoto, without, c.name);
  }
});
t('B4 B5 a storage_path with ".." or a web address is ignored: no photo, nothing asked for', PHOTOS, async (p) => {
  assert.equal(await p.photos.onCard(orkila), null); assert.equal(await p.photos.onCard(sealth), null);
  await p.openCamp(orkila); assert.equal(await p.photos.gallery(), null);
  assert.ok(p.photos.requested().every((x) => !x.includes('..') && !x.includes('example')), String(p.photos.requested()));
});
t('B4 B5 the results list never asks for a full-size photo, also after "Show more camps"', { ...PHOTOS, copies: 3 }, async (p) => {
  await p.search({}); await p.showMore(); await p.showMore(); await p.sleep(200);
  const asked = p.photos.requested(); assert.ok(asked.length > 0); assert.ok(asked.every((x) => x.endsWith('-card.webp')), String(asked));
});

// ---------------- B3 ----------------
t('B3 B5 the camp page: a row of the approved photos (cover first) with "1 / N"; a tap opens the large size full screen; ← → move; Escape closes and the focus goes back', PHOTOS, async (p) => {
  await p.openCamp(stem);
  assert.deepEqual(await p.photos.gallery(), { count: '1 / 3', photos: [['camp-36/sun-card.webp', `Photo of ${stem.name}`], ['camp-36/hill-card.webp', 'Green hill under a blue sky'], ['camp-36/tall-card.webp', 'Orange tower']] });
  assert.equal(await p.photos.swipeTo(2), '3 / 3'); assert.equal(await p.photos.swipeTo(0), '1 / 3');
  assert.ok(p.photos.requested().every((x) => !x.endsWith('-full.webp')), 'no large photo before the viewer opens');
  assert.deepEqual(await p.photos.open(1), { photo: 'camp-36/hill-full.webp', alt: 'Green hill under a blue sky', count: '2 / 3', fit: 'contain', covers: true, focus: 'viewer-close' });
  await p.photos.key('ArrowRight'); assert.equal((await p.photos.viewer()).photo, 'camp-36/tall-full.webp');
  await p.photos.key('ArrowRight'); assert.equal((await p.photos.viewer()).count, '1 / 3', 'round again');
  await p.photos.key('ArrowLeft'); assert.equal((await p.photos.viewer()).count, '3 / 3');
  await p.photos.key('Tab'); await p.photos.key('Tab'); await p.photos.key('Tab'); assert.equal(await p.photos.focus(), 'viewer-close', 'the keyboard stays in the viewer');
  await p.photos.key('Escape'); assert.equal(await p.photos.viewer(), null); assert.equal(await p.photos.focus(), 'gallery-photo 1');
  await p.photos.open(0); await p.photos.next(); assert.equal((await p.photos.viewer()).photo, 'camp-36/hill-full.webp');
  await p.photos.close(); assert.equal(await p.photos.viewer(), null); assert.equal(await p.photos.focus(), 'gallery-photo 0');
  const x = await p.access(); assert.deepEqual([x.unnamed, x.small, x.faint], [[], [], []]); assert.ok((await p.screen()).width <= 390);
});
t('B3 one photo: no count, no arrows; a camp without photos: the camp page as before', PHOTOS, async (p) => {
  await p.openCamp(steve); assert.deepEqual(await p.photos.gallery(), { count: null, photos: [['camp-8/lake-card.webp', 'Blue lake with small waves']] });
  const v = await p.photos.open(0); assert.equal(v.count, '1 / 1'); await p.photos.key('ArrowRight'); assert.equal((await p.photos.viewer()).photo, 'camp-8/lake-full.webp');
  await p.photos.key('Escape');
  await p.openCamp(arena); assert.equal(await p.photos.gallery(), null);
});

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session2.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
