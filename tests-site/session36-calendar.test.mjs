// Session 36 (Phase C of the audit, C4–C12): the calendar says when a camp changed (C4), asks before unsaved changes are
// lost (C5), writes a complete calendar file (C6), keeps an entry's length when it moves (C7), says "Jul 5" for one day (C8),
// can't be cancelled while saving (C9), starts "Find camps" clean (C10), says "reload" when something is gone (C11) and keeps
// the keyboard's place (C12). Plus "Removed · Undo", and "You've been logged out" after a log-out in another tab.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, arena } = CAMP, { stem } = SAMPLE, J5 = '2027-07-05', J9 = '2027-07-09', ON = { seasons: 'on' };
const RELOAD = 'That wasn’t saved: something changed since this page was loaded. Please reload the page.';

// ---- C4: camp 36 runs Mon–Fri weeks Jun 21 – Jul 23 and Aug 2–6 (none Jul 26–30); camp 20 is not running in 2027 ----
t('C4: dates the camp no longer has: a line on the card and a note in its window', ON, async (p) => {
  await p.newFamily(stem); assert.deepEqual(await p.entryChanged(), [], 'on a session: nothing');
  assert.equal(await p.editDates('Maya', stem, J5, '2027-07-26', '2027-07-30'), 'Dates updated');
  assert.deepEqual(await p.entryChanged(), ['Not on the camp’s 2027 dates']);
  await p.openEntry('Maya', stem, '2027-07-26');
  assert.equal(await p.popupChanged(), 'Not on the camp’s 2027 dates: the camp’s 2027 sessions don’t include Jul 26–30. Check the camp’s website, or change the dates.');
  await p.closeEntry();
});
for (const [what, a, b] of [['part of a session', '2027-07-06', '2027-07-08'], ['two sessions in a row (the weekend between is fine)', '2027-07-12', '2027-07-23']]) {
  t(`C4: ${what}: not flagged`, ON, async (p) => {
    await p.newFamily(stem); assert.equal(await p.editDates('Maya', stem, J5, a, b), 'Dates updated'); assert.deepEqual(await p.entryChanged(), []);
  });
}
t('C4: a week running into the gap is flagged', ON, async (p) => {
  await p.newFamily(stem); assert.equal(await p.editDates('Maya', stem, J5, '2027-07-19', '2027-07-30'), 'Dates updated');
  assert.deepEqual(await p.entryChanged(), ['Not on the camp’s 2027 dates', 'Not on the camp’s 2027 dates'], 'its card in each of its two weeks');
});
t('C4: a camp not running in 2027', ON, async (p) => {
  await p.newFamily(SAMPLE.notRunning); assert.deepEqual(await p.entryChanged(), ['Not running in 2027']);
  await p.openEntry('Maya', SAMPLE.notRunning, J5);
  assert.equal(await p.popupChanged(), 'Not running in 2027: PopCamps lists this camp as not running in 2027. Check the camp’s website.'); await p.closeEntry();
});
t('C4: a camp without 2027 dates is never flagged', {}, async (p) => {
  await p.newFamily(); assert.equal(await p.editDates('Maya', steve, J5, '2027-08-23', '2027-08-27'), 'Dates updated'); assert.deepEqual(await p.entryChanged(), []);
});

// ---- C5 ----
for (const how of ['✕', 'Escape', 'a tap outside', 'Back']) {
  t(`C5: closing with ${how} after typing a note asks first; "Keep editing" keeps the text, "Discard changes" closes and stores nothing`, {}, async (p) => {
    await p.newFamily(); await p.openEntry('Maya', steve, J5); await p.typeNote('Pack lunch');
    const close = { '✕': () => p.tapClose(), Escape: () => p.escape(), 'a tap outside': () => p.tapOutside(), Back: () => p.phoneBack() }[how];
    await close(); assert.equal(await p.discardAsked(), true); assert.equal(await p.entryOpen(), true);
    await p.keepEditing(); assert.equal(await p.discardAsked(), false); assert.deepEqual(await p.noteField(), { text: 'Pack lunch', canSave: true });
    await close(); assert.equal(await p.discardAsked(), true); await p.discard();
    assert.equal((await p.stored('user_schedules'))[0].notes ?? null, null); await p.calendarIs({ Maya: [`${steve.name} ${J5}|${J9}`] });
  });
}
t('C5: changed dates or "Registered" also ask; with nothing changed, no question', {}, async (p) => {
  await p.newFamily();
  await p.openEntry('Maya', steve, J5); await p.tapClose(); assert.equal(await p.discardAsked(), false); assert.equal(await p.entryOpen(), false);
  await p.openEntry('Maya', steve, J5); await p.setStart('2027-07-12'); await p.tapClose(); assert.equal(await p.discardAsked(), true); await p.discard();
  await p.openEntry('Maya', steve, J5); await p.typeNote('x'); await p.typeNote(''); await p.tapClose(); assert.equal(await p.discardAsked(), false, 'typed and taken back: nothing changed');
});
t('C5: "View camp page" with an unsaved note asks first; Discard then opens the camp page', {}, async (p) => {
  await p.newFamily(); await p.openEntry('Maya', steve, J5); await p.typeNote('Pack lunch'); await p.viewCampFromEntry();
  assert.equal(await p.discardAsked(), true); await p.discard(); assert.equal(await p.campName(), steve.name);
});
t('C5: Save never asks', {}, async (p) => {
  await p.newFamily(); assert.equal(await p.saveNote('Maya', steve, J5, 'Pack lunch'), 'Note saved'); assert.equal(await p.discardAsked(), false);
});

// ---- C6 ----
t('C6: the calendar file has an ID, a time stamp, marked commas and semicolons, folded lines, the city and the website', {}, async (p) => {
  await p.newFamily(); assert.equal(await p.saveNote('Maya', steve, J5, 'a, b; c\\d ' + 'long '.repeat(30)), 'Note saved');
  await p.openEntry('Maya', steve, J5); const f = await p.calendarFile(); await p.closeEntry();
  const lines = f.split('\r\n'), un = f.replace(/\r\n /g, '');
  assert.match(un, /\r\nUID:popcamps-[\w-]+@popcamps\.one\r\n/); assert.match(un, /\r\nDTSTAMP:\d{8}T\d{6}Z\r\n/);
  assert.match(un, /\r\nDTSTART;VALUE=DATE:20270705\r\nDTEND;VALUE=DATE:20270710\r\n/);
  assert.match(un, /\r\nDESCRIPTION:Added via PopCamps\\na\\, b\\; c\\\\d long /); assert.match(un, /\r\nLOCATION:Seattle\\, WA\r\n/); assert.match(un, /\r\nURL:https:\/\//);
  assert.ok(lines.every((l) => new TextEncoder().encode(l).length <= 75), 'no line longer than 75 bytes'); assert.ok(lines.some((l) => l.startsWith(' ')), 'the long note is folded');
});

// ---- C7, C8 ----
t('C7: moving the start keeps the length (Jul 12–16 to Jul 19 gives Jul 19–23)', {}, async (p) => {
  await p.newFamily(); assert.equal(await p.editDates('Maya', steve, J5, '2027-07-12', '2027-07-16'), 'Dates updated');
  await p.openEntry('Maya', steve, '2027-07-12'); await p.setStart('2027-07-19'); assert.equal(await p.endShown(), '2027-07-23'); await p.closeEntry();
});
t('C8: a one-day entry reads "Jul 5"', {}, async (p) => {
  await p.newFamily(); assert.equal(await p.editDates('Maya', steve, J5, J5, J5), 'Dates updated');
  assert.match((await p.entryCards()).join(' '), /Jul 5(?!–)/); assert.doesNotMatch((await p.entryCards()).join(' '), /Jul 5–5/);
});

// ---- C9 ----
t('C9: while a camp is being saved, Cancel and ✕ can\'t be pressed; afterwards it is added', { latency: 600 }, async (p) => {
  await p.newFamily(); await p.openCamp(arena); await p.tapAddToCalendar(); await p.untilOpen('add camp');
  assert.equal(await p.chooseDates('Maya', '2027-07-12', '2027-07-16'), true);
  assert.deepEqual(await p.answerAndLook(), { cancel: false, close: false });
  await p.message(/^Added to Maya's calendar$/); assert.equal((await p.stored('user_schedules')).length, 2);
});

// ---- C10 ----
t('C10: "Find camps" in an open week clears the other filters (Music no longer on)', {}, async (p) => {
  await p.newFamily(); await p.showCamps(); await p.tapTypeFilter('Music'); assert.deepEqual(await p.pressedTypes(), ['Music']);
  await p.readCalendar('Maya'); const dates = await p.findCampInFirstOpenWeek(); assert.equal(dates.length, 2);
  assert.deepEqual(await p.pressedTypes(), []); assert.ok((await p.resultCount()) > 0);
});

// ---- C11 ----
t('C11: adding for a child removed on another device says to reload (not "check your connection")', {}, async (p) => {
  await p.newFamily(); await p.removeChildElsewhere('Maya'); await p.openCamp(arena);
  assert.equal(await p.addToCalendar('Maya', '2027-07-12', '2027-07-16'), RELOAD);
});

// ---- C12 ----
t('C12: after Save the keyboard is back on the same card, also when it moved to another week', {}, async (p) => {
  await p.newFamily(); assert.equal(await p.saveNote('Maya', steve, J5, 'hat', { stay: true }), 'Note saved'); assert.equal(await p.focused(), 'calendar-entry');
  assert.equal(await p.editDates('Maya', steve, J5, '2027-08-02', '2027-08-06'), 'Dates updated'); assert.equal(await p.focused(), 'calendar-entry');
});

// ---- Removed · Undo ----
t('Undo: "Removed · Undo"; the keyboard is on Undo; Undo puts the entry back with its note and "Registered"', {}, async (p) => {
  await p.newFamily(); await p.saveNote('Maya', steve, J5, 'Pack lunch'); await p.markRegistered('Maya', steve, J5);
  assert.equal(await p.removeEntry('Maya', steve, J5), 'Removed · Undo'); assert.equal(await p.focused(), 'toast-undo'); assert.deepEqual(await p.stored('user_schedules'), []);
  assert.equal(await p.undo(), 'Back on Maya’s calendar'); assert.equal(await p.focused(), 'calendar-entry');
  const rows = await p.stored('user_schedules'); assert.equal(rows.length, 1); assert.equal(rows[0].notes, 'Pack lunch'); assert.equal(rows[0].registered, true); assert.equal(rows[0].custom_dates, `${J5}|${J9}`);
  await p.reload(); await p.calendarIs({ Maya: [`${steve.name} ${J5}|${J9} registered "Pack lunch"`] });
});
t('Undo: when putting it back fails, the honest message, and Undo can be tried again', {}, async (p) => {
  await p.newFamily(); assert.equal(await p.removeEntry('Maya', steve, J5), 'Removed · Undo');
  await p.cfg({ fail: { 'user_schedules.insert': 1 } }); assert.equal(await p.undo(), "That wasn't saved. Please check your connection and try again.");
  await p.calendarIs({ Maya: [] }); assert.deepEqual(await p.stored('user_schedules'), []);
});
t('Undo: the message goes after 8 seconds, and the keyboard goes to the calendar', {}, async (p) => {
  await p.newFamily(); assert.equal(await p.removeEntry('Maya', steve, J5), 'Removed · Undo'); await p.sleep(8300);
  assert.equal(await p.focused(), 'calendar-find');
});

// ---- The message stands out (P, Dec 16): the edge of the outlined buttons ----
t('the bottom message has the light edge of the site\'s outlined buttons', {}, async (p) => {
  const l = await p.toastLook(); // 1.5px draws as 1px on this test screen, 1.5px on a phone
  assert.match(l.border, /^1(\.5)?px solid rgb\(225, 230, 227\)$/); assert.equal(l.bg, 'rgb(20, 52, 48)');
});

// ---- Signed-out view (P, Dec 16) ----
t('logged out in another tab: My calendar, Saved camps and My family say so, with Log in; no "+ Add child"', {}, async (p) => {
  await p.newFamily(); await p.otherTab.logsOut({ told: true }); await p.message(/^You’ve been logged out\.$/);
  const box = (what) => [`You’ve been logged outLog in to see your ${what}.Log in`]; // heading, line, button
  await p.go('calendar'); assert.deepEqual(await p.loggedOutTexts(), box('calendar')); assert.equal(await p.childTabsText(), '');
  await p.openSaved(); assert.deepEqual(await p.loggedOutTexts(), box('saved camps'));
  await p.go('profile'); assert.deepEqual(await p.loggedOutTexts(), box('family')); assert.equal(await p.profileAddShown(), false);
  await p.loggedOutLogIn();
});
t('logged out in another tab, then logged in again here: the calendar is back', {}, async (p) => {
  await p.newFamily(); await p.otherTab.logsOut({ told: true }); await p.message(/You’ve been logged out/);
  await p.logIn(); await p.calendarIs({ Maya: [`${steve.name} ${J5}|${J9}`] }); assert.deepEqual(await p.loggedOutTexts(), []);
});
t('"Log out" on this tab: as before (no "You’ve been logged out" box)', {}, async (p) => {
  await p.newFamily(); await p.logOut(); await p.go('calendar'); assert.deepEqual(await p.loggedOutTexts(), []);
});
