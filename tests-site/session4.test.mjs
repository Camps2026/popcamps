// Session 4 (Dec 1, 2026): one cover photo per card, a 72 px square in the card's top-right corner. A card is the same
// size, with everything in the same place, with or without its photo. Session 5 (Dec 2): the card uses the 160 px square -thumb file.
// Session 6 (Dec 2): the photo is 68 px, 16 px from the card's top and right edges; only the name keeps 80 px free, the
// "City · Ages · hours" line uses the full width and always starts at least 4 px below the photo. In plain actions only (page.mjs knows the elements).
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
  test(`every fixture camp at ${w} px: the photo ends at least 4 px above the "City · Ages · hours" line; its card with a photo and without is the same height, every part in the same place (≤ 1 px)`, async () => {
    const geometry = async (cfg) => { const p = await newPage(site, cfg); await p.resize(w, h); await p.open(); const g = await p.photos.cardGeometry(); const n = (p.photos.requested()).length; await p.finish(); return [g, n]; };
    const [without] = await geometry({ seasons: 'on' }), [withPhoto, asked] = await geometry({ seasons: 'on', photos: 'all' });
    assert.deepEqual(Object.keys(withPhoto).sort(), Object.keys(without).sort()); assert.ok(Object.keys(without).length >= 17); assert.ok(asked > 0, 'photos were shown');
    for (const id of Object.keys(without)) {
      const a = without[id], b = withPhoto[id];
      assert.ok(b.photoBottom != null, `card ${id}: has its photo`);
      assert.ok(b.meta[0] - b.photoBottom >= 4, `card ${id}: the photo ends at ${b.photoBottom}, the "City · Ages · hours" line starts at ${b.meta[0]} (needs 4 px between)`);
      assert.equal(b.height, a.height, `card ${id}: height`);
      for (const k of ['pill', 'heart', 'name', 'meta', 'dates', 'bar']) {
        assert.equal(!!a[k], !!b[k], `card ${id}: ${k}`); if (!a[k]) continue;
        assert.ok(Math.abs(a[k][0] - b[k][0]) <= 1 && Math.abs(a[k][1] - b[k][1]) <= 1, `card ${id}: ${k} at ${a[k]} without, ${b[k]} with`);
      }
    }
  });
}
for (const [w, h] of [[390, 844], [1280, 800]]) {
  t(`the corner photo at ${w} px: 68 px square, 12 px corners, 16 px from the card's top and right edges; small size, lazy; a tap opens the camp`, PHOTOS, async (p) => {
    await p.resize(w, h);
    const c = await p.photos.onCard(stem);
    assert.deepEqual({ ...c, heart: null }, { src: `${BASE}camp-36/sun-thumb.webp`, alt: `Photo of ${stem.name}`, loading: 'lazy', size: ['68', '68'], shown: [68, 68],
      fromTop: 16, fromRight: 16, padRight: 16, heart: null, corner: '12px', fit: 'cover', pictures: 1, tapOpens: 'card-name' });
    // the heart (not moved) still sits over the photo's top-right corner: its white circle inside the photo's top-right area
    assert.ok(c.heart.top >= 0 && c.heart.top <= 4 && c.heart.right >= 0 && c.heart.right <= 4, JSON.stringify(c.heart));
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
