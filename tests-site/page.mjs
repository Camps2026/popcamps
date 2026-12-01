// The ONE place that knows what the site looks like. Every test speaks in plain actions (sign up, add to calendar, …);
// only this file says which element that is. When the site is redesigned, change THIS file (and keep the data-test names
// on the new elements); the tests themselves must not change.
// Rules: elements are found by data-test only, never by id, class or the site's own functions; buttons are really clicked.
import assert from 'node:assert/strict';

export const T = (name, id) => `[data-test="${name}"]${id == null ? '' : `[data-test-id="${id}"]`}`;
// Which windows can be open, and how each is closed without saving
const FORMS = { 'sign up': ['signup-form', 'signup-cancel'], 'log in': ['login-form', 'login-cancel'], 'add child': ['child-form', 'child-cancel'], 'edit child': ['edit-child-form', 'edit-child-cancel'], 'add camp': ['add-form', 'add-cancel'], entry: ['entry-popup', 'popup-close'], account: ['account-panel', null] };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// How the site writes a date range: "Jul 5–9", "Jun 28 – Jul 2"
export const shownDates = (a, b) => { const [, m1, d1] = a.split('-').map(Number), [, m2, d2] = b.split('-').map(Number); return m1 === m2 ? `${MONTHS[m1 - 1]} ${d1}–${d2}` : `${MONTHS[m1 - 1]} ${d1} – ${MONTHS[m2 - 1]} ${d2}`; };
export const CAMP = { steve: { id: 8, name: "Steve & Kate's Camp" }, arena: { id: 34, name: 'Arena Sports Flag Football Camp – Magnuson (Seattle)' }, noDates: { id: 122, name: 'Sound FC Soccer Camps' }, umbrella: { id: 1837, name: 'Dandylyon Drama' }, program: { id: 1838, name: 'Dandylyon Drama: Storytellers Camp' } };
export const EMAIL = 'maria@example.test', PASSWORD = 'secret1';
const ANY = /./, monday = (label) => label.split('–')[0].trim();   // "Jul 5–9" → "Jul 5"

export async function newPage(site, cfg) {
  const p = await site.newPage(cfg);
  // Every message the parent can see (toast), in order
  await p.onNewDocument(`window.__messages = []; document.addEventListener('DOMContentLoaded', function () { var t = document.querySelector('${T('toast')}'); if (t) new MutationObserver(function () { if (getComputedStyle(t).opacity > 0 && t.textContent) window.__messages.push(t.textContent); }).observe(t, { childList: true, characterData: true, subtree: true }); });`);
  let mark = 0;
  const texts = (sel) => p.ev((x) => [].map.call(document.querySelectorAll(x), (e) => e.textContent.replace(/\s+/g, ' ').trim()), sel);
  const text = async (sel) => (await p.ev((x) => { var e = document.querySelector(x); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel));
  const visible = (sel) => p.ev((x) => [].some.call(document.querySelectorAll(x), (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'), sel);
  const shown = (sel, what) => p.until((x) => [].some.call(document.querySelectorAll(x), (e) => e.getClientRects().length > 0), what || sel, sel);
  const gone = (sel, what) => p.until((x) => ![].some.call(document.querySelectorAll(x), (e) => e.getClientRects().length > 0), what || `${sel} gone`, sel);
  const value = (sel) => p.ev((x) => document.querySelector(x).value, sel);
  const start = async () => { mark = await p.ev(() => window.__messages.length); };
  const messages = () => p.ev((m) => window.__messages.slice(m), mark);
  const clickNamed = async (sel, name) => {   // the one whose text has this name as a whole word
    const i = await p.until((x, n) => { var k = [].findIndex.call(document.querySelectorAll(x), (e) => e.getClientRects().length && new RegExp('(^|[^A-Za-z])' + n + '([^A-Za-z]|$)').test(e.textContent)); return k < 0 ? false : k + 1; }, `${sel} "${name}"`, sel, name);
    await p.click(sel, await p.ev((x, k) => document.querySelectorAll(x)[k].textContent.replace(/\s+/g, ' ').trim(), sel, i - 1));
  };

  // Picks a date the way a parent does: tap the field, go to the month, tap the day (the sheet then closes by itself)
  const openDate = async (field) => { if (await visible(T('date-sheet'))) return; await p.click(T(`${field}-open`)); await shown(T('date-sheet'), 'date sheet'); };
  const monthShown = () => p.ev((x) => document.querySelector(x).dataset.testId, T('date-month'));
  const pickDate = async (field, iso) => {
    await openDate(field);
    for (let m = await monthShown(); m !== iso.slice(0, 7); m = await monthShown()) await p.click(T(m < iso ? 'date-next' : 'date-prev'));
    await p.click(T('date-day', iso)); await gone(T('date-sheet'), 'the date sheet closed by itself');
  };
  // Results with every camp: from the home page, "Browse all"
  const showCamps = async () => { await go('search'); if (await visible(T('home-view'))) await p.click(T('browse-all')); await shown(T('results-view'), 'results'); };
  const go = async (name) => {   // search, calendar, profile
    if (await visible(T(`page-${name}`))) return;
    if (!(await visible(T(`nav-${name}`)))) await p.click(T('nav-menu'));
    await p.click(T(`nav-${name}`)); await shown(T(`page-${name}`), `${name} page`);
  };
  const openForms = async () => { const out = []; for (const [name, [sel]] of Object.entries(FORMS)) { const n = (await texts(T(sel))).length; for (let i = 0; i < n; i++) out.push(name); } return out; };
  const isOpen = async (name) => visible(T(FORMS[name][0]));
  const untilOpen = (name) => shown(T(FORMS[name][0]), `the "${name}" window`);
  const untilClosed = (name) => gone(T(FORMS[name][0]), `the "${name}" window closed`);

  // ---- account ----
  const openSignUp = async () => { if (await isOpen('sign up')) return; if (await isOpen('log in')) await p.click(T('login-signup-link')); else await p.click(T('nav-account')); await untilOpen('sign up'); };
  const openLogIn = async () => { if (await isOpen('log in')) return; await openSignUp(); await p.click(T('signup-login-link')); await untilOpen('log in'); };
  const signUp = async (email = EMAIL, password = PASSWORD, { fails = false } = {}) => { await openSignUp(); await start(); await p.fill(T('signup-email'), email); await p.fill(T('signup-password'), password); await p.click(T('signup-submit')); if (!fails) await untilClosed('sign up'); };
  const logIn = async (email = EMAIL, password = PASSWORD, { fails = false } = {}) => { await openLogIn(); await start(); await p.fill(T('login-email'), email); await p.fill(T('login-password'), password); await p.click(T('login-submit')); if (!fails) await untilClosed('log in'); };
  const logOut = async () => {
    await start(); await p.click(T('nav-account')); await p.click(`${T('account-panel')} ${T('log-out')}`);
    await p.until((x) => !localStorage.getItem('__fake_session') && /log in/i.test(document.querySelector(x).textContent), 'logged out', T('nav-account')); await message(/Logged out/);
  };
  const message = (re = ANY) => p.until((m, src, f) => window.__messages.slice(m).filter((x) => new RegExp(src, f).test(x)).pop(), `message ${re}`, mark, re.source, re.flags);

  // ---- children ----
  const addChild = async (name = 'Maya', age = '8', { fails = false, from = 'calendar' } = {}) => {
    if (!(await isOpen('add child'))) { await go(from); await p.click(`${T(`page-${from}`)} ${T('add-child')}`); await untilOpen('add child'); }
    await start(); await p.fill(T('child-name'), name); await p.fill(T('child-age'), age); await p.click(T('child-save')); if (!fails) await untilClosed('add child');
  };
  const openEditChild = async (name) => {
    await go('profile');
    const i = await p.until((row, nm, n) => { var k = [].findIndex.call(document.querySelectorAll(row), (e) => e.querySelector(nm).textContent.trim() === n); return k < 0 ? false : k + 1; }, `${name} on the family page`, T('profile-child'), T('profile-child-name'), name);
    const at = await p.ev((row, btn, k) => { var b = document.querySelectorAll(row)[k].querySelector(btn); b.scrollIntoView({ block: 'center' }); var r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, T('profile-child'), T('profile-child-edit'), i - 1);
    await p.clickAt(at.x, at.y); await untilOpen('edit child');
  };
  const editChild = async (name, { name: newName, age } = {}, { fails = false } = {}) => {
    if (!(await isOpen('edit child'))) await openEditChild(name);
    await start(); if (newName != null) await p.fill(T('edit-child-name'), newName); if (age != null) await p.fill(T('edit-child-age'), age);
    await p.click(T('edit-child-save')); if (!fails) await untilClosed('edit child');
  };
  const removeChild = async (name, { fails = false } = {}) => {
    if (!(await isOpen('edit child'))) await openEditChild(name);
    if (!(await visible(T('edit-child-remove-yes')))) await p.click(T('edit-child-remove'));
    await start(); await p.click(T('edit-child-remove-yes')); if (!fails) await untilClosed('edit child'); else await p.until((x) => document.querySelector(x) && !document.querySelector(x).disabled, 'the removal finished', T('edit-child-remove-yes'));
  };
  // "Maya, 8" for every child, as listed on the family page
  const readChildren = async () => p.ev((row, nm, ag) => [].map.call(document.querySelectorAll(row), (e) => e.querySelector(nm).textContent.trim() + ', ' + e.querySelector(ag).textContent.replace(/^\s*Age\s*/, '').trim()), T('profile-child'), T('profile-child-name'), T('profile-child-age'));
  const childTabs = async () => texts(T('child-tab'));
  const selectChild = async (name) => { await go('calendar'); await clickNamed(T('child-tab'), name); };

  // ---- camps ----
  const openCamp = async (camp) => {
    await go('search');
    await showCamps(); await p.click(T('camp-card', camp.id)); await shown(T('page-camp'), 'camp page'); assert.equal(await text(T('camp-name')), camp.name);
  };
  const openProgram = async (umbrella, program) => { await showCamps(); await p.click(T('camp-card', umbrella.id)); await shown(T('page-umbrella')); await p.click(T('program', program.id)); await shown(T('page-camp')); assert.equal(await text(T('camp-name')), program.name); };
  const heart = async (camp) => p.ev((x) => document.querySelector(x).getAttribute('aria-pressed') === 'true', camp ? `${T('camp-card', camp.id)} ${T('card-heart')}` : T('camp-heart'));
  const tapHeart = async (camp) => { await start(); if (camp) await showCamps(); await p.click(camp ? `${T('camp-card', camp.id)} ${T('card-heart')}` : T('camp-heart')); };

  // ---- add to calendar (from an open camp page) ----
  const tapAddToCalendar = async () => { await start(); await p.click(T('add-to-calendar')); };
  const chooseChild = async (name) => clickNamed(T('add-child-option'), name);
  const asksRegistered = () => visible(T('add-registered-no'));
  // Chooses the child (when asked) and the dates. True when the site accepted the dates and asks "registered?".
  const chooseDates = async (child, a, b) => {
    if (!(await isOpen('add camp'))) { await tapAddToCalendar(); await untilOpen('add camp'); }
    if (await visible(T('add-child-option'))) await chooseChild(child);
    await start(); await pickDate('add-start', a); await pickDate('add-end', b); await p.click(T('add-confirm-dates'));
    await p.until((yes, m) => { var e = document.querySelector(yes); return (e && e.getClientRects().length) || window.__messages.length > m; }, 'dates accepted or refused', T('add-registered-no'), mark);
    return asksRegistered();
  };
  const answerRegistered = async (registered = false, { taps = 1 } = {}) => {
    const sel = T(registered ? 'add-registered-yes' : 'add-registered-no'); await start();
    if (taps === 1) await p.click(sel); else await p.ev((x, n) => { var b = document.querySelector(x); while (n--) b.click(); }, sel, taps);
    await message();
  };
  // Returns the message the parent saw.
  const addToCalendar = async (child, a, b, registered = false) => { if (await chooseDates(child, a, b)) await answerRegistered(registered); return (await messages()).pop(); };
  const childOptions = () => p.ev((x) => [].map.call(document.querySelectorAll(x), (e) => ({ text: e.textContent.replace(/\s+/g, ' ').trim(), disabled: e.disabled })), T('add-child-option'));

  // ---- calendar ----
  const ids = async (camp) => p.ev((x, nm, n) => [].reduce.call(document.querySelectorAll(x), (a, e) => { if (e.getClientRects().length && (!n || e.querySelector(nm).textContent.trim() === n) && a.indexOf(e.dataset.testId) < 0) a.push(e.dataset.testId); return a; }, []), T('calendar-entry'), T('entry-name'), camp ? camp.name : null);
  const closeEntry = async () => { if (await isOpen('entry')) { await p.click(T('popup-close')); await untilClosed('entry'); } };
  const openEntryById = async (id) => { await p.click(T('calendar-entry', id)); await untilOpen('entry'); };
  const readPopup = async () => ({ camp: await text(T('popup-name')), start: await value(T('popup-start')) || null, end: await value(T('popup-end')) || null, registered: await p.ev((x) => document.querySelector(x).getAttribute('aria-pressed') === 'true', T('popup-registered-yes')), note: await value(T('popup-note')) });
  // Opens the entry of this child, camp and start date (start null: the entry without dates)
  const openEntry = async (child, camp, startDate) => {
    if (await isOpen('entry') && (await value(T('popup-start')) || null) === startDate) return;
    await selectChild(child);
    const list = await p.until((x, n) => [].some.call(document.querySelectorAll(x), (e) => e.textContent.includes(n)), `${camp.name} in the calendar`, T('calendar-entry'), camp.name) && await ids(camp);
    for (const id of list) { await openEntryById(id); if ((await value(T('popup-start')) || null) === startDate) return; await closeEntry(); }
    throw new assert.AssertionError({ message: `no entry of ${camp.name} starting ${startDate} for ${child}` });
  };
  const editDates = async (child, camp, startDate, a, b) => { await openEntry(child, camp, startDate); await pickDate('popup-start', a); await pickDate('popup-end', b); await start(); await p.click(T('popup-save')); const m = await message(); await closeEntry(); return m; };
  const saveNote = async (child, camp, startDate, note, { stay = false } = {}) => { await openEntry(child, camp, startDate); await start(); await p.fill(T('popup-note'), note); await p.click(T('popup-save')); const m = await message(); if (!stay) await closeEntry(); return m; };
  const listButton = async (camp, startDate, name) => {   // the list under the calendar: the row of this camp with these dates
    const i = await p.until((row, nm, dt, n, d) => { var k = [].findIndex.call(document.querySelectorAll(row), (e) => e.querySelector(nm).textContent.trim() === n && new RegExp('^' + d + '(?!\\d)').test(e.querySelector(dt).textContent)); return k < 0 ? false : k + 1; }, `${camp.name} in the list`, T('list-entry'), T('list-name'), T('list-dates'), camp.name, shownDates(startDate, startDate).split('–')[0]);
    return `${T('list-entry', await p.ev((row, k) => document.querySelectorAll(row)[k].dataset.testId, T('list-entry'), i - 1))} ${T(name)}`;
  };
  // via 'popup' or 'list' (the list below the calendar)
  const markRegistered = async (child, camp, startDate, { via = 'popup' } = {}) => {
    await selectChild(child); let sel = T('popup-save');
    if (via === 'list') sel = await listButton(camp, startDate, 'list-registered'); else { await openEntry(child, camp, startDate); await p.click(T((await readPopup()).registered ? 'popup-registered-no' : 'popup-registered-yes')); }
    await start(); await p.click(sel); const m = await message(); await closeEntry(); return m;
  };
  const removeEntry = async (child, camp, startDate, { via = 'popup' } = {}) => {
    await selectChild(child); let sel = T('popup-remove');
    if (via === 'list') sel = await listButton(camp, startDate, 'list-remove'); else await openEntry(child, camp, startDate);
    await start(); await p.click(sel); const m = await message(); await closeEntry(); return m;
  };
  // What a child's calendar shows, earliest first: [{ camp, start, end, registered, note, overlap }]. Each entry is opened, so
  // this is what the parent sees and can change; the dates on the calendar itself must say the same.
  const readChild = async (child) => {
    await selectChild(child); const out = [];
    const list = await ids();
    if (!list.length) { assert.ok(await visible(T('calendar-empty')), `${child}: no entries, so "empty" is shown`); return out; }
    for (const id of list) {
      const block = `${T('calendar-entry', id)}`, status = await text(`${block} ${T('entry-status')}`), dates = await text(`${block} ${T('entry-dates')}`);
      await openEntryById(id); const e = await readPopup(); await closeEntry();
      if (e.start) assert.equal(dates, shownDates(e.start, e.end), 'the dates on the calendar');
      out.push({ ...e, overlap: /conflict|overlap/i.test(status) });
    }
    assert.equal((await texts(T('list-entry'))).length, list.length, 'the list shows the same entries');
    return out.sort((x, y) => (`${x.start} ${x.camp}` < `${y.start} ${y.camp}` ? -1 : 1));
  };
  const childNames = async () => (await childTabs()).map((x) => x.replace(/,[^,]*$/, '').replace(/^[^A-Za-z]+/, ''));
  // One child's entries, or every child's: { Maya: [...], Leo: [...] }
  const readCalendar = async (child) => { await closeEntry(); await go('calendar'); if (child) return readChild(child); const all = {}; for (const n of await childNames()) all[n] = await readChild(n); return all; };
  const brief = (e) => `${e.camp} ${e.start ? `${e.start}|${e.end}` : 'no dates'}${e.registered ? ' registered' : ''}${e.overlap ? ' overlap' : ''}${e.note ? ` "${e.note}"` : ''}`;
  const readBrief = async () => Object.fromEntries(Object.entries(await readCalendar()).map(([k, v]) => [k, v.map(brief)]));
  // Waits until the calendar shows exactly this: { Maya: ["Steve & Kate's Camp 2027-07-05|2027-07-09"] } (a page may still be loading)
  const calendarIs = async (want) => { let got; for (const t0 = Date.now(); Date.now() - t0 < 4000;) { try { got = await readBrief(); assert.deepEqual(got, want); return; } catch { await p.sleep(60); } } assert.deepEqual(await readBrief(), want); };

  const page = {
    // set-up and database
    cfg: p.cfg, stored: p.stored, accounts: p.accounts, changeStored: p.changeStored, sleep: p.sleep,
    async open({ ready = true, hash = '' } = {}) { mark = 0; if (hash) await p.go(`${p.origin}/blank`); await p.go(`${p.origin}/${hash}`); if (ready) await page.campsReady(); },
    async campsReady() {   // the home page shows camps, and "Browse all" leads to all of them
      await p.until((h, b, r) => [].some.call(document.querySelectorAll(h), (e) => e.getClientRects().length) ? !!document.querySelector(b) : !!document.querySelector(r), 'camps loaded', T('home-view'), T('browse-all'), T('camp-card'));
      if (await visible(T('home-view'))) await p.click(T('browse-all'));
      await p.until((x, id) => document.querySelectorAll(x).length > 5 && !!document.querySelector(id), 'camps shown', T('camp-card'), T('camp-card', CAMP.steve.id));
    },
    async reload(o) { mark = 0; await p.reloadHere(); if (o?.ready !== false) await page.campsReady(); },
    finish: p.finish,
    // Stores an entry as another tab of the same parent would (this page is not told)
    storeEntryElsewhere: (camp, dates) => p.ev(async (c, d) => { var u = JSON.parse(localStorage.getItem('__fake_session')).user.id, k = JSON.parse(localStorage.getItem('__fake_db')).tables.user_children[0].id, r = await window.supabase.createClient().from('user_schedules').insert({ user_id: u, child_id: k, camp_supabase_id: c, custom_dates: d }); if (r.error) throw new Error(r.error.message); }, camp.id, dates),
    // account
    openSignUp, openLogIn, signUp, logIn, logOut, navName: () => text(T('nav-account')),
    signUpAgain: () => p.click(T('signup-submit')), signUpError: async () => (await visible(T('signup-error')) ? text(T('signup-error')) : ''),
    untilSignUpError: (re) => p.until((x, src) => { var e = document.querySelector(x); return e && e.getClientRects().length && new RegExp(src, 'i').test(e.textContent); }, `sign-up message ${re}`, T('signup-error'), re.source),
    untilLogInError: () => shown(T('login-error'), 'log-in message'),
    signUpTerms: () => p.ev((x, links) => { var e = document.querySelector(x); return { text: e.textContent.replace(/\s+/g, ' ').trim(), links: links.map((x) => e.querySelector(x)).map((a) => [a.textContent, a.getAttribute('href'), a.target, a.rel]) }; }, T('signup-terms'), [T('terms-link'), T('privacy-link')]),
    async accountTexts() { await go('profile'); const box = await text(T('profile-account')); await p.click(T('nav-account')); await untilOpen('account'); const panel = await text(T('account-panel')); await p.clickAt(5, 5); await untilClosed('account'); return [box, panel]; },
    async clearData() { await go('profile'); await start(); await p.click(T('clear-data')); await message(); },
    signedIn: async () => !/log in/i.test(await text(T('nav-account'))),
    navFits: () => p.ev((nav, menu) => { var h = document.querySelector(menu).getBoundingClientRect(); return document.documentElement.scrollWidth <= innerWidth && document.querySelector(nav).scrollWidth <= innerWidth && h.right <= innerWidth; }, T('nav'), T('nav-menu')),
    // Makes drawing the account box fail (one function of the site is named here; if it goes away in a redesign, break something else the nav draws).
    async breakAccountBox() { assert.equal(await p.ev(() => typeof renderProfileAccount), 'function', 'nothing was broken: choose another function'); await p.ev(() => { window.renderProfileAccount = function () { throw new Error('account box problem'); }; }); },
    // windows and messages
    openForms, untilOpen, async closeForm(name) { await p.click(T(FORMS[name][1])); await untilClosed(name); }, tapOutside: () => p.clickAt(5, 5), message, messages, forgetMessages: start,
    // pages
    go, pageShown: async (n) => visible(T(`page-${n}`)), untilPage: (n) => shown(T(`page-${n}`), `${n} page`),
    // children
    addChild, openEditChild, editChild, removeChild, readChildren, childTabs, selectChild,
    async startAddChild(from = 'calendar') { await go(from); await start(); await p.click(`${T(`page-${from}`)} ${T('add-child')}`); },
    cancelChild: async () => { await start(); await p.click(T('child-cancel')); },
    // camps and adding them
    openCamp, openProgram, heart, tapHeart, addButton: () => text(T('add-to-calendar')), untilAddButton: (re) => p.until((x, src) => new RegExp(src).test(document.querySelector(x).textContent), `button ${re}`, T('add-to-calendar'), re.source),
    tapAddToCalendar, chooseChild, chooseDates, answerRegistered, asksRegistered, addToCalendar, childOptions, addFormText: () => text(T('add-form')),
    campName: () => text(T('camp-name')), async backFromCamp() { await p.click(T('camp-back')); }, umbrellaName: () => text(T('umbrella-name')),
    // calendar
    readCalendar, calendarIs, editDates, saveNote, markRegistered, removeEntry, openEntry, closeEntry,
    noteField: async () => ({ text: await value(T('popup-note')), canSave: await visible(T('popup-save')) }), saveNoteAgain: async () => { await start(); await p.click(T('popup-save')); return message(); },
    viewCamp: () => p.click(T('popup-view-camp')), overlapNote: () => visible(T('overlap-note')), calendarText: () => text(T('page-calendar')),
    // Open every collapsed run of open weeks
    async showFullSummer() { while (await p.ev((x) => { var b = [].find.call(document.querySelectorAll(x), (e) => e.getAttribute('aria-expanded') === 'false'); if (b) b.click(); return !!b; }, T('full-summer'))); },
    weeks: async () => (await texts(T('week-label'))).filter(Boolean).map(monday),
    weekOf: (camp) => p.ev((wk, en, nm, lb, n) => { var e = [].find.call(document.querySelectorAll(en), (x) => x.querySelector(nm).textContent.trim() === n); return e && e.closest(wk).querySelector(lb).textContent.trim().split('–')[0]; }, T('calendar-week'), T('calendar-entry'), T('entry-name'), T('week-label'), camp.name),
    async findCampInFirstOpenWeek() { await p.click(T('calendar-open-week')); await shown(T('page-search')); return [await value(T('search-start')), await value(T('search-end'))]; },
    // Signs up from a camp's "Add to calendar", adds Maya (8), and adds that camp for July 5–9, 2027.
    async newFamily(camp = CAMP.steve) {
      await openCamp(camp); await tapAddToCalendar(); await signUp(); await addChild('Maya', '8');
      await untilOpen('add camp'); const said = await addToCalendar('Maya', '2027-07-05', '2027-07-09'); assert.match(said, /Added/); await shown(T('page-calendar'));
    },
  };
  return page;
}
