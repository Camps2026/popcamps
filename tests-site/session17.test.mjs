// Session 17 (Dec 9, 2026): a calmer scroll. The home scene's layers move with the scroll a quarter as much as before
// (0.125 of scroll × depth, was 0.5), still capped at 400 px of scroll; at the top of the page every layer is exactly where it
// was. With the phone's "reduce motion" setting on, nothing moves with the scroll. The gentle loops (sun glow, clouds …) stay.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const tLater = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await fn(p); await p.finish(); }); // opens the site itself
const ON = { motion: 'on' }, REDUCE = { motion: 'reduce' };
const DEPTHS = [0.06, 0.1, 0.12, 0.2, 0.28, 0.4, 0.55, 0.85];   // far (sun) to near (foreground pines)
const CALM = 0.125;                                             // a quarter of Session 15's 0.5
const home = async (p, w) => { await p.resize(w, 844); await p.scene.openForced('day'); await p.scene.settled(); };
// Each layer sits min(scroll, 400) × depth × 0.125 drawing units above its place (0.1-unit rounding allowed)
const expected = (d, y) => d.layers.map((l) => Math.round(Math.min(y, 400) * l.r * CALM * d.scale * 10) / 10);
const near = (got, want) => got.every((v, i) => Math.abs(v - want[i]) <= 0.2);

for (const w of [390, 1280]) {
  tLater(`at ${w} px: at the top every layer is in its place; scrolling moves each a quarter of before (scroll × depth × 0.125)`, {}, async (p) => {
    await home(p, w);
    const top = await p.scene.depthAt(0);
    assert.deepEqual(top.layers.map((l) => l.r), DEPTHS);
    assert.ok(top.layers.every((l) => l.tf === 'translate(0 0.0)'), JSON.stringify(top.layers));
    for (const y of [100, 200, 300, 400, 600]) {
      const d = await p.scene.depthAt(y), got = d.layers.map((l) => l.px);
      assert.ok(near(got, expected(d, y)), `scroll ${y}: ${got} (expected ${expected(d, y)})`);
    }
    const back = await p.scene.depthAt(0);
    assert.ok(back.layers.every((l) => l.tf === 'translate(0 0.0)'), 'back at the top, every layer is in its place again');
  });
}
tLater('at 390 px: after 300 px of scroll the foreground pines have moved under 40 px (they moved about 139 px before), the sun under 3 px', {}, async (p) => {
  await home(p, 390);
  const d = await p.scene.depthAt(300), px = d.layers.map((l) => l.px);
  assert.ok(px[7] > 0 && px[7] < 40, `foreground ${px[7]} px`); assert.ok(px[0] > 0 && px[0] < 3, `sun ${px[0]} px`);
  assert.ok(px.every((v, i) => i === 0 || v >= px[i - 1]), `nearer layers still move more: ${px}`);
});
for (const w of [390, 1280]) {
  tLater(`reduce motion, at ${w} px: no layer ever moves with the scroll`, REDUCE, async (p) => {
    await home(p, w);
    for (const y of [0, 100, 300, 600]) {
      const d = await p.scene.depthAt(y);
      assert.ok(d.layers.every((l) => l.tf === 'translate(0 0.0)'), `scroll ${y}: ${JSON.stringify(d.layers.map((l) => l.tf))}`);
    }
  });
}
tLater('the gentle motion that is not tied to the scroll still runs: sun glow, clouds, mist, trees, birds, fire', ON, async (p) => {
  await home(p, 390); await p.motion.heroState('running');
  const names = new Set((await p.motion.hero()).map((a) => a.name));
  for (const n of ['pcHalo', 'pcCloud', 'pcMist', 'pcTree', 'pcBirds', 'pcFlame']) assert.ok(names.has(n), `${n} runs`);
  await p.scene.depthAt(200); await p.scene.depthAt(0); await p.motion.heroState('running');   // and still runs after a scroll
});

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session17.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
