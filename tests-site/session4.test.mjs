// Session 4 (Dec 1, 2026): one cover photo per card, a 72 px square in the card's top-right corner. A card is the same
// size, with everything in the same place, with or without its photo. Session 5 (Dec 2): the card uses the 160 px square -thumb file. In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, arena } = CAMP, { stem } = SAMPLE;
const PHOTOS = { seasons: 'on', photos: 'on' };
const BASE = 'https://ikhvkrbwwnapeofqpxdb.supabase.co/storage/v1/object/public/camp-photos/';

for (const [w, h] of [[390, 844], [1280, 800]]) {
  test(`every fixture camp at ${w} px: its card with a photo and without is the same height, every part in the same place (≤ 1 px)`, async () => {
    const geometry = async (cfg) => { const p = await newPage(site, cfg); await p.resize(w, h); await p.open(); const g = await p.photos.cardGeometry(); const n = (p.photos.requested()).length; await p.finish(); return [g, n]; };
    const [without] = await geometry({ seasons: 'on' }), [withPhoto, asked] = await geometry({ seasons: 'on', photos: 'all' });
    assert.deepEqual(Object.keys(withPhoto).sort(), Object.keys(without).sort()); assert.ok(Object.keys(without).length >= 17); assert.ok(asked > 0, 'photos were shown');
    for (const id of Object.keys(without)) {
      const a = without[id], b = withPhoto[id];
      assert.equal(b.height, a.height, `card ${id}: height`);
      for (const k of ['pill', 'heart', 'name', 'meta', 'dates', 'bar']) {
        assert.equal(!!a[k], !!b[k], `card ${id}: ${k}`); if (!a[k]) continue;
        assert.ok(Math.abs(a[k][0] - b[k][0]) <= 1 && Math.abs(a[k][1] - b[k][1]) <= 1, `card ${id}: ${k} at ${a[k]} without, ${b[k]} with`);
      }
    }
  });
}
for (const [w, h] of [[390, 844], [1280, 800]]) {
  t(`the corner photo at ${w} px: 72 px square, 12 px corners, its top level with the type pill, its right edge at the card's padding; small size, lazy; a tap opens the camp`, PHOTOS, async (p) => {
    await p.resize(w, h);
    const c = await p.photos.onCard(stem);
    assert.deepEqual({ ...c, fromTop: Math.abs(c.fromTop - c.pillTop) <= 1, fromRight: Math.abs(c.fromRight - c.padRight) <= 1 }, { src: `${BASE}camp-36/sun-thumb.webp`, alt: `Photo of ${stem.name}`, loading: 'lazy', size: ['72', '72'], shown: [72, 72],
      fromTop: true, pillTop: c.pillTop, fromRight: true, padRight: c.padRight, corner: '12px', fit: 'cover', pictures: 1, tapOpens: 'card-name' });
  });
}
t('several approved photos: the card shows one, the cover; the camp page shows them all', PHOTOS, async (p) => {
  const c = await p.photos.onCard(stem); assert.equal(c.pictures, 1); assert.match(c.src, /camp-36\/sun-thumb\.webp$/, 'the one marked cover, not the first by order');
  await p.openCamp(stem); assert.equal((await p.photos.gallery()).photos.length, 3);
});
t('exactly one approved photo, not marked cover: it is the card\'s photo', PHOTOS, async (p) => {
  const c = await p.photos.onCard(steve); assert.match(c.src, /camp-8\/lake-thumb\.webp$/); assert.equal(c.alt, 'Blue lake with small waves'); assert.equal(c.pictures, 1);
});
t('no photo: nothing in the corner (no empty box)', PHOTOS, async (p) => { assert.equal(await p.photos.onCard(arena), null); assert.equal((await p.photos.cardParts(arena)).some((x) => /photo/.test(x)), false); });
t('pending and rejected photos never show; the results list asks only for the small square (-thumb), never -card or -full', { ...PHOTOS, copies: 3 }, async (p) => {
  await p.search({}); await p.showMore(); await p.showMore(); await p.sleep(200);
  const asked = p.photos.requested(); assert.ok(asked.length > 0); assert.ok(asked.every((x) => x.endsWith('-thumb.webp') && !/pending|rejected/.test(x)), String(asked));
  await p.openCamp(stem); assert.ok(p.photos.requested().every((x) => !/pending|rejected/.test(x)));
});

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session4.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
