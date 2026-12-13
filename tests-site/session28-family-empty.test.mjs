// Session 28 (Dec 12, 2026): My family without children shows the site's own empty box, like "No saved camps yet".
// - No children: "No children yet", "Add a child to plan their summer." and the green "+ Add a child" in one full-width box.
// - One or more: the children and the plain white "+ Add a child", exactly as before: the box leaves nothing behind.
// It is always the same one button, so there are never two and the keyboard never loses it. In plain actions only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const EMPTY = 'No children yet Add a child to plan their summer. + Add a child', ONE = { all: 1, usable: 1, texts: ['+ Add a child'] };
const noKids = async (p) => { await p.signUp(); await p.cancelChild(); await p.go('profile'); };

t('no children: the same look as "No saved camps yet" and the empty calendar\'s "Find camps"', {}, async (p) => {
  await noKids(p); assert.equal(await p.family.words(), EMPTY); const mine = await p.family.look('profile-add');
  await p.go('calendar'); assert.deepEqual(mine, await p.family.look('calendar-empty'));
  await p.savedCamps(); assert.deepEqual(mine, await p.family.look('saved-empty'));
});
for (const w of [320, 390, 1280]) {
  t(`at ${w} px: signed out and signed in without children, the box is as wide as the Account box, 24 px above "Account", readable, with one button`, {}, async (p) => {
    await p.resize(w, 844);
    const ok = async () => { assert.equal(await p.family.words(), EMPTY); assert.deepEqual(await p.family.place(), { sameWidth: true, centred: true, gap: 24, fits: true }); assert.deepEqual(await p.family.addButtons(), ONE); assert.deepEqual(await p.access(), { unnamed: [], small: [], faint: [] }); };
    await p.go('profile'); await ok(); await noKids(p); await ok();
  });
  t(`at ${w} px: 1 and 3 children: the wrapper has no look of its own and moves nothing on the page; one white button; the calendar keeps its own`, {}, async (p) => {
    await p.resize(w, 844); await p.signUp(); await p.addChild('Maya', '8');
    for (const more of [[], ['Leo', 'Ava']]) {
      for (const k of more) await p.addChild(k, '6', { from: 'profile' });
      await p.go('profile'); assert.equal((await p.readChildren()).length, more.length + 1); assert.equal(await p.family.words(), '+ Add a child');
      const { checked, ...x } = await p.family.wrapper(); assert.ok(checked > 20);
      assert.deepEqual(x, { cls: '', style: '', css: ['0px', '0px', 'rgba(0, 0, 0, 0)', '0px', '0px', 'start'], shown: 1, moved: 0 });
      assert.deepEqual(await p.family.addButtons(), ONE);
      await p.go('calendar'); assert.deepEqual(await p.family.addButtons('calendar'), { all: 1, usable: 1, texts: ['+ Add child'] });
    }
  });
}
t('the first child from the box: the list and the white button take its place without a reload, the keyboard stays on the button; the last child removed: the box is back', {}, async (p) => {
  await noKids(p); await p.family.tabToAdd(); await p.family.press(); await p.untilOpen('add child'); await p.family.escape(); assert.equal(await p.family.onAdd(), true, 'after cancelling');
  await p.family.press(); await p.untilOpen('add child'); await p.addChild('Maya', '8');
  assert.deepEqual(await p.readChildren(), ['Maya, 8']); assert.equal(await p.family.words(), '+ Add a child'); assert.equal(await p.family.onAdd(), true, 'after adding');
  await p.family.press(); await p.untilOpen('add child'); await p.family.escape();
  await p.removeChild('Maya'); assert.deepEqual(await p.readChildren(), []); assert.equal(await p.family.words(), EMPTY); assert.deepEqual(await p.family.addButtons(), ONE);
});
t('signed out: the box\'s button asks to sign up first, then opens one add-child form; logging out brings the box back', {}, async (p) => {
  await p.startAddChild('profile'); await p.untilOpen('sign up'); assert.equal(await p.family.formsOpen(), 0);
  await p.signUp(); await p.untilOpen('add child'); assert.equal(await p.family.formsOpen(), 1); await p.addChild('Maya', '8');
  await p.go('profile'); assert.deepEqual(await p.readChildren(), ['Maya, 8']); await p.logOut(); await p.go('profile'); assert.equal(await p.family.words(), EMPTY);
});
