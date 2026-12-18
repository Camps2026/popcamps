// Session 39 (Phase G of the audit, G-1 to G-6): the keyboard starts at a new screen's heading and comes back to the card
// (G-1), windows start inside (G-1), the phone menu keeps Tab (G-2), the tab title follows the screen (G-3), the results
// have a heading (G-4), "Skip to content" (G-5), nothing cut with WCAG text spacing at 320 px (G-6), and "Sign up / Log in"
// whole at 320 px.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE, T } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p, p.a11y); await p.finish(); });
const ON = { seasons: 'on' }, { umbrella } = CAMP, { stem } = SAMPLE, J5 = '2027-07-05', PLAYMAKERS = 1839;
const exactly = (s) => new RegExp('^' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$');

// ---------- G-1: screens ----------
t('G-1 "Browse all" by keyboard: the keyboard is on the results heading, without a ring', ON, async (p, k) => {
  await p.goHome(); await k.focusOn(T('browse-all')); await k.key('Enter');
  await k.untilFocus(/^results-heading Camp results$/); assert.equal(await k.ring(), 'none');
});
t('G-1 a card, then the back arrow: the camp heading, then the same card again, at the same scroll', ON, async (p, k) => {
  await p.showCamps(); await k.focusOn(T('card-name'), 6); const name = await k.focused(); const y = await p.scrollY();
  await k.key('Enter'); await k.untilFocus(/^camp-name /); assert.equal(await k.ring(), 'none');
  await k.focusOn(T('camp-back')); await k.key('Enter'); await k.untilFocus(exactly(name));
  assert.equal(await p.scrollY(), y);
});
t('G-1 a provider card, then the browser Back: that card again (not the home page\'s hidden copy)', ON, async (p, k) => {
  await p.showCamps(); await k.focusOn(`${T('camp-card', umbrella.id)} ${T('card-name')}`); const name = await k.focused();
  await k.key('Enter'); await k.untilFocus(/^umbrella-name /); await p.back(); assert.equal(await k.focused(), name);
});
t('G-1 a provider page: a program, then Back: that program\'s card', ON, async (p, k) => {
  await p.showCamps(); await k.tap(`${T('camp-card', umbrella.id)} ${T('card-name')}`); await k.untilFocus(/^umbrella-name /);
  await k.focusOn(`${T('program', PLAYMAKERS)} ${T('card-name')}`); await k.key('Enter'); await k.untilFocus(/^camp-name /);
  await k.focusOn(T('camp-back')); await k.key('Enter'); await k.untilFocus(/^card-name .*Playmakers/);
});
t('G-1 the phone menu → My calendar by keyboard: the "My calendar" heading', ON, async (p, k) => {
  await p.resize(390, 844); await k.focusOn(T('nav-menu')); await k.key('Enter'); await p.sleep(100);
  await k.key('Tab'); await k.key('Tab'); assert.match(await k.focused(), /My calendar/); await k.key('Enter');
  await k.untilFocus(/^H1 My calendar$/);
});
t('G-1 the footer → Privacy policy: its heading', ON, async (p, k) => {
  await k.tap(T('foot-privacy')); await k.untilFocus(/^H1 Privacy policy$/);
});
t('G-1 nothing changes: opening the page at a camp address leaves the keyboard at the top', ON, async (p, k) => {
  await p.openAddress('#camp-3'); assert.equal(await k.focused(), 'BODY');
});
t('G-1 nothing changes: the summary pill still goes to the city box', ON, async (p, k) => {
  await p.showCamps(); await k.tap(T('search-summary')); assert.match(await k.focused(), /^search-city/);
});

// ---------- G-1: windows ----------
t('G-1 windows without a field to start on start on their title (entry, Edit child, account); Sign up still on its email box', ON, async (p, k) => {
  await p.resize(390, 844); await k.tap(T('nav-account')); await p.sleep(150); assert.match(await k.focused(), /^signup-email/); await k.key('Escape');
  await p.newFamily(stem);
  await p.openEntry('Maya', stem, J5); await k.onSheetHeading(); assert.equal(await k.ring(), 'none');
  await k.key('Tab'); assert.match(await k.focused(), /^popup-close/, 'Tab: the ✕');
  await p.closeEntry(); assert.match(await k.focused(), /^calendar-entry/, 'closed: back on its card, as before');
  await p.go('profile'); await k.tap(T('profile-child-edit')); await k.onSheetHeading('Edit Maya'); await k.key('Escape');
  await k.tap(T('nav-account')); await k.onSheetHeading(); await k.key('Escape');
});
t('G-1 Shift+Tab on a window\'s title stays in the window', ON, async (p, k) => {
  await p.newFamily(stem); await p.openEntry('Maya', stem, J5); await k.onSheetHeading();
  await k.shiftTab(); assert.ok(await k.inSheet(T('entry-popup'))); await p.closeEntry();
});
t('G-1 "View camp page" from a calendar entry: the camp heading (its button is gone)', ON, async (p, k) => {
  await p.newFamily(stem); await p.openEntry('Maya', stem, J5); await p.viewCampFromEntry(); await k.untilFocus(/^camp-name /);
});

// ---------- G-2 ----------
t('G-2 the phone menu: Tab and Shift+Tab stay on the menu and its button; Escape still closes it', ON, async (p, k) => {
  await p.resize(390, 844); await k.focusOn(T('nav-menu')); await k.key('Enter'); await p.sleep(100);
  const seen = []; for (let i = 0; i < 7; i++) { await k.key('Tab'); seen.push(await k.focused()); }
  assert.deepEqual(seen.map((s) => s.replace(/^nav-/, '').split(' ')[0]), ['search', 'calendar', 'profile', 'portal', 'menu', 'search', 'calendar']);
  assert.ok(await p.menuOpen());
  await k.focusOn(T('nav-menu')); await k.shiftTab(); assert.match(await k.focused(), /For camp owners/);
  await k.key('Escape'); assert.ok(!(await p.menuOpen()));
});

// ---------- G-3 ----------
t('G-3 the tab title follows the screen; home keeps its title; never a child\'s name', ON, async (p, k) => {
  await p.goHome(); assert.equal(await k.title(), 'PopCamps | Washington Summer Camp Directory');
  await p.showCamps(); assert.equal(await k.title(), 'Camp results · PopCamps');
  await k.tap(`${T('camp-card', 3)} ${T('card-name')}`); await k.untilTitle('Camp Sealth · PopCamps');
  for (const [h, want] of [['#privacy', 'Privacy policy'], ['#terms', 'Terms and conditions'], ['#owners', 'For camp owners'], ['#owners-add', 'Add my camp'], ['#owners-change', 'Change my camp’s info'], ['#admin-login', 'Camp owner login'], ['#camp-999999', 'Camp not listed']]) {
    await k.setAddress(h); await k.untilTitle(want + ' · PopCamps');
  }
  await p.newFamily(stem); assert.equal(await k.title(), 'My calendar · PopCamps');
  await p.openSaved(); assert.equal(await k.title(), 'Saved camps · PopCamps');
  await p.go('profile'); assert.equal(await k.title(), 'My family · PopCamps');
});

// ---------- G-4 ----------
t('G-4 the results have one heading, "Camp results", hidden from sight', ON, async (p, k) => {
  await p.showCamps(); assert.deepEqual(await k.shownHeadings(T('page-search')), [['Camp results', 1]]);
});

// ---------- G-5 ----------
t('G-5 the first Tab shows "Skip to content"; Enter goes to the screen\'s heading; the next Tab goes on from there', ON, async (p, k) => {
  await p.showCamps(); await k.fromTop();
  assert.ok((await k.box(T('skip-link'))).bottom < 0, 'above the screen until the keyboard reaches it');
  await k.key('Tab'); assert.match(await k.focused(), /^skip-link Skip to content/);
  const b = await k.box(T('skip-link')); assert.equal(b.top, 8); assert.ok(b.height >= 44);
  await k.key('Enter'); assert.equal(await k.focused(), 'results-heading Camp results');
  await k.key('Tab'); assert.match(await k.focused(), /^results-back/);
});

// ---------- G-6 ----------
t('G-6 WCAG text spacing at 320 px: the results summary and the calendar entry\'s dates are whole', ON, async (p, k) => {
  await p.resize(320, 640); await k.textSpacing(); await p.showCamps();
  assert.deepEqual(await k.summaryCut(), []);
  await p.newFamily(stem); await p.openEntry('Maya', stem, J5);
  assert.deepEqual(await k.dateFieldsCut(), []); await p.closeEntry();
});
t('G-6 without extra spacing: one line at 390; whole on two lines at 320 (was "Any a…"), the age not split; date fields 50 px', ON, async (p, k) => {
  await p.resize(390, 844); await p.showCamps(); assert.equal((await k.box(T('search-summary'))).height, 52);
  await p.resize(320, 640); await p.sleep(80); assert.deepEqual(await k.summaryCut(), []);
  assert.equal(await k.summaryTop(), 'All of Washington · Any\u00a0age');
  await p.goHome(); assert.deepEqual(await k.dateFieldHeights(), [50, 50]);
});

// ---------- the top bar at 320 px ----------
t('Top bar: "Sign up / Log in" whole from 320 px with the site\'s font; tighter below 360 px only, a little more below 330 px (39a); nothing wider than the screen', ON, async (p, k) => {
  for (const w of [320, 321, 325, 329, 330, 359, 360, 390]) {
    await p.resize(w, 700); await p.sleep(80); const b = await k.topBar();
    assert.equal(b.cut, false, `${w}`); assert.equal(b.sideways, false, `${w}`);
    assert.deepEqual([b.pad, b.bar], w < 330 ? ['8px', '12px'] : w < 360 ? ['10px', '12px'] : ['15px', '20px'], `${w}`);
  }
});
