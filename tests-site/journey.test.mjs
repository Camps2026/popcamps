// The whole journey of a parent, one child and two, with both database rules: NEW (several weeks of one camp per child, see
// schedule-weeks-unique-2026-11-30.sql) and OLD (found live on Nov 30, 2026), where only the second week is refused.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const { steve } = CAMP, W1 = ['2027-07-05', '2027-07-09'], W2 = ['2027-07-12', '2027-07-16'], MOVED = ['2027-07-06', '2027-07-09'];
const entry = (w, extra = '') => `${steve.name} ${w.join('|')}${extra}`;
const rows = async (p) => (await p.stored('user_schedules')).map((r) => `${r.custom_dates}${r.registered ? ' registered' : ''}${r.notes ? ` "${r.notes}"` : ''}`).sort();

// What every child goes through; kids: [[name, age], …]. The first one is renamed and removed at the end.
async function journey(rule, kids) {
  const p = await newPage(site, { schedulesUnique: rule }), twoWeeks = rule === 'new', names = kids.map(([n]) => n), first = names[0];
  const calendar = (f) => Object.fromEntries(names.map((n) => [n, f(n)]));
  await p.open(); await p.signUp();                                                              // sign up
  for (const [name, age] of kids) await p.addChild(name, age);                                   // add the children
  assert.deepEqual((await p.stored('user_children')).map((c) => [c.name, c.age]), kids); await p.calendarIs(calendar(() => []));

  for (const name of names) {
    await p.openCamp(steve); assert.equal(await p.addToCalendar(name, ...W1), `Added to ${name}'s calendar`);   // week 1
    await p.openCamp(steve); const said = await p.addToCalendar(name, ...W2);                                    // week 2 of the same camp
    if (twoWeeks) assert.equal(said, `Added to ${name}'s calendar`);
    else { assert.equal(said, "That wasn't saved. Please check your connection and try again."); assert.deepEqual(await p.openForms(), ['add camp']); await p.closeForm('add camp'); }
    await p.openCamp(steve); assert.equal(await p.chooseDates(name, '2027-07-08', '2027-07-13'), false, 'an overlapping week is refused');
    await p.message(new RegExp(`^Already on ${name}'s calendar for Jul 5–9`)); await p.closeForm('add camp');
  }
  const weeks = twoWeeks ? [entry(W1), entry(W2)] : [entry(W1)];
  await p.calendarIs(calendar(() => weeks)); assert.equal((await rows(p)).length, weeks.length * names.length);

  assert.equal(await p.editDates(first, steve, W1[0], ...MOVED), 'Dates updated');               // edit a week's dates
  assert.equal(await p.saveNote(first, steve, MOVED[0], 'bring sunscreen'), 'Note saved');       // save a note
  assert.match(await p.markRegistered(first, steve, MOVED[0]), /Marked as Registered/);          // mark registered
  const changed = calendar((n) => (n === first ? [entry(MOVED, ' registered "bring sunscreen"'), ...weeks.slice(1)] : weeks));
  const everything = async () => {
    await p.calendarIs(changed); await p.go('profile'); assert.deepEqual(await p.readChildren(), kids.map(([n, a]) => `${n}, ${a}`));
    assert.deepEqual(await rows(p), [...names.slice(1).flatMap(() => weeks), ...changed[first]].map((e) => e.slice(steve.name.length + 1)).sort());
  };
  await everything();
  await p.reload(); await everything();                                                          // reload
  await p.logOut(); assert.deepEqual(await p.readCalendar(), {}); await p.logIn(); await everything();   // log out, log in: everything is still there

  const gone = twoWeeks ? W2 : MOVED;                                                            // remove one week
  assert.match(await p.removeEntry(first, steve, gone[0]), /Removed/);
  const left = { ...changed, [first]: twoWeeks ? changed[first].slice(0, 1) : [] }; await p.calendarIs(left);

  await p.editChild(first, { name: 'Maia', age: '9' });                                          // edit the child's name and age
  const { [first]: own, ...others } = left; await p.calendarIs({ Maia: own, ...others }); await p.go('profile'); assert.deepEqual(await p.readChildren(), ['Maia, 9', ...kids.slice(1).map(([n, a]) => `${n}, ${a}`)]);

  assert.deepEqual((await p.stored('user_children')).map((c) => [c.name, c.age]), [['Maia', '9'], ...kids.slice(1)], 'stored, not only on screen');
  await p.removeChild('Maia'); await p.message(/Removed Maia/);                                  // remove the child: its entries go too
  for (const again of [false, true]) {
    if (again) await p.reload();                                                                 // reload: still so
    await p.calendarIs(others); assert.deepEqual((await p.stored('user_children')).map((c) => c.name), names.slice(1)); assert.equal((await rows(p)).length, weeks.length * (names.length - 1));
  }
  assert.equal(await p.signedIn(), true); await p.finish();
}
for (const rule of ['new', 'old']) {
  const what = rule === 'new' ? 'both weeks are kept' : 'the second week shows the retry message, nothing else breaks';
  test(`the full journey, one child, ${rule.toUpperCase()} rule: ${what}`, () => journey(rule, [['Maya', '8']]));
  test(`the full journey, two children, ${rule.toUpperCase()} rule: ${what}`, () => journey(rule, [['Maya', '8'], ['Leo', '6']]));
}
