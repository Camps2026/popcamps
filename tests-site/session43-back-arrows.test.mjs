// Session 43 (Dec 29, 2026): the back arrows on the results, the camp page and the provider page lead to the screen before,
// as the phone's Back does (same child, about the same scroll), and are named for it. Opened straight from a link: as before.
// No two arrows go round in a circle (contact page, owner thank-you). In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const ON = { seasons: 'on' };
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, umbrella, program } = CAMP, { orkila, stem } = SAMPLE, J5 = '2027-07-05', J9 = '2027-07-09', AUG2 = '2027-08-02';
const SENDER = { name: 'Dana Director', email: 'dana@arenasports.net' };
// The arrow on show has this name, and a tap on it leads to this address
const leads = async (p, name, address) => { assert.equal(await p.arrowName(), name); await p.arrow(); assert.equal(await p.address(), address, name); };
const near = (a, b, what) => assert.ok(Math.abs(a - b) <= 2, `${what}: ${a} and ${b} px`);
const twoKids = async (p) => { await p.newFamily(); await p.addChild('Leo', '10'); await p.showAllKids(); };
const openFromCalendar = async (p, camp) => { await p.openEntry('Maya', camp, J5); await p.viewCampFromEntry(); await p.sleep(200); };

for (const w of [390, 1280]) {
  t(`at ${w} px: My calendar (All kids), an empty week, the results, the arrow: the same calendar, scrolled where it was; the phone's Back too`, ON, async (p) => {
    await p.resize(w, 844); await twoKids(p);
    await p.findCampInWeek(AUG2); assert.equal(await p.onScreen(), 'results');
    await p.back(); assert.equal(await p.address(), '#calendar'); const y = await p.scrollY(); assert.ok(y > 100, `scrolled (${y} px)`);
    await p.forward(); assert.equal(await p.onScreen(), 'results');
    await leads(p, 'Back to My calendar', '#calendar');
    assert.equal(await p.childShown(), 'All kids'); near(await p.scrollY(), y, 'the same place');
  });
}

t('My calendar, one child (not the first), an empty week: the arrow comes back to that child', ON, async (p) => {
  await p.newFamily(); await p.addChild('Leo', '10');
  await p.openCamp(orkila); await p.tapAddToCalendar(); await p.untilOpen('add camp'); await p.addToCalendar('Leo', J5, J9);
  await p.selectChild('Leo'); await p.findCampInWeek(AUG2);
  await leads(p, 'Back to My calendar', '#calendar'); assert.equal(await p.childShown(), 'Leo');
});

t('My calendar, an empty week, results, a camp: arrow by arrow back to My calendar; the phone\'s Back then goes further back, not round', ON, async (p) => {
  await twoKids(p); await p.findCampInWeek(AUG2); const results = await p.address();
  await p.openResult({ id: (await p.resultIds())[0] });
  await leads(p, 'Back to results', results); await leads(p, 'Back to My calendar', '#calendar');
  await p.back(); assert.notEqual(await p.onScreen(), 'results');
});

t('My calendar, an entry, "View camp page": the arrow goes to My calendar, with no window open; also after a refresh', ON, async (p) => {
  await p.newFamily(); await openFromCalendar(p, steve); assert.equal(await p.campName(), steve.name);
  await leads(p, 'Back to My calendar', '#calendar'); assert.deepEqual(await p.openForms(), []);
  await p.forward(); assert.equal(await p.onScreen(), 'camp'); await p.refresh();
  await leads(p, 'Back to My calendar', '#calendar'); assert.match(await p.pageText('calendar'), /Steve & Kate/);
});

t('My calendar, an entry that is a program: its arrow goes to My calendar, not to a provider page never visited', ON, async (p) => {
  await p.openProgram(umbrella, program); await p.tapAddToCalendar(); await p.signUp(); await p.addChild('Maya', '8'); await p.untilOpen('add camp');
  await p.addToCalendar('Maya', J5, J9); await openFromCalendar(p, program); assert.equal(await p.campName(), program.name);
  await leads(p, 'Back to My calendar', '#calendar');
});

t('Saved camps: a camp, a provider page and its program; every arrow leads back, to Saved camps in the end', ON, async (p) => {
  await p.newFamily(); await p.tapHeart(orkila); await p.message(/Saved/);
  await p.tapHeart(umbrella); await p.message(/Saved/); await p.savedCamps();
  await p.openSavedCard(orkila); await leads(p, 'Back to Saved camps', '#saved'); assert.match(await p.savedListText(), /Orkila/);
  await p.openSavedCard(umbrella); await leads(p, 'Back to Saved camps', '#saved');
  await p.openSavedCard(umbrella); await p.openProgramCard(program); await p.viewAllPrograms();
  await leads(p, `Back to ${program.name}`, `#camp-${program.id}`); await leads(p, `Back to ${umbrella.name}`, `#camp-${umbrella.id}`); await leads(p, 'Back to Saved camps', '#saved');
});

t('home and results: the arrows and their names', ON, async (p) => {
  await p.openHomeCard(); await leads(p, 'Back to home', '');
  await p.showCamps(); const results = await p.address();
  await p.openProviderCard(umbrella); await p.openProgramCard(program);
  await leads(p, `Back to ${umbrella.name}`, `#camp-${umbrella.id}`); await leads(p, 'Back to results', results); await leads(p, 'Back to home', '');
});

t('opened straight from a link: each arrow goes home, and says so', ON, async (p) => {
  for (const hash of ['#search?city=Seattle', `#camp-${steve.id}`, `#camp-${umbrella.id}`, `#camp-${program.id}`]) {
    await p.openAddress(hash); await leads(p, 'Back to home', ''); assert.equal(await p.onScreen(), 'home', hash);
  }
});

t('a contact page opened from a link: its arrow goes to the camp, the camp\'s arrow goes home, not round', { campPatch: { 1: { registration_type: 'Contact Camp' } } }, async (p) => {
  await p.openAddress(`#contact-${orkila.id}`); assert.equal(await p.onScreen(), 'register');
  await p.arrow(); assert.equal(await p.onScreen(), 'camp');
  await leads(p, 'Back to home', ''); assert.equal(await p.onScreen(), 'home');
});

t('camp, change form, thank-you, "Back to camp": the camp\'s arrow goes to the owner page, which has no arrow; never round', ON, async (p) => {
  await p.campOwner.fromCampPage(stem); await p.campOwner.set({ description: 'New words' }); await p.campOwner.sendChange(SENDER);
  assert.equal(await p.arrowName(), `Back to ${stem.name}`); await p.arrow(); assert.equal(await p.campName(), stem.name);
  await leads(p, 'Back to the owner page', '#owners'); assert.equal(await p.onScreen(), 'portal');
  assert.equal(await p.arrowName(), null, 'the owner page, not the thank-you again: no arrow back to the camp');
});

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session43-back-arrows.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser|history\./);
});
