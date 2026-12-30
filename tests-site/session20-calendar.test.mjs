// Session 20 (Dec 9, 2026): calendar and "add a camp" clean-up.
// - Add-camp sheet: "Have you already registered on the camp's website?" reads like a heading (17 px, bold, dark ink) and
//   still labels its two buttons; "Not yet, I'll register later" (was "… I'll update it later") and "Yes, I'm registered".
// - Calendar entry sheet: Save first (the one filled button); under it "View camp page" and "Remove from calendar" as white
//   outlined buttons (Remove in red), then a small quiet "Add to Google / Apple Calendar" button. No underlined links.
// - Calendar: the summer is the 13 weeks from Jun 7 to Aug 30 – Sep 3, 2027, everywhere (week rows, summary count and bar,
//   camp-card bars). Every summer week is its own row; an empty week is its own dotted box with "Find camps" for that week
//   ("Open for everyone" in All kids); other weeks show only when a camp runs then. Nothing collapses any more.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve } = CAMP, { stem, orkila, sealth } = SAMPLE;
const ON = { seasons: 'on' }, J5 = '2027-07-05', J9 = '2027-07-09';
const INK = 'rgb(29, 36, 34)', DEEP = 'rgb(20, 52, 48)', WHITE = 'rgb(255, 255, 255)', DANGER = 'rgb(154, 45, 32)';
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const mondays = (from, to) => { const out = []; for (let d = new Date(from + 'T12:00:00Z'); d <= new Date(to + 'T12:00:00Z'); d = new Date(+d + 7 * 864e5)) out.push(d.toISOString().slice(0, 10)); return out; };
const label = (iso) => `${M[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8))}`;
const SUMMER = mondays('2027-06-07', '2027-08-30');

test('the summer is 13 weeks: Jun 7 to Aug 30', () => { assert.equal(SUMMER.length, 13); assert.equal(SUMMER[12], '2027-08-30'); });

t('add sheet: the "registered?" question reads like a heading and labels its buttons; "Not yet, I\'ll register later" and "Yes, I\'m registered" both save', {}, async (p) => {
  await p.openCamp(steve); await p.tapAddToCalendar(); await p.signUp(); await p.addChild('Maya', '8'); await p.untilOpen('add camp');
  assert.equal(await p.chooseDates('Maya', J5, J9), true);
  const { line, looks, ...question } = await p.registeredQuestion();
  assert.deepEqual(question, { text: 'Have you already registered on the camp’s website?', size: 17, weight: 700, color: INK, labelsButtons: true,
    buttons: ['Not yet, I’ll register later', 'Yes, I’m registered'] });
  // Session 44: no button may look already chosen
  assert.equal(line, 'Tap one to finish adding it to your calendar.');
  assert.deepEqual(looks[0], looks[1], 'both buttons look the same'); assert.equal(looks[0].bg, WHITE, 'neither is filled'); assert.equal(looks[0].color, INK); assert.ok(parseFloat(looks[0].border) > 0, 'both are outlined');
  await p.answerRegistered(false);
  await p.openCamp(orkila); await p.tapAddToCalendar(); await p.untilOpen('add camp'); await p.addToCalendar('Maya', '2027-07-12', '2027-07-16', true);
  assert.deepEqual((await p.stored('user_schedules')).map((r) => r.registered).sort(), [false, true]);
});

for (const w of [390, 1280]) {
  t(`at ${w} px: the entry sheet has Save first, then "View camp page" and "Remove from calendar" as outlined buttons, then a small quiet calendar button`, {}, async (p) => {
    await p.resize(w, 844); await p.newFamily(); await p.openEntry('Maya', steve, J5);
    const list = await p.entryButtons(), b = Object.fromEntries(list.map((x) => [x.name, x]));
    assert.deepEqual(list.map((x) => x.name), ['save', 'view', 'remove', 'ics']);
    assert.ok(list.every((x, i) => i === 0 || x.top > list[i - 1].top), `top to bottom: ${list.map((x) => x.top)}`);
    assert.deepEqual(list.map((x) => x.text), ['Save', 'View camp page', 'Remove from calendar', 'Add to Google / Apple Calendar']);
    for (const x of list) {
      assert.equal(x.tag, 'BUTTON', x.name); assert.equal(x.underline, false, `${x.name} is not an underlined link`);
      assert.ok(x.height >= 44, `${x.name} ${x.height} px tall`); assert.ok(x.inside, `${x.name} inside the sheet`);
    }
    assert.equal(b.save.bg, DEEP, 'Save is the main action'); assert.ok(list.slice(1).every((x) => x.bg !== DEEP), 'the only filled one');
    assert.deepEqual([b.view.bg, b.view.color, b.view.border > 0], [WHITE, INK, true]);
    assert.deepEqual([b.remove.bg, b.remove.color, b.remove.border > 0], [WHITE, DANGER, true], 'Remove looks careful, not like the main action');
    assert.ok(b.ics.size < b.view.size && b.ics.size < b.remove.size, 'the calendar button is smaller'); assert.equal(b.ics.border, 0); assert.notEqual(b.ics.color, INK);
    await p.viewCamp(); await p.untilPage('camp');
  });
}

t('one child: all 13 summer weeks are rows; the week with a camp shows it, each empty week has its own "Find camps" for that week', {}, async (p) => {
  await p.newFamily(); await p.go('calendar');
  assert.deepEqual(await p.weeks(), SUMMER.map(label));
  assert.equal(await p.weekOf(steve), 'Jul 5');
  const open = await p.openWeeks();
  assert.deepEqual(Object.keys(open).sort(), SUMMER.filter((m) => m !== J5));
  assert.ok(Object.values(open).every((x) => x === 'Open week | Find camps'), JSON.stringify(open));
  assert.deepEqual(await p.findCampInWeek('2027-08-09'), ['2027-08-09', '2027-08-13']);
});

t('a camp after the summer adds its week as a row (Sep 6); the summary counts the same weeks', ON, async (p) => {
  await p.newFamily(); await p.openCamp(sealth); await p.tapAddToCalendar(); await p.untilOpen('add camp'); await p.addToCalendar('Maya', '2027-09-06', '2027-09-10');
  await p.go('calendar');
  assert.deepEqual(await p.weeks(), [...SUMMER, '2027-09-06'].map(label));
  assert.equal(await p.weekOf(sealth), 'Sep 6'); assert.equal(Object.keys(await p.openWeeks()).length, 12);
  assert.deepEqual(await p.summary(), { line: '2 of 14 weeks planned · 0 of 2 camps registered', on: [J5, '2027-09-06'] });
});

t('All kids: an empty week is "Open for everyone"; a week where only Maya has a camp says "Nothing yet for" Leo', {}, async (p) => {
  await p.newFamily(); await p.addChild('Leo', '5'); await p.showAllKids();
  const open = await p.openWeeks();
  assert.equal(Object.keys(open).length, 12); assert.ok(Object.values(open).every((x) => x === 'Open for everyone | Find camps'), JSON.stringify(open));
  assert.deepEqual(await p.kidGaps(), [['Leo']]);
  assert.equal((await p.weeks()).length, 13);
});

t('the same 13 weeks everywhere: summary count and bar, a camp card\'s bar, the calendar rows', ON, async (p) => {
  const c = await p.card(stem); assert.deepEqual(c.weeks, SUMMER);
  await p.newFamily(); await p.go('calendar');
  assert.deepEqual(await p.summary(), { line: '1 of 13 weeks planned · 0 of 1 camp registered', on: [J5] });
  assert.equal((await p.weeks()).length, 13);
});

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session20-calendar.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
