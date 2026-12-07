// Session 15 (Dec 6, 2026): the new home hero, a camp scene behind the words in the visitor's own time of day (P approved
// HERO_APPROVED_DESIGN_V2 on Dec 6), and the 12 filled child buddies (BUDDIES_APPROVED), with the pony in the mouse's place.
// hero-design-paths.json holds every path the design file itself draws, run in this test browser at 390 and 1280 px.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const tLater = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await fn(p); await p.finish(); }); // opens the site itself
const DESIGN = JSON.parse(fs.readFileSync(new URL('./hero-design-paths.json', import.meta.url), 'utf8'));
const ON = { motion: 'on' }, WHITE = 'rgb(241, 245, 242)';
const layoutAt = (w) => (w >= 900 ? 'computer' : 'phone');
const atWidth = async (p, w, h = 844) => { await p.resize(w, h); await p.motion.openHome(); await p.scene.layoutIs(layoutAt(w)); };

// ---------------- the scene is the approved design ----------------
for (const [w, layout] of [[390, 'phone'], [1280, 'computer']]) {
  t(`at ${w} px: the ${layout} scene draws exactly the design's shapes (every path, in order) in the design's frame`, {}, async (p) => {
    await atWidth(p, w); const s = await p.scene.now();
    assert.equal(s.viewBox, DESIGN[layout].viewBox); assert.equal(s.d.length, DESIGN[layout].d.length); assert.deepEqual(s.d, DESIGN[layout].d);
    assert.equal(s.hidden, true, 'hidden from screen readers');
  });
}
t('the scene is built once and again only when the screen crosses 900 px: phone, computer, phone', {}, async (p) => {
  await atWidth(p, 390); assert.deepEqual((await p.scene.now()).d, DESIGN.phone.d);
  await atWidth(p, 1280, 800); assert.deepEqual((await p.scene.now()).d, DESIGN.computer.d);
  await atWidth(p, 600); assert.deepEqual((await p.scene.now()).d, DESIGN.phone.d);
});

// ---------------- the words ----------------
for (const [w, h] of [[390, 844], [1280, 800]]) {
  t(`at ${w} px: "Find your kid's" / "summer camp" on exactly two lines in a real h1, "Across Washington State" under it; no label above, no old drawing, no camp count`, {}, async (p) => {
    await atWidth(p, w, h);
    assert.deepEqual(await p.scene.words(), { tag: 'H1', lines: 2, headline: ["Find your kid's", 'summer camp'], subtitle: 'Across Washington State', others: 0, digits: false, oldDrawing: false });
  });
}
// 320, 390 and 1280 px are in session13.test.mjs (they replace its old "never touch the drawing" tests)
for (const w of [430, 900, 1920]) {
  tLater(`at ${w} px: plain sky behind the words: the headline and subtitle never touch a tree, mountain, cloud or bird, all through the clouds' drift, the trees' sway and the birds' flight`, ON, async (p) => {
    await p.resize(w, 900); await p.scene.openForced('day'); await p.motion.scrollTop(); await p.scene.layoutIs(layoutAt(w)); await p.scene.settled(); // by day, so the birds fly
    const c = await p.scene.clearSky(); assert.deepEqual(c.hits, [], JSON.stringify(c.why)); assert.ok(c.birdsGap > 0, `birds ${c.birdsGap} px away`); assert.ok(c.lines >= 3);
  });
}
for (const w of [320, 390, 1280, 1920]) {
  t(`at ${w} px: the scene reaches every edge of the hero`, {}, async (p) => {
    await atWidth(p, w, 900); assert.deepEqual(await p.scene.edges(), { box: true, sky: true });
  });
}

// ---------------- time of day ----------------
for (const [name, stars, birds] of [['day', false, true], ['evening', false, true], ['night', true, false]]) {
  tLater(`?scene=${name} shows the ${name} scene${name === 'night' ? ': stars on, birds hidden, white headline' : ''}`, {}, async (p) => {
    await p.scene.openForced(name); const s = await p.scene.now();
    assert.equal(s.theme, name); assert.equal(s.stars, stars); assert.equal(s.birds, birds);
    if (name === 'night') assert.equal(s.headline, WHITE); else assert.notEqual(s.headline, WHITE);
  });
}
for (const [clock, name] of [['12:00', 'day'], ['18:00', 'evening'], ['22:00', 'night'], ['05:00', 'night'], ['06:59', 'night'], ['07:00', 'day'], ['16:59', 'day'], ['17:00', 'evening'], ['19:59', 'evening'], ['20:00', 'night']]) {
  tLater(`the visitor's clock at ${clock}: the ${name} scene`, {}, async (p) => { await p.scene.openAt(clock); assert.equal((await p.scene.now()).theme, name); });
}
tLater('when the time of day changes (16:59 → 17:00) the scene turns to evening, with the 1.2 s colour fade only while it changes', ON, async (p) => {
  await p.scene.openAt('16:59'); assert.equal((await p.scene.now()).theme, 'day'); assert.equal(await p.scene.fading(), false);
  await p.scene.clockForward(1); assert.equal((await p.scene.now()).theme, 'evening'); assert.equal(await p.scene.fading(), true);
  await p.sleep(1500); assert.equal(await p.scene.fading(), false);
});
for (const name of ['day', 'evening', 'night']) {
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    tLater(`${name} at ${w} px: text contrast at least 4.5, every control named and 44 px, nothing wider than the screen`, {}, async (p) => {
      await p.resize(w, h); await p.scene.openForced(name); await p.scene.layoutIs(layoutAt(w));
      assert.deepEqual(await p.access(), { unnamed: [], small: [], faint: [] }); assert.ok((await p.screen()).width <= w);
    });
  }
}

// ---------------- motion ----------------
t('reduce motion: nothing moves in the hero, and the layers do not rise in', { motion: 'reduce' }, async (p) => {
  await p.motion.openHome(); await p.sleep(150);
  assert.deepEqual(await p.motion.hero(), []); assert.equal(await p.scene.rising(), 0);
});
tLater('at night (stars and fireflies too) every loop of the scene pauses when the hero is scrolled off screen, and runs again when back', ON, async (p) => {
  await p.resize(390, 600); await p.scene.openForced('night'); await p.scene.settled(); await p.motion.heroState('running');
  assert.equal(await p.motion.scrollPastHero(), true); await p.motion.heroState('paused');
  await p.motion.scrollTop(); await p.motion.heroState('running');
});
t('the layers rise in once per visit: coming back to the home view shows the scene already settled', ON, async (p) => {
  await p.motion.openHome(); await p.scene.settled();
  await p.search({}); await p.motion.openHome(); assert.equal(await p.scene.rising(), 0, 'no second entrance');
  await p.openCamp(SAMPLE.orkila); await p.motion.openHome(); assert.equal(await p.scene.rising(), 0);
});

// ---------------- buddies ----------------
const ORDER = ['cat', 'frog', 'giraffe', 'bear', 'bunny', 'fish', 'bird', 'owl', 'turtle', 'pony', 'penguin', 'dog'];
t('buddies: 12 in the picker, in order, labelled "Pony" and "Bird"; the chosen tile keeps its outline; no outline buddy left anywhere', {}, async (p) => {
  await p.signUp(); await p.untilOpen('add child');
  const tiles = await p.scene.pickerTiles();
  assert.deepEqual(tiles.map((x) => x.id), ORDER);
  assert.deepEqual(tiles.map((x) => x.label), ['Cat', 'Frog', 'Giraffe', 'Bear', 'Bunny', 'Fish', 'Bird', 'Owl', 'Turtle', 'Pony', 'Penguin', 'Dog']);
  assert.ok(tiles.find((x) => x.selected).border >= 2 && tiles.filter((x) => !x.selected).every((x) => x.border === 1), 'the chosen tile has the thicker outline');
  assert.deepEqual(await p.scene.buddyLook(), { classes: ['buddy-icon'], outlineRule: false });
});
t('buddies: a new child saved with the pony stores "pony"', {}, async (p) => {
  await p.signUp(); await p.addChild('Maya', '8', { buddy: 'pony' });
  assert.deepEqual((await p.stored('user_children')).map((c) => c.emoji), ['pony']);
  assert.deepEqual(await p.buddiesOn('tabs'), ['pony']);
});
t('buddies: a child stored as "mouse" shows the pony everywhere; saving that child stores "pony"', {}, async (p) => {
  await p.signUp(); await p.addChild('Maya', '8', { buddy: 'turtle' }); await p.addChild('Leo', '6', { buddy: 'owl' });
  await p.changeStored('user_children', { emoji: 'mouse' }); await p.reload();
  assert.deepEqual(await p.buddiesOn('tabs'), ['pony', 'pony']); assert.deepEqual(await p.buddiesOn('family'), ['pony', 'pony']);
  await p.openCamp(SAMPLE.orkila); await p.tapAddToCalendar(); await p.untilOpen('add camp'); assert.deepEqual(await p.buddiesOn('which child'), ['pony', 'pony']); await p.closeForm('add camp');
  assert.deepEqual(await p.scene.buddyLook(), { classes: ['buddy-icon'], outlineRule: false });
  await p.editChild('Maya', { age: '9' }); assert.deepEqual((await p.stored('user_children')).map((c) => c.emoji), ['pony', 'mouse']);
});

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session15.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
