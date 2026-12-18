// Session 18 (Dec 9, 2026): a child's age is required, because the age is what makes the camp search useful.
// The "Add a child" form (after sign-up, My family, the calendar, "Add to my calendar") and the edit form save a child only
// with a first name and an age: what is missing gets the red outline, the focus (the name first) and one short message just
// above the button, like the sign-in sheets. Age "?" is never saved again; a child saved earlier with "?" is asked for an age
// when edited. Every saved child has one of the animals (one free animal is already picked when the form opens).
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const RED = /^solid 2px rgb\(/;
const ONLY_AGE = { open: true, marked: ['child-age'], focus: 'child-age', message: 'Please choose an age.' };
const pick = (r, keys) => Object.fromEntries(keys.map((k) => [k, r[k]]));
const kids = async (p) => (await p.stored('user_children')).map((c) => `${c.name} ${c.age}`);

t('after sign-up and from "Add to my calendar": no age → nothing saved; the age box red and focused, "Please choose an age."; with an age the child is saved with it', {}, async (p) => {
  await p.signUp();                                                    // the first-child form opens by itself
  let r = await p.tryChild({ name: 'Maya' });
  assert.deepEqual(pick(r, Object.keys(ONLY_AGE)), ONLY_AGE); assert.match(r.outline[0], RED);
  assert.deepEqual(await kids(p), []);
  await p.chooseAge('8'); assert.deepEqual((await p.childFormNow()).marked, [], 'the outline goes once an age is chosen');
  r = await p.tryChild(); assert.equal(r.open, false); assert.deepEqual(await kids(p), ['Maya 8']);
  // a second account with no child yet, from a camp's "Add to my calendar"
  await p.logOut(); await p.openCamp(CAMP.steve); await p.tapAddToCalendar(); await p.signUp('sam@example.test');
  r = await p.tryChild({ name: 'Leo' }); assert.deepEqual(pick(r, Object.keys(ONLY_AGE)), ONLY_AGE);
  r = await p.tryChild({ age: '6' }); assert.equal(r.open, false); await p.untilOpen('add camp');
  assert.deepEqual((await kids(p)).sort(), ['Leo 6', 'Maya 8']);
});

for (const from of ['profile', 'calendar']) {
  t(`from ${from === 'profile' ? 'My family' : 'the calendar'}: no name and no age → both red, the name focused, one message; each outline goes when its field changes; "?" is never saved`, {}, async (p) => {
    await p.signUp(); await p.cancelChild(); await p.startAddChild(from); await p.untilOpen('add child');
    let r = await p.tryChild();
    assert.deepEqual(pick(r, ['open', 'marked', 'focus', 'message']), { open: true, marked: ['child-name', 'child-age'], focus: 'child-name', message: 'Please enter a first name and choose an age.' });
    await p.typeChildName('Ava'); assert.deepEqual((await p.childFormNow()).marked, ['child-age']);
    r = await p.tryChild({ age: '' }); assert.deepEqual(pick(r, Object.keys(ONLY_AGE)), ONLY_AGE);
    r = await p.tryChild({ name: '', age: '10' }); assert.deepEqual(pick(r, ['open', 'marked', 'focus', 'message']), { open: true, marked: ['child-name'], focus: 'child-name', message: 'Please enter a first name.' });
    r = await p.tryChild({ name: 'Ava' }); assert.equal(r.open, false);
    assert.deepEqual(await kids(p), ['Ava 10']); assert.deepEqual(await p.readChildren(), ['Ava, 10']);
  });
}

t('edit: a child saved earlier with age "?" is asked for an age; nothing changes until one is chosen; the age can\'t be emptied again', {}, async (p) => {
  await p.signUp(); await p.addChild('Maya', '8');
  await p.changeStored('user_children', { age: '?' }); await p.reload(); await p.familyLoaded();          // as saved before Session 18
  assert.deepEqual(await p.readChildren(), ['Maya, ?']);
  await p.openEditChild('Maya'); assert.equal(await p.ageShown(true), '');
  let r = await p.tryChild({ edit: true });
  assert.deepEqual(pick(r, ['open', 'marked', 'focus', 'message']), { open: true, marked: ['edit-child-age'], focus: 'edit-child-age', message: 'Please choose an age.' }); assert.match(r.outline[0], RED);
  assert.deepEqual(await kids(p), ['Maya ?']);
  r = await p.tryChild({ edit: true, age: '9' }); assert.equal(r.open, false);
  assert.deepEqual(await kids(p), ['Maya 9']); assert.deepEqual(await p.readChildren(), ['Maya, 9']);
  await p.openEditChild('Maya'); r = await p.tryChild({ edit: true, age: '' });
  assert.deepEqual(pick(r, ['open', 'marked', 'message']), { open: true, marked: ['edit-child-age'], message: 'Please choose an age.' });
  assert.deepEqual(await kids(p), ['Maya 9']);
});

t('the animal: one free animal is already picked when the form opens; every saved child has one of the animals, never none', {}, async (p) => {
  await p.signUp(); const all = await p.buddyChoices();
  await p.addChild('Maya', '8'); await p.addChild('Leo', '6'); await p.addChild('Ava', '10', { buddy: all[5] });
  await p.editChild('Leo', { age: '7' });
  const stored = await p.stored('user_children'); const animals = stored.map((c) => c.emoji);
  assert.ok(animals.every((a) => all.includes(a)), JSON.stringify(animals));
  assert.equal(new Set(animals.slice(0, 2)).size, 2, 'the first two got different free animals'); assert.equal(animals[2], all[5]);
});

for (const w of [390, 1280]) {
  t(`at ${w} px: the message sits in the form just above the button, as wide as it, in red, read out; nothing overlaps`, {}, async (p) => {
    await p.resize(w, 844); await p.signUp(); await p.cancelChild(); await p.startAddChild('calendar'); await p.untilOpen('add child');
    const r = await p.tryChild({ name: 'Maya' });
    assert.equal(r.message, 'Please choose an age.'); assert.equal(r.saveText, 'Add Maya');
    assert.ok(r.look.gapToButton >= 8 && r.look.gapToButton <= 24, JSON.stringify(r.look));
    assert.deepEqual(pick(r.look, ['sameWidthAsButton', 'insideSheet', 'alert', 'red']), { sameWidthAsButton: true, insideSheet: true, alert: true, red: true });
    await p.addChild('Maya', '8'); assert.deepEqual(await kids(p), ['Maya 8']);
  });
}

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session18-child-age.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
