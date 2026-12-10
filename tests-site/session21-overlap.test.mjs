// Session 21 (Dec 9, 2026): the Overlap label on calendar cards.
// - One child's view: when two camps share a week, each card shows the overlap picture and "Overlap" at the top LEFT (the
//   slot that was empty); the "Registered" / "Not registered yet" badge stays at the top right, where it is on every card.
// - All kids: unchanged. Children top left, badge top right, the small overlap picture (read out "Overlap") just left of it.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, arena } = CAMP, { orkila } = SAMPLE;
const J5 = '2027-07-05', J9 = '2027-07-09';

// Maya: Steve & Kate's and Arena on Jul 5–9 (they overlap), Orkila on Jul 12–16 (no overlap). Leo: Orkila on Jul 12–16.
async function family(p, w) {
  await p.resize(w, 844); await p.newFamily();
  await p.openCamp(arena); await p.addToCalendar('Maya', J5, J9);
  await p.openCamp(orkila); await p.tapAddToCalendar(); await p.untilOpen('add camp'); await p.addToCalendar('Maya', '2027-07-12', '2027-07-16');
  await p.addChild('Leo', '6'); await p.openCamp(orkila); await p.tapAddToCalendar(); await p.untilOpen('add camp'); await p.addToCalendar('Leo', '2027-07-12', '2027-07-16');
}
const byCamp = (cards) => Object.fromEntries(cards.map((c) => [c.camp, c]));

for (const w of [390, 1280]) {
  t(`at ${w} px, one child: "Overlap" sits top left in the badge's row; the badge stays top right, as on a card without an overlap`, {}, async (p) => {
    await family(p, w); await p.selectChild('Maya');
    const c = byCamp(await p.cardTops()), plain = c[orkila.name];
    assert.equal(plain.overlap, null, 'a camp without an overlap shows nothing at the left');
    for (const camp of [steve, arena]) {
      const o = c[camp.name].overlap;
      assert.deepEqual({ text: o.text, label: o.label, role: o.role, icon: o.icon }, { text: 'Overlap', label: null, role: null, icon: true }, camp.name);
      assert.ok(o.left <= 20, `${camp.name}: at the card's left edge (${o.left} px in)`);
      assert.ok(o.sameRow, `${camp.name}: in the badge's row`); assert.ok(o.gapToBadge >= 8, `${camp.name}: clear of the badge (${o.gapToBadge} px)`);
      assert.deepEqual([c[camp.name].badgeRight, c[camp.name].badgeTop], [plain.badgeRight, plain.badgeTop], `${camp.name}: the badge is where it is on every card`);
    }
  });

  t(`at ${w} px, All kids is unchanged: children top left, badge top right, the small overlap picture just left of the badge`, {}, async (p) => {
    await family(p, w); await p.selectChild('Maya'); const one = byCamp(await p.cardTops());
    await p.showAllKids(); const c = byCamp(await p.cardTops());
    assert.deepEqual(c[orkila.name].kids.names, ['Maya', 'Leo']); assert.equal(c[orkila.name].overlap, null);
    for (const camp of [steve, arena]) {
      const x = c[camp.name], o = x.overlap;
      assert.deepEqual(x.kids.names, ['Maya']); assert.ok(x.kids.left <= 20, `${camp.name}: children at the left`);
      assert.deepEqual({ text: o.text, label: o.label, role: o.role, icon: o.icon }, { text: '', label: 'Overlap', role: 'img', icon: true }, camp.name);
      assert.ok(o.sameRow && o.gapToBadge >= 0 && o.gapToBadge <= 12, `${camp.name}: just left of the badge (${o.gapToBadge} px)`);
      assert.equal(x.badgeRight, one[camp.name].badgeRight, `${camp.name}: the badge sits as in one child's view`);
    }
  });
}

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session21-overlap.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
