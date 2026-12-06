// Session 13 (Dec 5, 2026): more room in the home hero drawing. The sun sits higher and further right, the tree moves right,
// the right water line and the roof dot move with them; tent, flag, door, bird, left water line and left dot unchanged.
// The rays still turn around the sun's own centre. The owner page drawing is left as it was. In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const ON = { motion: 'on' };

t('the sun at (122, 6); its rays end at least 12 units above the tree top (23 vs 44); the picture holds them all', {}, async (p) => {
  await p.motion.openHome(); const a = await p.motion.homeArt();
  assert.deepEqual(a.sun, [122, 6]); assert.equal(a.raysBottom, 23); assert.equal(a.treeTop, 44);
  assert.ok(a.treeTop - a.raysBottom >= 12, `${a.treeTop - a.raysBottom} units`);
  assert.equal(a.viewBox, '0 -14 142 126');
  const [x0, y0, w, h] = a.viewBox.split(' ').map(Number), [l, top, r, bottom] = a.raysBox;
  assert.ok(l >= x0 && top >= y0 && r <= x0 + w && bottom <= y0 + h, `rays ${a.raysBox} inside the picture`);
});
t('the rays turn around the sun\'s centre: the turning point is 122px 6px, and a quarter turn later the rays are still centred on the sun', ON, async (p) => {
  await p.motion.openHome(); await p.motion.heroState('running');
  assert.deepEqual((await p.motion.homeArt()).origins, ['122px 6px', '122px 6px']);
  for (const sec of [0, 15, 7.5, 40]) {
    const s = await p.motion.stopSunAt(sec);
    assert.ok(Math.abs(s.rays[0] - s.sun[0]) <= 0.6 && Math.abs(s.rays[1] - s.sun[1]) <= 0.6, `at ${sec} s (turned ${s.turned}°): rays ${s.rays}, sun ${s.sun}`);
  }
  assert.equal((await p.motion.stopSunAt(15)).turned, 90, 'it really turned');
});
for (const [w, h, lines] of [[320, 640, 5], [390, 844, 2], [1280, 800, 2]]) {
  t(`at ${w} px: the headline and the drawing never touch; the headline still takes ${lines} lines, as before; nothing wider than the screen`, {}, async (p) => {
    await p.resize(w, h); await p.motion.openHome(); const l = await p.motion.homeLayout();
    assert.equal(l.overlap, false); assert.ok(l.gap >= 8, `${l.gap} px apart`); assert.equal(l.lines, lines);
    assert.equal(l.inside, true); assert.equal(l.fits, true);
  });
}

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session13.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
