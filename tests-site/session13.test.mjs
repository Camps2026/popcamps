// Session 13 (Dec 5, 2026) gave the old home drawing's sun more room. Session 15 (Dec 6, 2026) replaced that drawing with the
// camp scene, so these are the same three checks for the new hero: where the sun sits, that its moving part stays centred
// on it, and that the words never touch the picture. In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const ON = { motion: 'on' };

// replaces "the sun at (122, 6); its rays end at least 12 units above the tree top"
t('the sun sits at (318, 108) in the scene, inside the picture, on a phone and on a computer', {}, async (p) => {
  for (const [w, h, layout] of [[390, 844, 'phone'], [1280, 800, 'computer']]) {
    await p.resize(w, h); await p.motion.openHome(); await p.scene.layoutIs(layout); const s = await p.scene.now();
    assert.equal(s.layout, layout);
    const [x0, y0, vw, vh] = s.viewBox.split(' ').map(Number); assert.ok(318 - 52 >= x0 && 318 + 52 <= x0 + vw && 108 - 52 >= y0 && 108 + 52 <= y0 + vh, `${layout}: the sun and its glow inside ${s.viewBox}`);
    const g = await p.scene.glowAt(0); assert.ok(Math.abs(g.halo[0] - g.sun[0]) <= 0.6 && Math.abs(g.halo[1] - g.sun[1]) <= 0.6, `${layout}: glow ${g.halo}, sun ${g.sun}`);
  }
});
// replaces "the rays turn around the sun's centre": the scene's sun has a glow that grows and shrinks instead of turning rays
t('the sun\'s glow grows and shrinks around the sun\'s own centre (stopped at four moments of its loop)', ON, async (p) => {
  await p.motion.openHome(); await p.motion.heroState('running'); const sizes = [];
  for (const sec of [0, 1.25, 2.5, 5]) {
    const g = await p.scene.glowAt(sec); sizes.push(g.halo[2]);
    assert.ok(Math.abs(g.halo[0] - g.sun[0]) <= 0.6 && Math.abs(g.halo[1] - g.sun[1]) <= 0.6, `at ${sec} s: glow ${g.halo}, sun ${g.sun}`);
  }
  assert.ok(sizes[3] > sizes[0] * 1.2, `it really grows: ${sizes}`);
});
// replaces "the headline and the drawing never touch; the headline still takes N lines" (320, 390, 1280 px)
for (const [w, h] of [[320, 640], [390, 844], [1280, 800]]) {
  t(`at ${w} px: the headline and "Across Washington State" never touch a tree, mountain, cloud or bird; the headline takes 2 lines; nothing wider than the screen`, ON, async (p) => {
    await p.resize(w, h); await p.scene.openForced('day'); await p.motion.scrollTop(); await p.scene.layoutIs(w >= 900 ? 'computer' : 'phone'); await p.scene.settled(); // by day, so the birds fly
    const c = await p.scene.clearSky(); assert.deepEqual(c.hits, [], JSON.stringify(c.why)); assert.ok(c.birdsGap > 0, `birds ${c.birdsGap} px away`);
    assert.equal((await p.scene.words()).lines, 2); assert.equal((await p.screen()).width <= w, true);
  });
}

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session13.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
