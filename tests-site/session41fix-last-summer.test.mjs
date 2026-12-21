// Session 41-fix: a long row in "Last summer's dates (2026)" wraps onto the next line instead of running past the list's edge,
// so every word can be read at 320 px, 390 px and desktop width. Short rows stay on one line.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP } from './page.mjs';

const ROWS = ['Week 3 Jul 13–17: Myth & Monsters', 'Week 9 Aug 24–28: Epic Showcase / Collaborative Masterpiece',
  'Year-round | Mighty Mite Martial Arts (4–6): Wed/Sat | Capoeira (4–6 & 7–12): Tue/Thu | Kids Kickboxing (7–12): Mon/Wed | Teen Muay Thai (13–17): Fri Jul 6',
  'Aug 3–7: SlimetopiaSpaceExplorersFrostbittenXstreamSTEAMSportsCamp'];   // one long word with no space in it
const CFG = { campPatch: { 122: { session_dates: ROWS.join(', ') } } };
let site; before(async () => { site = await startSite(); }); after(() => site.close());

for (const w of [320, 390, 1280]) test(`at ${w} px every row of "Last summer's dates (2026)" stays inside the list, all its words shown; a short row is one line`, async () => {
  const p = await newPage(site, CFG); await p.s41fix.resize(w); await p.open(); await p.openCamp(CAMP.noDates);
  const rows = await p.s41fix.lastSummer(); assert.deepEqual(rows.map((r) => r.text), ROWS);
  for (const r of rows) assert.ok(r.fits, `runs past the edge at ${w} px: ${r.text}`);
  assert.equal(rows[0].lines, 1); if (w < 1000) assert.ok(rows[2].lines > 1, 'the long row wraps');
  await p.finish();
});
