// A second week of the same camp for the same child, with the database rule found live on Nov 30, 2026 (OLD) and with the rule of
// schedule-weeks-unique-2026-11-30.sql (NEW). These tests set the rule themselves, whatever SCHEDULES_UNIQUE says.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const { steve, arena } = CAMP, W1 = '2027-07-05|2027-07-09', W2 = '2027-07-12|2027-07-16', week = (w) => w.split('|');
const S1 = `${steve.name} ${W1}`, S2 = `${steve.name} ${W2}`;
const rows = async (p) => (await p.stored('user_schedules')).map((r) => `${r.camp_supabase_id} ${r.custom_dates}`);
const family = async (rule) => { const p = await newPage(site, { schedulesUnique: rule }); await p.open(); await p.newFamily(); await p.openCamp(steve); return p; };

test('OLD rule: a second week FAILS — the honest retry message, nothing added, nothing lost, the window stays', async () => {
  const p = await family('old');
  assert.equal(await p.addToCalendar('Maya', ...week(W2)), "That wasn't saved. Please check your connection and try again.");
  assert.deepEqual([await p.openForms(), await rows(p)], [['add camp'], [`8 ${W1}`]]);
  await p.closeForm('add camp'); await p.calendarIs({ Maya: [S1] }); await p.reload(); await p.calendarIs({ Maya: [S1] });
  await p.openCamp(arena); assert.match(await p.addToCalendar('Maya', ...week(W2)), /Added/, 'another camp that week is fine');
  await p.finish();
});
test('NEW rule: a second week SUCCEEDS, is stored, and survives a reload', async () => {
  const p = await family('new');
  assert.equal(await p.addToCalendar('Maya', ...week(W2)), "Added to Maya's calendar");
  assert.deepEqual(await rows(p), [`8 ${W1}`, `8 ${W2}`]); await p.calendarIs({ Maya: [S1, S2] }); await p.reload(); await p.calendarIs({ Maya: [S1, S2] }); await p.finish();
});
for (const rule of ['old', 'new']) test(`${rule.toUpperCase()} rule: an exact repeat is refused even when this window does not know about it (added in another tab)`, async () => {
  const p = await family(rule); await p.removeEntry('Maya', steve, week(W1)[0]); await p.openCamp(steve); assert.equal(await p.chooseDates('Maya', ...week(W1)), true);
  await p.storeEntryElsewhere(steve, W1); await p.answerRegistered(); await p.message(/That wasn't saved/); assert.deepEqual(await rows(p), [`8 ${W1}`]); await p.finish();
});
test('NEW rule: removing a child with two weeks of one camp — if the last step fails, both weeks are put back', async () => {
  const p = await family('new'); await p.addToCalendar('Maya', ...week(W2)); await p.cfg({ fail: { 'user_children.delete': 1 } });
  await p.removeChild('Maya', { fails: true }); await p.message(/That wasn't saved/); await p.closeForm('edit child'); await p.calendarIs({ Maya: [S1, S2] }); assert.deepEqual(await rows(p), [`8 ${W1}`, `8 ${W2}`]);
  await p.reload(); await p.calendarIs({ Maya: [S1, S2] }); await p.removeChild('Maya'); assert.deepEqual([await rows(p), await p.stored('user_children')], [[], []]); await p.finish();
});
