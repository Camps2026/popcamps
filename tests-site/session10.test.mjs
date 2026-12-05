// Session 10 (Dec 4, 2026): the Filters button looks like a filter button. The usual filter drawing (three lines with
// slider knobs, about 18 px, the button's own colour, hidden from screen readers) before the word; the same drawing before
// the "Filters" heading (computer panel and phone sheet). The name stays "Filters" (plus the count); how filters work is unchanged.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, fn) => test(name, async () => { const p = await newPage(site, {}); await p.open(); await fn(p); await p.finish(); });

t('the Filters button: the filter drawing first (hidden from screen readers, about 18 px, the button\'s colour), then "Filters"; its name is still "Filters"', async (p) => {
  const l = await p.filterLook();
  assert.equal(l.button.name, 'Filters'); assert.equal(l.button.icons, 1); assert.equal(l.button.first, true);
  assert.ok(l.button.iconSize >= 16 && l.button.iconSize <= 20, String(l.button.iconSize));
  assert.equal(l.button.iconColor, l.button.color, 'drawn in currentColor');
});
t('the "Filters" heading has the same drawing, hidden from screen readers; its name is still "Filters"', async (p) => {
  const l = await p.filterLook();
  assert.deepEqual([l.heading.name, l.heading.icons, l.heading.first, l.same], ['Filters', 1, true, true]);
  await p.resize(1280, 800); const d = await p.filterLook();
  assert.deepEqual([d.heading.name, d.heading.icons, d.same], ['Filters', 1, true], 'computer panel');
});
t('the count: hidden with no filters; with 2 filters it shows "2" next to the drawing and the name is "Filters 2"; cleared, hidden again', async (p) => {
  let l = await p.filterLook(); assert.equal(l.count.shown, false); assert.equal(l.button.name, 'Filters');
  await p.filters({ type: 'STEM', overnight: true });
  l = await p.filterLook(); assert.deepEqual([l.count.shown, l.count.text, l.button.name], [true, '2', 'Filters 2']);
  assert.ok(l.count.width >= 20 && l.count.height >= 18, `${l.count.width}×${l.count.height}`);
  await p.clearFilters(); l = await p.filterLook(); assert.equal(l.count.shown, false); assert.equal(l.button.name, 'Filters');
});
for (const [w, h] of [[320, 640], [390, 844]]) {
  t(`at ${w} px: the Filters button at least 44 px tall and inside the screen, with and without the count; contrast 4.5; nothing wider than the screen`, async (p) => {
    await p.resize(w, h);
    const check = async (where) => {
      const l = await p.filterLook(); assert.ok(l.button.height >= 44, `${where}: ${l.button.height} px`); assert.equal(l.button.inside, true, where); assert.equal(l.fits, true, where);
      assert.deepEqual(await p.access(), { unnamed: [], small: [], faint: [] }, where);
    };
    await check('no filters');
    await p.filters({ type: 'STEM', overnight: true }); await check('2 filters');
  });
}

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session10.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
