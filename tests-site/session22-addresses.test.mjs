// Session 22 (Dec 10, 2026): every screen has its own address, so refresh, Back / Forward and shared links work.
// - Addresses: home = no "#"; #search?… (the search and its filters); #camp-<database id> (camp, provider page, program);
//   #calendar, #saved, #family; #owners …; #privacy, #terms, #admin-login unchanged. Never a name or an email.
// - Refresh stays on the same screen (same camp, same results); a pasted link opens it.
// - Back / Forward step through the screens visited, in order; back on the results they are the same cards, scrolled
//   near where they were. The arrows on the page agree with Back.
// - A camp that is no longer listed: "This camp isn't listed anymore" and a way to search.
// - #calendar, #saved, #family opened signed out (link, refresh, Back): the log-in window, then that screen. A menu tap: no window.
// - Back closes the top open window first (sheet, date sheet, the phone's Filters and menu); closed with its ✕, no extra step.
// - Analytics: no "search" event and no page view from Back, Forward, refresh or a link.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE, EMAIL } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, umbrella, program } = CAMP, { orkila } = SAMPLE;
const J5 = '2027-07-05', J9 = '2027-07-09';
const params = (a) => Object.fromEntries([...new URLSearchParams(a.split('?')[1] || '')].reduce((m, [k, v]) => { (m.get(k) || m.set(k, []).get(k)).push(v); return m; }, new Map()));

// A search with a city, an age, dates, a type, a name and the "2027 dates posted" switch, and what it shows (with the
// sample's 2027 rows: Steve & Kate's)
const ON = { seasons: 'on' };
async function bigSearch(p) {
  await p.search({ city: 'Seattle', age: '8', start: J5, end: J9 });
  await p.filters({ type: 'Variety', name: 'Steve' });
  await p.datesPosted(true);
  return { address: await p.address(), ids: await p.resultIds(), tags: await p.filterTags(), count: await p.countLine() };
}
const sameResults = async (p, was, what) => {
  assert.equal(await p.onScreen(), 'results', what);
  assert.deepEqual({ ids: await p.resultIds(), tags: await p.filterTags(), count: await p.countLine() }, { ids: was.ids, tags: was.tags, count: was.count }, what);
};

t('the results address carries the search and every filter in use, and nothing else', ON, async (p) => {
  const s = await bigSearch(p);
  assert.match(s.address, /^#search\?/); assert.deepEqual(s.ids, [String(steve.id)]);
  assert.deepEqual(params(s.address), { city: ['Seattle'], age: ['8'], from: [J5], to: [J9], type: ['Variety'], name: ['Steve'], posted: ['1'] });
  assert.ok(s.tags.length >= 5, s.tags.join(', '));
  await p.datesPosted(false); assert.equal(params(await p.address()).posted, undefined, 'the switch off leaves the address');
  await p.filters({ type: 'Variety', meals: true, overnight: true });
  const now = params(await p.address());
  assert.deepEqual([now.type, now.meals, now.overnight], [undefined, ['1'], ['1']], 'a type tapped off leaves; options in');
});

t('each screen has its own address; a whole journey (sign up, a child, a camp, saved, family) never puts a name or an email in one', {}, async (p) => {
  await p.goHome(); assert.equal(await p.address(), '');
  await p.openCamp(steve); assert.equal(await p.address(), `#camp-${steve.id}`);
  await p.newFamily(); assert.equal(await p.address(), '#calendar');
  await p.tapHeart(orkila); await p.message(/Saved/); await p.savedCamps(); assert.equal(await p.address(), '#saved');
  await p.go('profile'); assert.equal(await p.address(), '#family');
  await p.go('portal'); assert.equal(await p.address(), '#owners');
  await p.openPrivacy(); assert.equal(await p.address(), '#privacy');
  await p.openProgram(umbrella, program); assert.equal(await p.address(), `#camp-${program.id}`);
  const seen = await p.addressesSeen();
  for (const a of seen) assert.doesNotMatch(decodeURIComponent(a), /maya|maria|example|@/i, a);
  assert.ok(!seen.some((a) => a.includes(EMAIL)));
});

for (const w of [390, 1280]) {
  t(`at ${w} px, a refresh stays on the same screen: results (same cards, filters, count), a camp, a provider page, a program, the owner page, privacy`, ON, async (p) => {
    const s = await bigSearch(p); assert.ok(s.ids.length > 0, 'the search finds camps');
    await p.resize(w, 844);
    await p.refresh(); await sameResults(p, s, 'results after a refresh'); assert.equal(await p.address(), s.address);
    await p.resize(390, 844); await p.clearFilters(); await p.search({}); await p.resize(w, 844);
    await p.openCamp(steve); await p.refresh(); assert.equal(await p.onScreen(), 'camp'); assert.equal(await p.campName(), steve.name);
    await p.openProgram(umbrella, program); await p.refresh(); assert.equal(await p.campName(), program.name);
    await p.back(); assert.equal(await p.onScreen(), 'umbrella', 'Back after the refresh: the provider page'); assert.equal(await p.umbrellaName(), umbrella.name);
    await p.refresh(); assert.equal(await p.onScreen(), 'umbrella'); assert.equal(await p.umbrellaName(), umbrella.name);
    await p.go('portal'); await p.refresh(); assert.equal(await p.onScreen(), 'portal');
    await p.openPrivacy(); await p.refresh(); assert.equal(await p.onScreen(), 'privacy');
  });

  t(`at ${w} px, signed in, a refresh keeps My calendar, Saved camps and My family, with their data`, {}, async (p) => {
    await p.resize(w, 844); await p.newFamily(); await p.tapHeart(orkila); await p.message(/Saved/);
    await p.go('calendar'); await p.refresh(); assert.equal(await p.onScreen(), 'calendar'); assert.match(await p.pageText('calendar'), /Steve & Kate/);
    await p.savedCamps(); await p.refresh(); assert.equal(await p.address(), '#saved'); assert.match(await p.savedListText(), /Orkila/);
    await p.go('profile'); await p.refresh(); assert.equal(await p.onScreen(), 'profile'); assert.match(await p.pageText('profile'), /Maya/);
  });
}

t('Back from a camp opened deep in the results: the same results, the same cards loaded, scrolled near where they were; Forward goes again', { copies: 3 }, async (p) => {
  await p.search({}); await p.showMore(); const ids = await p.resultIds(); assert.ok(ids.length > 30, 'a second page of results is loaded');
  const deep = ids[40]; await p.openResult({ id: deep });
  await p.back();
  assert.equal(await p.onScreen(), 'results'); assert.deepEqual(await p.resultIds(), ids, 'the same cards, with the second page');
  const at = await p.scrollY();
  await p.forward(); assert.equal(await p.onScreen(), 'camp');
  await p.back(); assert.ok(Math.abs((await p.scrollY()) - at) <= 2, 'the same place again');
  assert.ok(at > 1500, `scrolled down near the card opened (${at} px)`);
  await p.back(); assert.equal(await p.onScreen(), 'home', 'Back again: home');
  await p.forward(); assert.equal(await p.onScreen(), 'results'); await p.forward(); assert.equal(await p.onScreen(), 'camp');
});

t('Back and Forward through a provider page and its program; the arrows on the page do what Back does', {}, async (p) => {
  const results = await p.address();
  await p.openProgram(umbrella, program);
  await p.back(); assert.equal(await p.onScreen(), 'umbrella'); assert.equal(await p.address(), `#camp-${umbrella.id}`);
  await p.back(); assert.equal(await p.onScreen(), 'results'); assert.equal(await p.address(), results);
  await p.forward(); await p.forward(); assert.equal(await p.campName(), program.name);
  // the arrows: camp → provider page → results, then Forward still goes on to the provider page
  await p.campBackArrow(); assert.equal(await p.onScreen(), 'umbrella');
  await p.umbrellaBackArrow(); assert.equal(await p.onScreen(), 'results'); assert.equal(await p.address(), results);
  await p.forward(); assert.equal(await p.onScreen(), 'umbrella', 'the arrow was a Back step, so Forward goes on');
  await p.back(); await p.resultsBackArrow(); assert.equal(await p.onScreen(), 'home'); assert.equal(await p.address(), '');
});

t('a pasted results link shows exactly what the taps showed; #camp- links open the camp, the provider page and the program', ON, async (p) => {
  const s = await bigSearch(p);
  await p.openAddress(s.address); await sameResults(p, s, 'the pasted link');
  await p.openAddress(`#camp-${steve.id}`); assert.equal(await p.onScreen(), 'camp'); assert.equal(await p.campName(), steve.name);
  await p.openAddress(`#camp-${umbrella.id}`); assert.equal(await p.onScreen(), 'umbrella'); assert.equal(await p.umbrellaName(), umbrella.name);
  await p.openAddress(`#camp-${program.id}`); assert.equal(await p.campName(), program.name);
  await p.campBackArrow(); assert.equal(await p.onScreen(), 'home', 'opened straight from a link, the arrow goes to search');
});

t('a link to a camp that is no longer listed: "This camp isn\'t listed anymore" and a button to search', {}, async (p) => {
  for (const id of [192, 252]) {
    await p.openAddress(`#camp-${id}`);
    assert.equal(await p.onScreen(), 'missing'); assert.match(await p.campGone(), /This camp isn.t listed anymore/);
    assert.equal(await p.address(), `#camp-${id}`, 'the address stays');
  }
  await p.campGoneSearch(); assert.equal(await p.onScreen(), 'home');
});

t('signed out, #calendar, #saved and #family (a link, or Back) show the log-in window; after logging in, that screen with its data', {}, async (p) => {
  await p.newFamily(); await p.tapHeart(orkila); await p.message(/Saved/); await p.logOut();
  for (const [hash, screen, check] of [['#calendar', 'calendar', async () => assert.match(await p.pageText('calendar'), /Steve & Kate/)],
    ['#saved', 'calendar', async () => assert.match(await p.savedListText(), /Orkila/)], ['#family', 'profile', async () => assert.match(await p.pageText('profile'), /Maya/)]]) {
    await p.openAddress(hash);
    assert.ok(await p.isOpen('log in'), `${hash}: the log-in window`); assert.equal(await p.onScreen(), screen);
    await p.logIn(); await p.message(/Welcome back/);
    assert.equal(await p.address(), hash); assert.equal(await p.onScreen(), screen); await check();
    assert.deepEqual(await p.openForms(), [], 'nothing else opens');
    await p.logOut();
  }
  // Back to #family after logging out there
  await p.back(); assert.equal(await p.address(), '#family'); assert.ok(await p.isOpen('log in'), 'Back to a signed-in screen: the log-in window');
});

t('signed out, tapping My calendar in the menu opens no window (the page as today)', {}, async (p) => {
  await p.go('calendar'); assert.equal(await p.onScreen(), 'calendar'); assert.equal(await p.address(), '#calendar');
  assert.deepEqual(await p.openForms(), []);
});

t('Back closes the top window first: the calendar entry, the date sheet before the add sheet, the phone\'s Filters and menu', {}, async (p) => {
  await p.newFamily();
  await p.openEntry('Maya', steve, J5); await p.back();
  assert.equal(await p.isOpen('entry'), false); assert.equal(await p.onScreen(), 'calendar'); assert.equal(await p.address(), '#calendar');
  await p.openCamp(orkila); await p.tapAddToCalendar(); await p.untilOpen('add camp'); await p.openAddStartDate();
  await p.back(); assert.equal(await p.dateSheetOpen(), false); assert.ok(await p.isOpen('add camp'), 'the add sheet stays');
  await p.back(); assert.equal(await p.isOpen('add camp'), false); assert.equal(await p.onScreen(), 'camp');
  await p.search({}); await p.openFilters(); await p.back(); assert.equal(await p.filtersOpen(), false); assert.equal(await p.onScreen(), 'results');
  await p.scenery.openMenu(); await p.back(); assert.equal(await p.menuOpen(), false); assert.equal(await p.onScreen(), 'results');
});

t('a window closed with its ✕ leaves no step behind: the next Back goes to the screen before', {}, async (p) => {
  await p.newFamily(); await p.openCamp(steve); await p.go('calendar');
  await p.openEntry('Maya', steve, J5); await p.closeEntry();
  await p.back(); assert.equal(await p.onScreen(), 'camp', 'one Back: the camp page');
});

t('#terms, #privacy, #admin-login and a sign-in address are as before; Privacy\'s arrow from a link goes home', {}, async (p) => {
  await p.openAddress('#terms'); assert.equal(await p.onScreen(), 'terms');
  await p.openAddress('#privacy'); assert.equal(await p.onScreen(), 'privacy');
  await p.legalBack(); assert.equal(await p.onScreen(), 'home', 'nothing before it in PopCamps: home');
  await p.openAddress('#admin-login'); assert.equal(await p.onScreen(), 'portal'); assert.equal(await p.address(), '#admin-login');
  await p.openAddress('#access_token=abc&type=magiclink'); assert.equal(await p.onScreen(), 'home');
  assert.equal(await p.address(), '#access_token=abc&type=magiclink', 'left to Supabase, untouched');
  await p.openAddress('#other'); assert.equal(await p.onScreen(), 'home');
});

t('analytics: one "search" for the search tapped; Back, Forward, refresh and a pasted link add none, and the site sends no page views', ON, async (p) => {
  const s = await bigSearch(p);
  const searches = (await p.analytics()).filter((e) => e === 'search').length; assert.ok(searches >= 1);
  await p.openResult({ id: s.ids[0] }); await p.back(); await p.forward(); await p.back();
  assert.equal((await p.analytics()).filter((e) => e === 'search').length, searches, 'Back and Forward: no new search');
  await p.refresh(); let a = await p.analytics();
  assert.deepEqual([a.filter((e) => e === 'search').length, a.filter((e) => e === 'config').length, a.filter((e) => e === 'page_view').length], [0, 1, 0], 'refresh: the tag set up once, nothing else');
  await p.openAddress(s.address); a = await p.analytics();
  assert.deepEqual([a.filter((e) => e === 'search').length, a.filter((e) => e === 'page_view').length], [0, 0], 'a pasted link');
});

test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session22-addresses.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser|history\./);
});
