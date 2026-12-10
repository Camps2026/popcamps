// Session 11 (Dec 4, 2026): a gently alive hero and small touches. CSS only (plus one observer that pauses the hero off
// screen or in a hidden tab), only transform and opacity, nothing with "reduce motion". Sheets animate opening only.
// These tests keep the site's own motion (cfg.motion); every other test file still runs with all motion off.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const tLater = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await fn(p); await p.finish(); }); // opens the site itself
const ON = { motion: 'on' }, REDUCE = { motion: 'reduce' };
const SCENE_PARTS = ['circle', 'pc-birds', 'pc-cloud', 'pc-cloud c2', 'pc-flame', 'pc-halo', 'pc-lamp', 'pc-mist', 'pc-mist m2', 'pc-mist m3', 'pc-sh', 'pc-sh s2', 'pc-tree', 'pc-tree t2', 'pc-wing', 'pc-wing w2'], OWNER_PARTS = ['st-flame', 'st-halo', 'st-lamp', 'st-mist'];
const parts = (l) => [...new Set(l.map((a) => a.part))].sort();

// ---------------- the hero ----------------
// Session 15: the home hero is now the camp scene (HERO_APPROVED_DESIGN_V2); this replaces the old drawing's "rays, sun, flag,
// both water lines and the bird each have their own loop" with the same check for the scene's moving parts.
tLater('home hero (the camp scene): sun glow, clouds, mist, lake, fire, trees, birds, sparks and stars each have their own loop', ON, async (p) => {
  await p.scene.openForced('day'); await p.scene.settled(); await p.motion.heroState('running'); // by day: the birds fly (at night they rest)
  const l = await p.motion.hero();
  assert.deepEqual([...new Set(l.map((a) => a.name))].sort(), ['pcBirds', 'pcCloud', 'pcFlame', 'pcFlap', 'pcHalo', 'pcLamp', 'pcMist', 'pcMote', 'pcSh', 'pcTree', 'pcTw']);
  assert.deepEqual(parts(l), SCENE_PARTS);
});
// Session 16 replaces "owner hero (the same drawing, fewer parts): only rays, sun and flag move": the owner page now has the mini
// camp scene; its sun glow, mist, fire glow and flame loop (the layers rise in once)
t('owner page (the mini camp scene): only the sun glow, mist, fire glow and flame loop', ON, async (p) => {
  await p.motion.openOwner();
  const l = (await p.motion.hero('owner')).filter((a) => a.name !== 'st-in');
  assert.deepEqual(parts(l), OWNER_PARTS); assert.deepEqual([...new Set(l.map((a) => a.name))].sort(), ['st-flame', 'st-halo', 'st-lamp', 'st-mist']);
});
t('the hero pauses when scrolled off screen and runs again when back', ON, async (p) => {
  await p.resize(390, 600); await p.motion.openHome(); await p.motion.heroState('running');
  assert.equal(await p.motion.scrollPastHero(), true, 'the hero is off screen');
  await p.motion.heroState('paused');
  await p.motion.scrollTop(); await p.motion.heroState('running');
});
t('reduce motion: nothing moves in the hero or in the sheets; sheets open at once', REDUCE, async (p) => {
  await p.motion.openHome(); await p.sleep(150);
  assert.deepEqual(await p.motion.hero(), []);
  assert.deepEqual(await p.motion.openDateSheet(), ['none', 'none']); assert.equal(await p.motion.sheetAnims(), 0);
  await p.motion.closeDateSheet();
  await p.motion.openOwner(); await p.sleep(150); assert.deepEqual(await p.motion.hero('owner'), []);
  await p.search({}); assert.deepEqual(await p.motion.openFiltersSheet(), ['none', 'none']); assert.equal(await p.motion.sheetAnims(), 0);
});

// ---------------- only transform and opacity; nothing new loaded ----------------
t('every motion rule of the site changes only transform or opacity (the home scene\'s colour fade between times of day apart)', ON, async (p) => {
  const r = await p.motion.rules();
  for (const [name, props] of Object.entries(r.keyframes)) assert.ok(props.every((x) => x === 'transform' || x === 'opacity'), `${name}: ${props}`);
  for (const name of ['m-turn', 'm-glow', 'm-flutter', 'm-sway', 'm-bob', 'm-pop', 'm-fade', 'm-up', 'm-rise16', 'm-rise',
    'pcRise', 'pcHalo', 'pcCloud', 'pcMist', 'pcSh', 'pcLamp', 'pcFlame', 'pcTree', 'pcBirds', 'pcFlap', 'pcMote', 'pcTw']) assert.ok(r.keyframes[name], `${name} is there`);
  assert.ok(r.transitions.every((x) => ['transform', 'opacity', 'none'].includes(x)), String(r.transitions));
  // Session 15, the one exception: the home scene's colours fade for 1.2 s while the time of day changes, only inside .pc-fading
  assert.deepEqual(r.fading, ['background-color', 'color', 'fill', 'opacity', 'stop-color', 'stroke']);
  assert.ok(r.fadeRules.length > 0 && r.fadeRules.every((sel) => sel.split(',').every((x) => x.trim().startsWith('.home-hero.pc-fading'))), String(r.fadeRules));
});
test('no new requests: with motion on the page asks for exactly the same addresses as with motion off', async () => {
  const seen = [];
  for (const cfg of [{}, ON]) { const p = await newPage(site, cfg); await p.open(); await p.motion.openHome(); await p.sleep(300); seen.push(await p.motion.requests()); await p.finish(); }
  assert.deepEqual(seen[1], seen[0]);
});
test('no new files: index.html points to no GIF, video, Lottie or motion library', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /\.gif\b|\.mp4\b|\.webm\b|lottie|gsap|anime(\.min)?\.js|animate\.css/i);
});

// ---------------- small touches ----------------
t('sheets open with motion (phone: slide up; the Filters sheet too) and close at once', ON, async (p) => {
  await p.motion.openHome();
  assert.deepEqual(await p.motion.openDateSheet(), ['m-fade', 'm-up']);
  assert.equal(await p.motion.closeDateSheet(), false, 'gone at once');
  await p.search({}); assert.deepEqual(await p.motion.openFiltersSheet(), ['m-fade', 'm-up']);
});
t('a computer: the sheet fades and rises', ON, async (p) => {
  await p.resize(1280, 800); await p.motion.openHome();
  assert.deepEqual(await p.motion.openDateSheet(), ['m-fade', 'm-rise16']);
  assert.equal(await p.motion.closeDateSheet(), false);
});
t('the heart pops when a camp is saved, not when un-saved', ON, async (p) => {
  await p.search({});
  assert.deepEqual(await p.motion.tapCardHeart(CAMP.steve), { saved: true, pop: 'm-pop' });
  assert.deepEqual(await p.motion.tapCardHeart(CAMP.steve), { saved: false, pop: 'none' });
});
t('results cards: after "Show more camps" only the new cards fade in; after a filter only the cards that weren\'t shown', { ...ON, copies: 3 }, async (p) => {
  await p.search({}); await p.sleep(400);
  const first = (await p.motion.cardIds()).map(Number);
  let t0 = await p.motion.now(); await p.showMore();
  const both = (await p.motion.cardIds()).map(Number), added = both.filter((id) => !first.includes(id));
  assert.equal(added.length, 30); assert.deepEqual((await p.motion.cardsStartedSince(t0)).sort(), added.sort());
  await p.sleep(400); t0 = await p.motion.now(); await p.filters({ type: 'Sports' });
  const now = (await p.motion.cardIds()).map(Number), fresh = now.filter((id) => !both.includes(id));
  assert.deepEqual((await p.motion.cardsStartedSince(t0)).sort(), fresh.sort());
});

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session11.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
