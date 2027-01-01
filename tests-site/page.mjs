// The ONE place that knows what the site looks like. Every test speaks in plain actions (sign up, add to calendar, …);
// only this file says which element that is. When the site is redesigned, change THIS file (and keep the data-test names
// on the new elements); the tests themselves must not change.
// Rules: elements are found by data-test only, never by id, class or the site's own functions; buttons are really clicked.
import assert from 'node:assert/strict';
import fs from 'node:fs';

export const T = (name, id) => `[data-test="${name}"]${id == null ? '' : `[data-test-id="${id}"]`}`;
// Which windows can be open, and how each is closed without saving
const FORMS = { 'sign up': ['signup-form', 'signup-cancel'], 'log in': ['login-form', 'login-close'], 'add child': ['child-form', 'child-cancel'], 'edit child': ['edit-child-form', 'edit-child-cancel'], 'add camp': ['add-form', 'add-cancel'], entry: ['entry-popup', 'popup-close'], 'own plan': ['own-plan-form', 'own-plan-cancel'], 'own plan entry': ['own-plan-popup', 'own-plan-close'], account: ['account-panel', null] };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// How the site writes a date range: "Jul 5–9", "Jun 28 – Jul 2"
export const shownDates = (a, b) => { const [, m1, d1] = a.split('-').map(Number), [, m2, d2] = b.split('-').map(Number); return m1 === m2 ? `${MONTHS[m1 - 1]} ${d1}–${d2}` : `${MONTHS[m1 - 1]} ${d1} – ${MONTHS[m2 - 1]} ${d2}`; };
export const CAMP = { steve: { id: 8, name: "Steve & Kate's Camp" }, arena: { id: 34, name: 'Arena Sports Flag Football Camp – Magnuson (Seattle)' }, noDates: { id: 122, name: 'Sound FC Soccer Camps' }, umbrella: { id: 1837, name: 'Dandylyon Drama' }, program: { id: 1838, name: 'Dandylyon Drama: Storytellers Camp' } };
// Camps of the sample with 2027 rows (seasons.sample.json)
export const SAMPLE = { stem: { id: 36, name: 'Arena Sports + STEM Camp – Issaquah' }, orkila: { id: 1, name: 'YMCA Camp Orkila' }, sealth: { id: 3, name: 'Camp Sealth' }, review: { id: 19, name: 'MoPOP Camps' }, notRunning: { id: 20, name: 'Pacific Northwest Ballet Summer Programs' } };
const ROWS = JSON.parse(fs.readFileSync(new URL('./camps.sample.json', import.meta.url), 'utf8'));
export const EMAIL = 'maria@example.test', PASSWORD = 'secret12';
// Session 39: every date field (search, Filters, calendar entry, add window): the buttons named <field>-start-open / -end-open
const DATE_FIELDS = '[data-test$="start-open"],[data-test$="end-open"]';
const ANY = /./, monday = (label) => label.split('–')[0].trim();   // "Jul 5–9" → "Jul 5"

export async function newPage(site, cfg) {
  const p = await site.newPage(cfg);
  // Every message the parent can see (toast), in order
  await p.onNewDocument(`window.__messages = []; document.addEventListener('DOMContentLoaded', function () { var t = document.querySelector('${T('toast')}'); if (t) new MutationObserver(function () { if (getComputedStyle(t).opacity > 0 && t.textContent) window.__messages.push(t.textContent); }).observe(t, { childList: true, characterData: true, subtree: true }); });`);
  // Session 22: every address the page wrote into the history (pushState / replaceState), in order
  await p.onNewDocument("window.__addresses = []; ['pushState', 'replaceState'].forEach(function (k) { var f = history[k]; history[k] = function (st, t, u) { if (u != null) window.__addresses.push(String(u)); return f.apply(this, arguments); }; });");
  // Session 26: every hop of a logo letter since the page opened, with its timing and how far it rises (in em)
  await p.onNewDocument(`window.__hops = []; window.__hopEnds = 0; document.addEventListener('animationstart', function (e) { var l = e.target.closest('${T('logo')}'); if (!l) return;
    var a = e.target.getAnimations()[0], t = a.effect.getTiming(), size = parseFloat(getComputedStyle(e.target).fontSize), was = a.currentTime, ys = []; a.pause();
    for (var ms = 0; ms <= t.delay + t.duration; ms += 4) { a.currentTime = ms; ys.push(new DOMMatrix(getComputedStyle(e.target).transform).m42 / size); } a.currentTime = was; a.play();
    window.__hops.push({ letter: e.target.textContent, delay: t.delay, ms: t.duration, times: t.iterations, rise: Math.round(-Math.min.apply(null, ys) * 1000) / 1000, sinks: Math.max.apply(null, ys) > 0.001 }); });
    document.addEventListener('animationend', function (e) { if (e.target.closest('${T('logo')}')) window.__hopEnds++; });`);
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
  // Session 16: a daily time picked in the time pop-up ('' clears it)
  const pickTime = async (k, v) => {
    await p.click(T('change-time', k)); await shown(T('time-sheet'), 'the time pop-up');
    if (v) await p.click(T('time-option', v)); else if (await visible(T('time-clear'))) await p.click(T('time-clear')); else await p.click(T('time-close'));
    await gone(T('time-sheet'), 'time pop-up closed');
  };
  const addChild = async (name = 'Maya', age = '8', { fails = false, from = 'calendar', buddy } = {}) => {
    if (!(await isOpen('add child'))) { await go(from); await p.click(`${T(`page-${from}`)} ${T('add-child')}`); await untilOpen('add child'); }
    await start(); await p.fill(T('child-name'), name); await p.fill(T('child-age'), age); if (buddy) await p.click(T('buddy-option', buddy)); await p.click(T('child-save')); if (!fails) await untilClosed('add child');
  };
  // Session 18: the add and edit forms field by field, and what they show after a tap on "Add"/"Save"
  const CHILD_FIELDS = { add: { form: 'add child', name: 'child-name', age: 'child-age', save: 'child-save', error: 'child-error' }, edit: { form: 'edit child', name: 'edit-child-name', age: 'edit-child-age', save: 'edit-child-save', error: 'edit-child-error' } };
  const childFormNow = (edit) => { const f = CHILD_FIELDS[edit ? 'edit' : 'add']; return p.ev((form, n, a, sv, er) => {
    var w = document.querySelector(form); if (!w) return { marked: [], focus: null, message: null };
    var sheet = w.querySelector('[role="dialog"]') || w, e = w.querySelector(er), b = w.querySelector(sv), act = document.activeElement;
    var marked = [n, a].map((x) => w.querySelector(x)).filter((x) => x.getAttribute('aria-invalid') === 'true' && x.classList.length);
    var on = e && e.getClientRects().length > 0, er_ = on && e.getBoundingClientRect(), br = b.getBoundingClientRect(), sr = sheet.getBoundingClientRect(), cs = on && getComputedStyle(e);
    return { marked: marked.map((x) => x.dataset.test), outline: marked.map((x) => { var c = getComputedStyle(x); return c.outlineStyle + ' ' + c.outlineWidth + ' ' + c.outlineColor; }),
      focus: act && act.dataset.test || null, message: on ? e.textContent : null, saveText: b.textContent.trim(),
      look: on ? { gapToButton: Math.round(br.top - er_.bottom), sameWidthAsButton: Math.abs(er_.width - br.width) < 1 && Math.abs(er_.left - br.left) < 1, insideSheet: er_.left >= sr.left && er_.right <= sr.right && er_.top >= sr.top, alert: e.getAttribute('role') === 'alert', red: cs.color !== getComputedStyle(b).color } : null };
  }, T(FORMS[f.form][0]), T(f.name), T(f.age), T(f.save), T(f.error)); };
  const openEditChild = async (name) => {
    await go('profile');
    const i = await p.until((row, nm, n) => { var k = [].findIndex.call(document.querySelectorAll(row), (e) => e.querySelector(nm).textContent.trim() === n); return k < 0 ? false : k + 1; }, `${name} on the family page`, T('profile-child'), T('profile-child-name'), name);
    const at = await p.ev((row, btn, k) => { var b = document.querySelectorAll(row)[k].querySelector(btn); b.scrollIntoView({ block: 'center' }); var r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, T('profile-child'), T('profile-child-edit'), i - 1);
    await p.clickAt(at.x, at.y); await untilOpen('edit child');
  };
  const editChild = async (name, { name: newName, age, buddy } = {}, { fails = false } = {}) => {
    if (!(await isOpen('edit child'))) await openEditChild(name);
    await start(); if (newName != null) await p.fill(T('edit-child-name'), newName); if (age != null) await p.fill(T('edit-child-age'), age); if (buddy) await p.click(T('buddy-option', buddy));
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
  // Session 35: taps session chip number i (from 0) instead of typing dates; returns the message ("Added …" or "Already on …")
  const addSessionNumber = async (i) => {
    if (!(await isOpen('add camp'))) { await tapAddToCalendar(); await untilOpen('add camp'); }
    await start(); await p.ev((x, k) => document.querySelectorAll(x)[k].click(), T('add-session'), i); await p.click(T('add-confirm-dates'));
    await p.until((yes, m) => { var e = document.querySelector(yes); return (e && e.getClientRects().length) || window.__messages.length > m; }, 'dates accepted or refused', T('add-registered-no'), mark);
    if (await asksRegistered()) await answerRegistered();
    return (await messages()).pop();
  };
  const childOptions = () => p.ev((x) => [].map.call(document.querySelectorAll(x), (e) => ({ text: e.textContent.replace(/\s+/g, ' ').trim(), disabled: e.disabled })), T('add-child-option'));

  // ---- calendar ----
  const ids = async (camp) => p.ev((x, nm, n) => [].reduce.call(document.querySelectorAll(x), (a, e) => { if (e.getClientRects().length && (!n || e.querySelector(nm).textContent.trim() === n) && a.indexOf(e.dataset.testId) < 0) a.push(e.dataset.testId); return a; }, []), T('calendar-entry'), T('entry-name'), camp ? camp.name : null);
  const closeEntry = async () => { if (await isOpen('entry')) { await p.click(T('popup-close')); if (await visible(T('discard-yes'))) await p.click(T('discard-yes')); await untilClosed('entry'); } };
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
  // Both from the entry sheet (the list that repeated the calendar was removed on Dec 1, 2026)
  const markRegistered = async (child, camp, startDate) => {
    await selectChild(child); await openEntry(child, camp, startDate); await p.click(T((await readPopup()).registered ? 'popup-registered-no' : 'popup-registered-yes'));
    await start(); await p.click(T('popup-save')); const m = await message(); await closeEntry(); return m;
  };
  const removeEntry = async (child, camp, startDate) => {
    await selectChild(child); await openEntry(child, camp, startDate);
    await start(); await p.click(T('popup-remove')); const m = await message(); await closeEntry(); return m;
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
    return out.sort((x, y) => (`${x.start} ${x.camp}` < `${y.start} ${y.camp}` ? -1 : 1));
  };
  const childNames = async () => (await childTabs()).map((x) => x.replace(/,[^,]*$/, '').replace(/^[^A-Za-z]+/, ''));
  // One child's entries, or every child's: { Maya: [...], Leo: [...] }
  const readCalendar = async (child) => { await closeEntry(); await go('calendar'); if (child) return readChild(child); const all = {}; for (const n of await childNames()) all[n] = await readChild(n); return all; };
  const brief = (e) => `${e.camp} ${e.start ? `${e.start}|${e.end}` : 'no dates'}${e.registered ? ' registered' : ''}${e.overlap ? ' overlap' : ''}${e.note ? ` "${e.note}"` : ''}`;
  const readBrief = async () => Object.fromEntries(Object.entries(await readCalendar()).map(([k, v]) => [k, v.map(brief)]));
  // Waits until the calendar shows exactly this: { Maya: ["Steve & Kate's Camp 2027-07-05|2027-07-09"] } (a page may still be loading)
  const calendarIs = async (want) => { let got; for (const t0 = Date.now(); Date.now() - t0 < 4000;) { try { got = await readBrief(); assert.deepEqual(got, want); return; } catch { await p.sleep(60); } } assert.deepEqual(await readBrief(), want); };

  // ---- redesign ----
  const idsOf = (sel) => p.ev((x) => [].filter.call(document.querySelectorAll(x), (e) => e.getClientRects().length).map((e) => e.dataset.testId), sel);
  const oneText = async (sel) => ((await visible(sel)) ? text(sel) : null);
  const BUDDY_PLACES = { tabs: ['calendar', 'child-tab'], family: ['profile', 'profile-child'], summary: ['calendar', 'summary'], cards: ['calendar', 'calendar-entry'], entry: [null, 'popup-child'], 'which child': [null, 'add-child-option'] };
  const showAllKids = async () => { await go('calendar'); await p.click(T('all-kids-tab')); };
  // (Session 22: the arrow is the browser's Back, which puts home back where it was scrolled; "home" here is its top, as before)
  // Session 22: the page is still (camps loaded, the address and the screen unchanged for a moment)
  const still = async () => {
    await p.until(() => !/Loading camps/.test(document.body.innerText), 'nothing loading');
    let last = null;
    for (let i = 0; i < 40; i++) { const now = await p.ev(() => location.href + '|' + history.length + '|' + document.body.innerText.length); if (now === last) return; last = now; await p.sleep(120); }
  };
  const historyStep = async (d) => { await p.ev((x) => history.go(x), d); await p.sleep(60); await still(); };
  const goHome = async () => { await go('search'); if (!(await visible(T('home-view')))) await p.click(T('results-back')); await shown(T('home-view'), 'home'); await p.ev(() => window.scrollTo(0, 0)); };
  const openFilters = async () => { if (!(await visible(T('filters-show')))) await p.click(T('filters-open')); await shown(T('filters-show'), 'filters'); };
  const closeFilters = async () => { await p.click(T('filters-show')); await gone(T('filters-show'), 'filters closed'); };
  const leaveDateSheet = async (how) => { if (how === 'outside') await p.clickAt(5, 5); else await p.click(T('date-close')); await gone(T('date-sheet'), 'date sheet closed'); };
  const clearDate = async (field) => { if (!(await value(T(field)))) return; await openDate(field); await p.click(T('date-clear')); await gone(T('date-sheet')); };

  // ---- camp owners and the review ----
  const OWNER_FIELDS = { name: 'owner-name', type: 'owner-type', website: 'owner-website', city: 'owner-city', description: 'owner-description', hours: 'owner-hours', price: 'owner-price', regDate: 'owner-reg-date', regText: 'owner-reg-text', regUrl: 'owner-reg-url' };
  const WEEK_FIELDS = { start: 'owner-week-start', end: 'owner-week-end', label: 'owner-week-label', ageMin: 'owner-week-age-min', ageMax: 'owner-week-age-max' };
  const fillWeek = async (week, set) => { for (const [k, v] of Object.entries(set)) await p.fill(`${week} ${T(WEEK_FIELDS[k])}`, v == null ? '' : String(v)); };
  const owner = {
    // What P does in the Supabase dashboard (the fake's stand-in): invite a login, add a camp_owners row, add a site_admins row
    asP: { invite: (email, password) => p.ev((e, pw) => window.__fakeAdmin.inviteUser(e, pw), email, password), addOwner: (email, camp) => p.ev((e, c) => window.__fakeAdmin.addOwner(e, c), email, camp.id), makeAdmin: (email) => p.ev((e) => window.__fakeAdmin.makeAdmin(e), email) },
    // "Already listed? Claim your camp": search, pick, fill in, send (the form service is answered here; nothing leaves the test)
    async claimCamp(search, camp, { name = 'Dana Director', email = 'dana@camp.test' } = {}) {
      await go('portal');
      await p.ev(() => { if (window.__posted) return; window.__posted = []; var f = window.fetch; window.fetch = function (u, o) { if (/^https:\/\/formspree\.io\//.test(String(u))) { window.__posted.push(JSON.parse(o.body)); return Promise.resolve(new Response('{}', { status: 200 })); } return f.apply(this, arguments); }; });
      await p.fill(T('claim-search'), search); await p.click(T('claim-row', camp.id)); await shown(T('claim-selected'), 'the chosen camp');
      const selected = await text(T('claim-selected'));
      await p.fill(T('claim-name'), name); await p.fill(T('claim-email'), email); await p.click(T('claim-submit')); await shown(T('claim-done'), 'claim sent');
      return { selected, posted: await p.ev(() => window.__posted) };
    },
    // The owner login (a link by email; the fake "clicks" it at once). Waits for the owner page, the admin page, or, for
    // someone who is neither, for the sign-in to settle.
    async logIn(email) {
      // Since Session 8 the login box opens only at the private address #admin-login (P's admin sign-in; not linked anywhere)
      await page.open({ hash: '#admin-login', ready: false }); await shown(T('owner-email'), 'the admin sign-in'); await p.fill(T('owner-email'), email); await start(); await p.click(T('owner-login-send'));
      await p.until(() => !!localStorage.getItem('__fake_session'), 'signed in by the link');
      for (const t0 = Date.now(); Date.now() - t0 < 600;) { if (await visible(T('page-owner')) || await visible(T('page-admin'))) break; await p.sleep(30); }
      if (await visible(T('page-admin'))) await p.until((r, e) => !!document.querySelector(r) || !!document.querySelector(e), 'the requests', T('admin-request'), T('admin-empty'));
      return { owner: await visible(T('page-owner')), admin: await visible(T('page-admin')), form: await visible(T('owner-form')) };
    },
    async logOut() { await start(); await p.click(T('owner-logout')); await message(/Logged out/); await p.until(() => !localStorage.getItem('__fake_session'), 'the sign-in forgotten'); },
    // "Is this your camp? Claim listing" on a camp page: the camp the claim form then names
    async claimFromCampPage(camp) { await openCamp(camp); await p.click(T('claim-listing')); await shown(T('claim-selected')); return text(T('claim-selected')); },
    // The listing row as the database has it now (sample row + changes)
    // The admin page on this screen: whether each change is a stacked block, and any word split over two lines
    reviewLayout: () => p.ev((ch) => {
      var rows = [].slice.call(document.querySelectorAll(ch)), split = [];
      rows.forEach((r) => [].forEach.call(r.children, (td) => { var w = document.createTreeWalker(td, NodeFilter.SHOW_TEXT), t; while ((t = w.nextNode())) { var re = /\S+/g, m; while ((m = re.exec(t.data))) { var rg = document.createRange(); rg.setStart(t, m.index); rg.setEnd(t, m.index + m[0].length); var tops = new Set([].map.call(rg.getClientRects(), (x) => Math.round(x.top))); if (tops.size > 1) split.push(m[0]); } } }));
      return { stacked: rows.length > 0 && rows.every((r) => getComputedStyle(r.children[1]).display === 'block'), split };
    }, T('admin-change')),
    ageHints: () => texts(T('owner-age-hint')),
    storedCamp: (id) => p.ev(async (c) => (await window.supabase.createClient().from('camps').select('*').eq('id', c).single()).data, id),
    formShown: () => visible(T('owner-form')),
    // Session 24: the Price field (hidden while PopCamps shows no price); a script typing into it anyway, as a crafted edit would
    priceShown: () => visible(T('owner-price')),
    setHiddenPrice: (v) => p.ev((x, val) => { var e = document.querySelector(x); e.value = val; e.dispatchEvent(new Event('input', { bubbles: true })); }, T('owner-price'), v),
    title: () => text(T('page-owner')),
    read: () => p.ev((fields, wk, wf) => {
      var v = (x, root) => { var e = (root || document).querySelector(x); return e ? e.value : null; }, out = { weeks: [] };
      Object.keys(fields).forEach((k) => { out[k] = v(fields[k]); });
      document.querySelectorAll(wk).forEach((w) => { var o = { id: w.dataset.testId }; Object.keys(wf).forEach((k) => { o[k] = v(wf[k], w); }); out.weeks.push(o); });
      return out;
    }, Object.fromEntries(Object.entries(OWNER_FIELDS).map(([k, n]) => [k, T(n)])), T('owner-week'), Object.fromEntries(Object.entries(WEEK_FIELDS).map(([k, n]) => [k, T(n)]))),
    // fields: { name, hours, … }; change: [{ id, start, … }]; add: [{ start, end, label, ageMin, ageMax }]; remove: [ids]
    async edit({ fields = {}, change = [], add = [], remove = [] } = {}) {
      for (const [k, v] of Object.entries(fields)) await p.fill(T(OWNER_FIELDS[k]), v);
      for (const { id, ...set } of change) await fillWeek(T('owner-week', id), set);
      for (const w of add) { await p.click(T('owner-add-week')); await fillWeek(`${T('owner-week')}:last-of-type`, w); }
      for (const id of remove) await p.click(`${T('owner-week', id)} ${T('owner-week-remove')}`);
    },
    // Sends the form. Returns the message, or the problems shown (the line above the button and each one in red)
    async send() {
      await start(); await p.click(T('owner-submit'));
      await p.until((m, e) => window.__messages.length > m || getComputedStyle(document.querySelector(e)).display !== 'none', 'sent or refused', mark, T('owner-form-error'));
      const said = (await messages()).pop() || null;
      return { message: said, error: await oneText(T('owner-form-error')), problems: (await p.ev((x) => [].filter.call(document.querySelectorAll(x), (e) => !e.hidden).map((e) => e.textContent), T('owner-error'))) };
    },
    // Signed in as this user, sends a request straight to the database (as a crafted request would come)
    // (Session 37: status, to try one other than 'pending')
    sendRaw: (campId, edits, status = 'pending') => p.ev(async (c, e, st) => { var s = JSON.parse(localStorage.getItem('__fake_session')).user.id, r = await window.supabase.createClient().from('camp_edit_requests').insert({ camp_id: c, user_id: s, status: st, edits: e }); return r.error ? r.error.code : null; }, campId, edits, status),
    // The admin page: one entry per pending request
    requests: () => p.ev((card, camp, by, ch, ig) => [].map.call(document.querySelectorAll(card), (c) => ({ camp: c.querySelector(camp).textContent, by: c.querySelector(by).textContent, changes: [].map.call(c.querySelectorAll(ch), (r) => [].map.call(r.children, (td) => td.textContent).join(' | ')), ignored: (c.querySelector(ig) || {}).textContent || null })), T('admin-request'), T('admin-camp'), T('admin-by'), T('admin-change'), T('admin-ignored')),
    // Approve or reject the request of this camp; returns the message, or the error shown on that request
    async review(campName, how = 'approve') {
      const id = await p.until((card, camp, n) => { var c = [].find.call(document.querySelectorAll(card), (x) => x.querySelector(camp).textContent === n); return c ? c.dataset.testId : false; }, `request of ${campName}`, T('admin-request'), T('admin-camp'), campName);
      const card = T('admin-request', id); await start(); await p.click(`${card} ${T(how === 'approve' ? 'admin-approve' : 'admin-reject')}`);
      if (how !== 'approve') { await shown(T('admin-reject-yes'), 'the "Reject these changes?" window'); await p.click(T('admin-reject-yes')); } // Session 23: Reject asks first
      await p.until((m, c, e) => window.__messages.length > m || (document.querySelector(c) && getComputedStyle(document.querySelector(c + ' ' + e)).display !== 'none') || (document.querySelector(c) && !document.querySelector(c + ' button').disabled && false), 'reviewed', mark, card, T('admin-error'));
      return { message: (await messages()).pop() || null, error: await oneText(`${card} ${T('admin-error')}`) };
    },
  };

  // ---- for camp owners (Session 8): three choices; "Add my camp" and "Change my camp's info" only send a request (Formspree) ----
  // The form service is answered here, nothing leaves the test. status: 200 (sent), 500 (refused), 0 (no connection).
  const answerForms = (status = 200) => p.ev((st) => {
    window.__formStatus = st; if (window.__forms) return; window.__forms = []; var f = window.fetch;
    window.fetch = function (u, o) { if (/^https:\/\/formspree\.io\//.test(String(u))) { window.__forms.push({ url: String(u), body: JSON.parse(o.body) }); return window.__formStatus ? Promise.resolve(new Response('{}', { status: window.__formStatus })) : Promise.reject(new TypeError('Failed to fetch')); } return f.apply(this, arguments); };
  }, status);
  const sentForms = () => p.ev(() => window.__forms || []);
  const shownTexts = (sel) => p.ev((x) => [].filter.call(document.querySelectorAll(x), (e) => e.getClientRects().length && !e.hidden).map((e) => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean), sel);
  const rowIds = (sel) => p.ev((x) => [].filter.call(document.querySelectorAll(x), (e) => e.getClientRects().length).map((e) => Number(e.dataset.testId)), sel);
  const pickDateIn = async (scope, field, iso) => {
    await p.click(`${scope} ${T(`${field}-open`)}`); await shown(T('date-sheet'), 'date sheet');
    for (let m = await monthShown(); m !== iso.slice(0, 7); m = await monthShown()) await p.click(T(m < iso ? 'date-next' : 'date-prev'));
    await p.click(T('date-day', iso)); await gone(T('date-sheet'), 'the date sheet closed by itself');
  };
  // After "Send": the thank-you, or the problems shown (the line above the button and each one in red under its field)
  const afterSend = async (top) => {
    await p.until((d, e) => [].some.call(document.querySelectorAll(d), (x) => x.getClientRects().length) || getComputedStyle(document.querySelector(e)).display !== 'none', 'sent or refused', T('owner-done'), top);
    return { thanks: await visible(T('owner-done')) ? await text(T('owner-thanks')) : null, error: await oneText(top), problems: await shownTexts(T('owner-field-error')), sent: await sentForms() };
  };
  // Ticks or unticks a checkbox the way a person does (a tap), only when it isn't already so
  const setBox = async (sel, on) => { if ((await p.ev((x) => document.querySelector(x).checked, sel)) !== on) await p.click(sel); };
  const campOwner = {
    answerForms, sentForms,
    navLabels: () => texts(T('nav-portal')),
    async openPage() { // from anywhere, also from another part of the owner page: the menu always opens the three choices
      if (await visible(T('page-portal'))) { if (!(await visible(T('nav-portal')))) await p.click(T('nav-menu')); await p.click(T('nav-portal')); } else await go('portal');
      await shown(T('owner-home'), 'the owner page');
    },
    // The hero and the three choices: title, line, button, and the link of "Email us"
    home: () => p.ev((home, k, hd, q, ch, ti, li, btn) => ({ text: document.querySelector(home).textContent.replace(/\s+/g, ' ').trim(),
      above: [].indexOf.call(document.querySelector(hd).parentNode.children, document.querySelector(hd)), heading: document.querySelector(hd).textContent.trim(), question: document.querySelector(q).textContent.replace(/\u00a0/g, ' ').trim(), // (a non-breaking space reads as a space)
      sizes: [hd, q].map((x) => parseFloat(getComputedStyle(document.querySelector(x)).fontSize)),
      choices: [].map.call(document.querySelectorAll(ch), (e) => { var b = e.querySelector(btn); return { id: e.dataset.testId, title: e.querySelector(ti).textContent.trim(), line: e.querySelector(li).textContent.trim(), button: b.textContent.trim(), href: b.getAttribute('href'), height: Math.round(b.getBoundingClientRect().height) }; }) }),
      T('owner-home'), null, T('owner-heading'), T('owner-question'), T('owner-choice'), T('owner-choice-title'), T('owner-choice-line'), [T('owner-add-open'), T('owner-change-open'), T('owner-email-us')].join(',')),
    // Whether the hero's words and its drawing (Session 16: the mini camp scene) overlap, and whether anything is wider than the screen
    layout: () => p.ev((words, drawing) => { var h = document.querySelector(words).getBoundingClientRect(), d = document.querySelector(drawing).getBoundingClientRect();
      return { overlap: h.right > d.left && h.left < d.right && h.bottom > d.top && h.top < d.bottom, drawing: [Math.round(d.width), Math.round(d.height)], fits: document.documentElement.scrollWidth <= innerWidth }; }, T('owner-hero-text'), T('mini-scene', 'owner')),
    async copyEmail() {
      await p.ev(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } } }); });
      await start(); await p.click(T('copy-email')); const said = await message(); // Session 16: the dark message bubble, like "Saved"
      return { address: await text(T('email-address')), said, small: await text(T('copy-done')), copied: await p.ev(() => window.__copied) };
    },
    // ---- Add my camp ----
    async openAdd() { await campOwner.openPage(); await p.click(T('owner-add-open')); await shown(T('owner-add-form'), 'the Add form'); },
    // Types a camp name: the "Already listed?" box (null when not shown): its heading and the camps in it
    async typeAddName(v) { await p.fill(T('add-camp-name'), v); return (await visible(T('add-matches'))) ? { head: await text(T('add-matches-head')), ids: await rowIds(T('add-match')), rows: await shownTexts(T('add-match')) } : null; },
    async tapAddMatch(camp) { await p.click(T('add-match', camp.id)); await shown(T('change-form'), 'the Change form'); },
    // confirm: whether "I confirm I work at this camp." is ticked when sending (Session 9; ticked unless a test says otherwise)
    async sendAdd({ name, website, sender, email, confirm = true } = {}) {
      await answerForms();
      for (const [k, v] of [['add-camp-name', name], ['add-website', website], ['add-sender-name', sender], ['add-sender-email', email]]) if (v != null) await p.fill(T(k), v);
      await setBox(T('add-work-confirm'), confirm);
      await p.click(T('add-send')); return afterSend(T('add-form-error'));
    },
    // ---- Change my camp's info ----
    async openChange() { await campOwner.openPage(); await p.click(T('owner-change-open')); await shown(T('owner-change-search'), 'the camp search'); },
    // The camp search: the camps listed (ids, best first), and the "No match" line
    async search(q) { await p.fill(T('change-search'), q); return { ids: await rowIds(T('change-row')), noMatch: await oneText(T('change-nomatch')) }; },
    async noMatchAdd() { await p.click(T('change-nomatch-add')); await shown(T('owner-add-form'), 'the Add form'); },
    async choose(q, camp) { await campOwner.openChange(); await campOwner.search(q); await p.click(T('change-row', camp.id)); await shown(T('change-form'), 'the Change form'); },
    async fromCampPage(camp) { if (!(await visible(T('page-camp'))) || (await text(T('camp-name'))) !== camp.name) await openCamp(camp); await p.click(T('change-from-camp')); await shown(T('change-form'), 'the Change form'); },
    campPageLine: () => oneText(T('change-camp-line')),
    oldClaimShown: () => visible(T('claim-listing')),
    async back() { await p.click(`${T('owner-change')} ${T('owner-back')}`); },
    async switchCamp() { await p.click(T('change-camp-switch')); await shown(T('owner-change-search'), 'the camp search'); },
    // The form as pre-filled: the camp named, every field by its key, the session rows, the programs of an umbrella
    read: () => p.ev((name, fld, row, st, en, prog, now, closed, legend) => {
      var out = { camp: document.querySelector(name).textContent.trim(), fields: {}, sessions: [], programs: [].map.call(document.querySelectorAll(prog), (e) => Number(e.dataset.testId)), hoursNow: (document.querySelector(now) || {}).textContent || null, closed: document.querySelector(closed).checked };
      [].forEach.call(document.querySelectorAll(fld), (e) => { out.fields[e.dataset.testId] = e.value; });
      [].forEach.call(document.querySelectorAll(row), (r) => { out.sessions.push([r.dataset.testId, r.querySelector(st).value, r.querySelector(en).value, r.querySelector(legend).textContent]); });
      return out;
    }, T('change-camp-name'), T('change-field'), T('change-session'), T('change-session-start'), T('change-session-end'), T('change-program'), T('change-hours-now'), T('change-closed'), T('change-session-name')),
    // Session 16: hours are picked in the site's own time pop-up ('' = "No time"); every other field is typed
    set: async (fields) => { for (const [k, v] of Object.entries(fields)) { if (/^hours_/.test(k)) await pickTime(k, v); else await p.fill(T('change-field', k), v); } },
    // The time pop-up: the times it offers (HH:MM) and the one chosen; then it is closed
    async timeChoices(k) { await p.click(T('change-time', k)); await shown(T('time-sheet'), 'the time pop-up');
      const r = await p.ev((x) => ({ times: [].map.call(document.querySelectorAll(x), (b) => b.dataset.testId), chosen: ([].find.call(document.querySelectorAll(x), (b) => b.getAttribute('aria-pressed') === 'true') || {}).dataset?.testId || null }), T('time-option'));
      await p.click(T('time-close')); await gone(T('time-sheet'), 'time pop-up closed'); return r; },
    async setSession(id, { start: a, end: b }) { if (a) await pickDateIn(T('change-session', id), 'change-session-start', a); if (b) await pickDateIn(T('change-session', id), 'change-session-end', b); },
    async addSession({ start: a, end: b }) { await p.click(T('change-session-add')); const last = `${T('change-session')}:last-of-type`; if (a) await pickDateIn(last, 'change-session-start', a); if (b) await pickDateIn(last, 'change-session-end', b); },
    removeSession: (id) => p.click(`${T('change-session', id)} ${T('change-session-remove')}`),
    tickClosed: () => p.click(T('change-closed')),
    async chooseProgram(camp) { await p.click(T('change-program', camp.id)); await p.until((x, n) => document.querySelector(x).textContent.trim() === n, 'the program chosen', T('change-camp-name'), camp.name); },
    async sendChange({ name, email, phone, status = 200, confirm = true } = {}) {
      await answerForms(status);
      for (const [k, v] of [['change-sender-name', name], ['change-sender-email', email], ['change-sender-phone', phone]]) if (v != null) await p.fill(T(k), v);
      await setBox(T('change-work-confirm'), confirm);
      await p.click(T('change-send')); return afterSend(T('change-form-error'));
    },
    senderValues: async () => [await value(T('change-sender-name')), await value(T('change-sender-email'))],
    // ---- Session 14 ----
    // The thank-you screen: heading, text, "Back to <camp>" (null when not shown) and the way back to the owner page
    thanks: () => p.ev((h, t, c, home) => { var b = document.querySelector(c); return { heading: document.querySelector(h).textContent.trim(), text: document.querySelector(t).textContent.replace(/\s+/g, ' ').trim(),
      backToCamp: b && b.getClientRects().length ? b.getAttribute('aria-label') : null, home: document.querySelector(home).textContent.trim() }; }, T('owner-thanks'), T('owner-thanks-text'), T('owner-back-to-camp'), T('owner-home-link')),
    // Taps "Back to <camp>": the camp page (or provider page) shown, and its name
    async backToCamp() { await p.click(T('owner-back-to-camp')); await p.until((a, b) => [a, b].some((x) => document.querySelector(x).getClientRects().length), 'camp page', T('page-camp'), T('page-umbrella'));
      return (await visible(T('page-camp'))) ? text(T('camp-name')) : text(T('umbrella-name')); },
    async thanksHome() { await p.click(T('owner-home-link')); await shown(T('owner-home'), 'the owner page'); },
    // "I confirm I work at this camp." next to "This camp is closed or not running" (form: 'add' or 'change'): whether box and words share one
    // line, the space from the box's red outline (when shown) to the first letter, the words' size, and whether it looks like the other box
    checkLook: (form) => p.ev((box, other) => {
      var b = document.querySelector(box), l = b.closest('label'), r = b.getBoundingClientRect(), range = document.createRange(), tn = [].find.call(l.childNodes, (n) => n.nodeType === 3 && n.textContent.trim());
      range.selectNodeContents(tn); var tr = range.getClientRects()[0], cs = getComputedStyle(b), out = parseFloat(cs.outlineOffset) + parseFloat(cs.outlineWidth) * (cs.outlineStyle === 'none' ? 0 : 1);
      var look = (lab) => { var c = getComputedStyle(lab); return [c.display, c.fontSize, c.fontWeight, c.color, c.gap, c.minHeight].join(' '); };
      var o = other && document.querySelector(other);
      return { oneLine: Math.abs((tr.top + tr.bottom) / 2 - (r.top + r.bottom) / 2) <= 3, clear: Math.round((tr.left - (r.right + out)) * 10) / 10, red: cs.outlineStyle !== 'none', fontSize: parseFloat(getComputedStyle(l).fontSize),
        sameAsOther: o ? look(l) === look(o.closest('label')) : null, label: look(l), inside: tr.right <= innerWidth && r.left >= 0, fits: document.documentElement.scrollWidth <= innerWidth };
    }, T(form === 'add' ? 'add-work-confirm' : 'change-work-confirm'), form === 'add' ? null : T('change-closed')),
    // The line under a camp list when more match than are shown (null when none): the Change search or the Add box
    moreLine: (where) => oneText(T(where === 'add' ? 'add-more' : 'change-more')),
    // The Add form's email: label, placeholder, hint
    addEmail: () => p.ev((inp, hint) => { var i = document.querySelector(inp); return { label: document.querySelector('[for="' + i.id + '"]').textContent.trim(), placeholder: i.placeholder, hint: document.querySelector(hint).textContent.trim() }; }, T('add-sender-email'), T('add-email-hint')),
    typeAddWebsite: (v) => p.fill(T('add-website'), v),
    // The two short lines on the owner page: "no account" and "several locations" (with its email link)
    notes: () => p.ev((na, sev, a) => ({ noAccount: document.querySelector(na).textContent.trim(), several: document.querySelector(sev).textContent.replace(/\s+/g, ' ').trim(), link: [document.querySelector(a).textContent, document.querySelector(a).getAttribute('href')],
      noAccountSize: parseFloat(getComputedStyle(document.querySelector(na)).fontSize) }), T('owner-no-account'), T('owner-several'), T('owner-several-email')),
    // The hero question's lines (the words on each line)
    questionLines: () => p.ev((q) => { var e = document.querySelector(q), r = document.createRange(), out = [], words = [], tn = e.firstChild; var txt = tn.textContent, re = /\S+/g, m;
      while ((m = re.exec(txt))) { r.setStart(tn, m.index); r.setEnd(tn, m.index + m[0].length); words.push([m[0], Math.round(r.getBoundingClientRect().top)]); }
      words.forEach(([w, top]) => { var last = out[out.length - 1]; if (last && Math.abs(last.top - top) < 4) last.words.push(w); else out.push({ top, words: [w] }); }); return out.map((l) => l.words.join(' ')); }, T('owner-question')),
    // "I confirm I work at this camp." in each form: its words and whether it is ticked (null when the form has none)
    confirmBox: (form) => p.ev((x) => { var b = document.querySelector(x); return b ? { text: b.closest('label').textContent.replace(/\s+/g, ' ').trim(), checked: b.checked, type: b.type } : null; }, T(form === 'add' ? 'add-work-confirm' : 'change-work-confirm')),
    // The Change form's parts top to bottom: each field by its key, then 'programs' (an umbrella), 'sessions' and 'closed'
    formOrder: () => p.ev((fld, prog, sess, closed) => [].map.call(document.querySelectorAll([fld, prog, sess, closed].join(',')), (e) => e.matches(fld) ? e.dataset.testId : e.matches(prog) ? 'programs' : e.matches(sess) ? 'sessions' : 'closed'),
      T('change-field'), T('change-programs'), T('change-session-add'), T('change-closed')),
    // The Change form's City box (Session 9): types, and gives the suggestions shown (none: [])
    async typeCity(v) { await p.fill(T('change-field', 'city_state'), v); return shownTexts(T('change-city-option')); },
    async tapCity(name) { await p.click(T('change-city-option'), name); await gone(T('change-city-option'), 'the city suggestions closed'); return value(T('change-field', 'city_state')); },
    // The suggestions on this screen: each one's height, and whether the list fits inside the screen
    cityLayout: () => p.ev((x) => { var r = [].filter.call(document.querySelectorAll(x), (e) => e.getClientRects().length).map((e) => e.getBoundingClientRect());
      return { heights: r.map((b) => Math.round(b.height)), inside: r.every((b) => b.left >= 0 && b.right <= innerWidth), fits: document.documentElement.scrollWidth <= innerWidth }; }, T('change-city-option')),
    adminLoginShown: async () => visible(T('owner-email')),
  };

  // ---- motion (Session 11): only with cfg.motion ('on', or 'reduce' for the phone's "reduce motion" setting) ----
  const animsIn = (sel) => p.ev((x) => document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest(x))
    .map((a) => ({ name: a.animationName || a.transitionProperty, part: a.effect.target.getAttribute('class') || a.effect.target.tagName.toLowerCase(), state: a.playState })), sel);
  const heroSel = { home: `${T('home-view')} section svg`, owner: T('mini-scene', 'owner') }; // Session 16: the owner page's mini camp scene
  const motion = {
    // The animations in a hero drawing now: [{ name, part, state }]
    hero: (which = 'home') => animsIn(heroSel[which]),
    async openHome() { await goHome(); await p.ev(() => window.scrollTo(0, 0)); },
    openOwner: () => campOwner.openPage(),
    // Scrolls so the home hero is off screen (true when it is), or back to the top
    scrollPastHero: () => p.ev((x) => { var h = document.querySelector(x).closest('section'); window.scrollTo(0, h.getBoundingClientRect().bottom + window.scrollY + 40); return h.getBoundingClientRect().bottom < 0; }, heroSel.home),
    scrollTop: () => p.ev(() => window.scrollTo(0, 0)),
    // Waits until every animation of the home hero is in this state ('running' or 'paused')
    heroState: (state) => p.until((x, st) => { var l = document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest(x) && a.animationName !== 'pcRise'); return l.length > 0 && l.every((a) => a.playState === st); }, `hero ${state}`, heroSel.home, state),
    // Every motion rule of the site: the properties each @keyframes changes, and every transition's properties
    rules: () => p.ev(() => {
      var keyframes = {}, transitions = [], fading = [], fadeRules = [];
      (function walk(list) { [].forEach.call(list, (r) => {
        if (r.cssRules && !(r instanceof CSSKeyframesRule)) walk(r.cssRules);
        if (r instanceof CSSKeyframesRule) { var props = new Set(); [].forEach.call(r.cssRules, (k) => { for (var i = 0; i < k.style.length; i++) props.add(k.style[i]); }); keyframes[r.name] = [...props].sort(); }
        else if (r.style && r.style.transitionProperty) r.style.transitionProperty.split(',').forEach((t) => (/pc-fading/.test(r.selectorText) ? fading : transitions).push(t.trim()));
        if (r.selectorText && /pc-fading/.test(r.selectorText)) fadeRules.push(r.selectorText);
      }); })([].flatMap.call(document.styleSheets, (sh) => { try { return [...sh.cssRules]; } catch (e) { return []; } }));
      // Session 15: the colour fade while the time of day changes is kept apart (fading), with the rules it sits in
      return { keyframes, transitions: [...new Set(transitions)].sort(), fading: [...new Set(fading)].sort(), fadeRules };
    }),
    // Every address the page has asked for so far (the page itself, scripts, fonts …), without the query part
    requests: () => p.ev(() => [...new Set([location.href.split(/[?#]/)[0]].concat(performance.getEntriesByType('resource').map((e) => e.name.split(/[?#]/)[0])))].sort()),
    // The motion a sheet has as it opens: the backdrop's and the sheet's animation names (none: 'none')
    async openDateSheet() { await openDate('search-start'); return p.ev((x) => { var w = document.querySelector(x); return [getComputedStyle(w).animationName, getComputedStyle(w.firstElementChild).animationName]; }, T('date-sheet')); },
    async closeDateSheet() { await p.key('Escape'); return visible(T('date-sheet')); },   // false at once: closing is instant
    async openFiltersSheet() { await p.click(T('filters-open')); await shown(T('filters-show'), 'filters'); return p.ev((sc, x) => [getComputedStyle(document.querySelector(sc)).animationName, getComputedStyle(document.querySelector(x)).animationName], T('filters-scrim'), T('filters')); },
    // Anything moving inside the open sheets (date sheet, Filters sheet) now
    sheetAnims: () => p.ev((d, f) => document.getAnimations().filter((a) => a.effect && a.effect.target && (a.effect.target.closest(d) || a.effect.target.closest(f))).length, T('date-sheet'), T('filters')),
    // The heart of a card: taps it; then whether it is saved and the pop its white circle has
    async tapCardHeart(camp) { const sel = `${T('camp-card', camp.id)} ${T('card-heart')}`; await p.click(sel); return p.ev((x) => { var b = document.querySelector(x); return { saved: b.getAttribute('aria-pressed') === 'true', pop: getComputedStyle(b.firstElementChild).animationName }; }, sel); },
    // Now, on the page's own clock; then the cards whose fade-in started at or after that moment, or is about to (their ids)
    now: () => p.ev(() => document.timeline.currentTime),
    cardsStartedSince: (t0) => p.ev((x, t) => document.getAnimations().filter((a) => a.animationName === 'm-rise' && (a.startTime == null || a.startTime >= t) && a.effect.target.matches(x)).map((a) => Number(a.effect.target.dataset.testId)), T('camp-card'), t0),
    cardIds: () => idsOf(T('camp-card')),
    // Main-thread work (seconds) and frames drawn over `ms` milliseconds, from Chrome's own counters
    async cost(ms) { const a = await p.metrics(); await p.sleep(ms); const b = await p.metrics(); const d = (k) => +(b[k] - a[k]).toFixed(4); return { task: d('TaskDuration'), style: d('RecalcStyleDuration'), layout: d('LayoutDuration'), frames: d('Frames') }; },
  };

  // ---- camp photos (display only) ----
  const photos = {
    // Every photo address the page asked for, as a path in the bucket (e.g. camp-36/sun-thumb.webp)
    requested: () => p.photoRequests.slice(),
    // Whether the site asked the database for camp_photos at all
    tableAsked: () => p.ev(() => window.__fakeLog.some((x) => /^camp_photos\./.test(x.key))),
    // The card's photo, or null: its address, alt, how it loads, its size and place (fromTop, fromRight: from the card's own
    // top and right edges), how many pictures the card has, and the heart's white circle measured from the photo's top-right corner
    async onCard(camp) {
      await showCamps(); const sel = T('camp-card', camp.id); await p.until((x) => !!document.querySelector(x), 'card', sel);
      return p.ev((card, ph, hrt) => {
        var c = document.querySelector(card), img = c.querySelector(ph); if (!img) return null;
        var r = img.getBoundingClientRect(), cr = c.getBoundingClientRect(), cs = getComputedStyle(c), round = (v) => Math.round(v * 10) / 10;
        // the heart's white circle: its top and right edges, measured down and in from the photo's top-right corner
        var heartAt = (r) => { var h = c.querySelector(hrt).firstElementChild.getBoundingClientRect(); return { top: round(h.top - r.top), right: round(r.right - h.right), size: round(h.width) }; };
        return { src: img.getAttribute('src'), alt: img.alt, loading: img.getAttribute('loading'), size: [img.getAttribute('width'), img.getAttribute('height')], shown: [round(r.width), round(r.height)],
          fromTop: round(r.top - cr.top), fromRight: round(cr.right - r.right), padRight: parseFloat(cs.paddingRight), heart: heartAt(r), corner: getComputedStyle(img).borderRadius, fit: getComputedStyle(img).objectFit,
          pictures: [].filter.call(c.querySelectorAll('*'), (e) => e.tagName === 'IMG').length, tapOpens: document.elementFromPoint(r.left + r.width / 2, r.top + r.height - 4).closest('[data-test]').dataset.test };
      }, sel, T('card-photo'), T('card-heart'));
    },
    // Every card on the results list: its height and where each part sits inside it (top, left from the card's corner)
    async cardGeometry() {
      await showCamps();
      return p.ev((card, photo, parts) => Object.fromEntries([].map.call(document.querySelectorAll(card), (c) => {
        var cr = c.getBoundingClientRect(), out = { height: Math.round(cr.height * 10) / 10 };
        parts.forEach(([k, sel]) => { var e = c.querySelector(sel); if (e) { var r = e.getBoundingClientRect(); out[k] = [Math.round((r.top - cr.top) * 10) / 10, Math.round((r.left - cr.left) * 10) / 10]; } });
        var ph = c.querySelector(photo); if (ph) out.photoBottom = Math.round((ph.getBoundingClientRect().bottom - cr.top) * 10) / 10; // the photo's bottom edge, from the card's top
        return [c.dataset.testId, out];
      })), T('camp-card'), T('card-photo'), [['pill', T('card-type')], ['heart', T('card-heart')], ['name', T('card-name')], ['meta', T('card-meta')], ['dates', T('card-dates')], ['bar', T('summer-week-on') + ',' + T('summer-week-off')]]);
    },
    // What a card shows, in order (names of the parts and their words), to compare a card with and without a photo
    async cardParts(camp) {
      await showCamps(); const sel = T('camp-card', camp.id); await p.until((x) => !!document.querySelector(x), 'card', sel);
      return p.ev((card) => [].map.call(document.querySelector(card).querySelectorAll('[data-test]'), (e) => e.dataset.test + ': ' + e.textContent.replace(/\s+/g, ' ').trim()).filter((x) => !/^card-photo/.test(x)), sel);
    },
    // The camp page's photos: null when none; otherwise the count shown and each photo's address and alt
    gallery: () => p.ev((g, ph, cnt) => { var el = document.querySelector(g); if (!el || !el.getClientRects().length) return null; var c = document.querySelector(cnt);
      return { count: c ? c.textContent : null, photos: [].map.call(el.querySelectorAll(ph + ' img'), (i) => [i.getAttribute('src').split('/camp-photos/')[1], i.alt]) }; }, T('gallery'), T('gallery-photo'), T('gallery-count')),
    async swipeTo(i) { await p.ev((g, k) => { var row = document.querySelector(g), item = row.children[k]; row.scrollLeft = item.offsetLeft - row.firstElementChild.offsetLeft; row.dispatchEvent(new Event('scroll')); }, T('gallery'), i); await p.sleep(50); return text(T('gallery-count')); },
    async open(i) { await p.click(`${T('gallery-photo')}[data-i="${i}"]`); await shown(T('photo-viewer'), 'photo viewer'); return photos.viewer(); },
    viewer: () => p.ev((v, ph, cnt) => { var el = document.querySelector(v); if (el.hidden) return null; var img = document.querySelector(ph);
      return { photo: (img.getAttribute('src') || '').split('/camp-photos/')[1], alt: img.alt, count: document.querySelector(cnt).textContent, fit: getComputedStyle(img).objectFit, covers: el.getBoundingClientRect().width === innerWidth && el.getBoundingClientRect().height === innerHeight, focus: document.activeElement.dataset.test }; }, T('photo-viewer'), T('viewer-photo'), T('viewer-count')),
    key: (k) => p.key(k),
    next: () => p.click(T('viewer-next')),
    close: () => p.click(T('viewer-close')),
    // Which part has the keyboard focus now (its name and, for a gallery photo, its place)
    focus: () => p.ev(() => { var e = document.activeElement; return e && e.dataset.test ? e.dataset.test + (e.dataset.i != null ? ' ' + e.dataset.i : '') : null; }),
  };

  // ---- the home scene (Session 15): the camp scene behind the home hero's words ----
  const scene = {
    // Opens the site at this time of day on the visitor's clock ('12:00'), or with ?scene=… in the address
    async openAt(hhmm) { const [h, m] = hhmm.split(':').map(Number);
      await p.onNewDocument(`(function(){var D=Date,t=new D();t.setHours(${h},${m},0,0);var off=t.getTime()-D.now();function F(){return arguments.length?new (Function.prototype.bind.apply(D,[null].concat([].slice.call(arguments))))():new D(D.now()+off+(window.__clockShift||0));}F.now=function(){return D.now()+off+(window.__clockShift||0);};F.parse=D.parse;F.UTC=D.UTC;F.prototype=D.prototype;window.Date=F;})();`);
      await page.open(); await goHome(); },
    // Moves that clock forward (minutes); the page re-checks the time of day when the tab is shown again, as it does each minute
    async clockForward(min) { await p.ev((m) => { window.__clockShift = (window.__clockShift || 0) + m * 60000; document.dispatchEvent(new Event('visibilitychange')); }, min); },
    // Whether the colours are fading from one time of day to the next right now (the hero has .pc-fading for 1.3 s)
    fading: () => p.ev((hero) => document.querySelector(hero).classList.contains('pc-fading'), T('home-hero')),
    async openForced(name) { await page.open({ hash: `?scene=${name}` }); await goHome(); },
    // The scene now: which layout, its viewBox, every path's d in order, the theme and what the theme shows
    now: () => p.ev((hero, svg, birds, h1, sub, stars) => { var h = document.querySelector(hero), s = h.querySelector(svg);
      return { layout: s.dataset.testId, viewBox: s.getAttribute('viewBox'), d: [].filter.call(s.querySelectorAll('*'), (e) => e.tagName === 'path').map((e) => e.getAttribute('d')), theme: h.dataset.scene,
        stars: s.querySelector(stars).style.opacity === '1', birds: getComputedStyle(s.querySelector(birds)).display !== 'none',
        headline: getComputedStyle(h.querySelector(h1)).color, subtitle: getComputedStyle(h.querySelector(sub)).color, hidden: s.getAttribute('aria-hidden') === 'true' }; }, T('home-hero'), T('home-scene'), T('scene-birds'), T('home-headline'), T('home-subtitle'), T('scene-stars')),
    // Waits until the scene is built for this layout ('phone' or 'computer'): it is rebuilt when the screen crosses 900 px
    layoutIs: (name) => p.until((svg, n) => { var s = document.querySelector(svg); return s && s.dataset.testId === n; }, `the ${name} scene`, T('home-scene'), name),
    // The hero's words: the headline's lines, the subtitle, anything else above or around them, digits (a camp count), the old drawing
    words: () => p.ev((hero, words, h1, sub, old) => { var h = document.querySelector(hero), w = h.querySelector(words), head = h.querySelector(h1), r = document.createRange(); r.selectNodeContents(head);
      var tops = new Set([].filter.call(r.getClientRects(), (b) => b.width > 1).map((b) => Math.round(b.top)));
      return { tag: head.tagName, lines: tops.size, headline: head.innerText.split('\n').map((x) => x.trim()), subtitle: h.querySelector(sub).textContent.trim(), others: [].filter.call(w.children, (e) => e !== head && e !== h.querySelector(sub)).length,
        digits: /\d/.test(h.textContent), oldDrawing: !!document.querySelector(old) }; }, T('home-hero'), T('home-hero-text'), T('home-headline'), T('home-subtitle'), '[data-test="home-hero-drawing"]'),
    // Whether the scene reaches every edge of the hero (the picture's box and its sky, in px)
    edges: () => p.ev((hero, svg, skyRect) => { var h = document.querySelector(hero).getBoundingClientRect(), s = document.querySelector(hero).querySelector(svg), b = s.getBoundingClientRect(), sky = s.querySelector(skyRect).getBoundingClientRect();
      var near = (a, c) => Math.abs(a - c) < 0.6; return { box: near(b.left, h.left) && near(b.right, h.right) && near(b.top, h.top) && near(b.bottom, h.bottom), sky: sky.left <= h.left + 0.5 && sky.right >= h.right - 0.5 && sky.top <= h.top + 0.5 && sky.bottom >= h.bottom - 0.5 }; }, T('home-hero'), T('home-scene'), T('scene-sky')),
    // Plain sky behind the words: every point of the headline's and subtitle's text (every 2 px) tested against the shapes
    // themselves (mountain, clouds, trees, birds), over the whole drift of the clouds, sway of the trees and flight of the birds.
    // Returns what touched which words, and the birds' closest approach to the words (px)
    clearSky: () => p.ev((hero, words, mtn, cloud, trees, birds, scn) => {
      var h = document.querySelector(hero), svg = h.querySelector(scn), boxes = [];
      [].forEach.call(h.querySelector(words).children, (e) => { var r = document.createRange(); r.selectNodeContents(e); [].forEach.call(r.getClientRects(), (b) => { if (b.width > 1) boxes.push({ who: e.dataset.test, b }); }); });
      var kinds = { mountain: mtn + ' path', cloud: cloud + ' path', trees: trees + ',' + trees + ' path' }, hits = new Set(), gap = 1e9, pt = svg.createSVGPoint();
      var loops = svg.getAnimations({ subtree: true }).filter((a) => /pcCloud|pcTree|pcBirds|pcFlap/.test(a.animationName)); loops.forEach((a) => a.pause());
      for (var k = 0; k <= 56; k++) {
        loops.forEach((a) => { a.currentTime = a.effect.getComputedTiming().duration * (/pcBirds/.test(a.animationName) ? k / 56 : (2 * k / 56)); });
        Object.keys(kinds).forEach((kind) => [].forEach.call(svg.querySelectorAll(kinds[kind]), (el) => { if (!(el instanceof SVGGeometryElement)) return; var m = el.getScreenCTM().inverse();
          boxes.forEach(({ who, b }) => { for (var x = b.left; x <= b.right; x += 2) for (var y = b.top; y <= b.bottom; y += 2) { pt.x = x; pt.y = y; if (el.isPointInFill(pt.matrixTransform(m))) { hits.add(kind + ' / ' + who); return; } } }); }));
        [].forEach.call(svg.querySelectorAll(birds + ' path'), (w) => { if (!w.getClientRects().length) return; var m = w.getScreenCTM(), L = w.getTotalLength(); for (var s = 0; s <= L; s += 0.5) { var q = w.getPointAtLength(s).matrixTransform(m);
          boxes.forEach(({ who, b }) => { var d = Math.hypot(Math.max(b.left - q.x, 0, q.x - b.right), Math.max(b.top - q.y, 0, q.y - b.bottom)); if (d === 0) hits.add('birds / ' + who); gap = Math.min(gap, d); }); } });
      }
      loops.forEach((a) => a.play());
      return { hits: [...hits].sort(), birdsGap: Math.round(gap * 10) / 10, lines: boxes.length, why: hits.size ? { scrollY, layers: [].map.call(svg.querySelectorAll('[data-r]'), (g) => g.getAttribute('transform')), anims: svg.getAnimations({ subtree: true }).filter((a) => !/pcCloud|pcTree|pcBirds|pcFlap/.test(a.animationName)).map((a) => a.animationName + ':' + a.playState).filter((x, i, l) => l.indexOf(x) === i) } : null };
    }, T('home-hero'), T('home-hero-text'), T('scene-mountain'), T('scene-cloud'), T('scene-trees'), T('scene-birds'), T('home-scene')),
    // The sun's glow at several moments of its 5 s loop: its centre and the sun's centre on screen
    glowAt: (sec) => p.ev((svg, ms, glow, sun) => { var s = document.querySelector(svg), halo = s.querySelector(glow), disc = s.querySelector(sun), a = halo.getAnimations()[0]; if (a) { a.pause(); a.currentTime = ms; }
      var c = (e) => { var b = e.getBoundingClientRect(); return [Math.round((b.left + b.width / 2) * 10) / 10, Math.round((b.top + b.height / 2) * 10) / 10, Math.round(b.width * 10) / 10]; }; var out = { halo: c(halo), sun: c(disc) }; if (a) a.play(); return out; }, T('home-scene'), sec * 1000, T('scene-sun-glow'), T('scene-sun')),
    // How many layers are rising in now (the entrance)
    rising: () => p.ev((svg) => document.querySelector(svg).getAnimations({ subtree: true }).filter((a) => a.animationName === 'pcRise' && a.playState === 'running').length, T('home-scene')),
    // Waits until the entrance is over (the scene marks itself settled)
    settled: () => p.until((svg) => document.querySelector(svg).getAnimations({ subtree: true }).every((a) => a.animationName !== 'pcRise'), 'the scene settled', T('home-scene')),
    // Session 17: scrolls the page to y, waits two frames, then gives each layer of the scene (far to near): its depth number,
    // how far it sits above its place at the top (screen px) and its transform; plus the drawing's scale (screen px per unit)
    depthAt: (y) => p.ev(async (svg, v) => {
      window.scrollTo(0, v); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      var s = document.querySelector(svg), k = s.getScreenCTM().d;
      return { scrollY: window.scrollY, scale: k, layers: [].map.call(s.querySelectorAll('[data-r]'), (g) => { var m = g.transform.baseVal.consolidate();
        return { r: parseFloat(g.dataset.r), px: Math.round(-(m ? m.matrix.f : 0) * k * 10) / 10, tf: g.getAttribute('transform') }; }) };
    }, T('home-scene'), y),
    // The buddy elements' classes, and whether any style rule still names the outline buddy class
    buddyLook: () => p.ev((x) => ({ classes: [...new Set([].map.call(document.querySelectorAll(x), (e) => e.getAttribute('class')))], outlineRule: [].some.call(document.styleSheets, (sh) => { try { return [].some.call(sh.cssRules, (r) => /\.buddy(?![-\w])/.test(r.cssText)); } catch (e) { return false; } }) }), T('buddy')),
    // The picker's tiles: [{ id, label }] in order, and the selected tile's border
    pickerTiles: () => p.ev((x) => [].map.call(document.querySelectorAll(x), (e) => ({ id: e.dataset.testId, label: e.textContent.trim(), selected: e.getAttribute('aria-pressed') === 'true', border: parseFloat(getComputedStyle(e).borderTopWidth) })), T('buddy-option')),
  };

  // ---- Session 16: scenery on every page, one way to do each thing, signed-in fixes ----
  const ART = { camp: T('camp-art'), mini: T('mini-scene'), any: '[data-sc]', trees: T('footer-trees') }; // any: every scenery drawing the site places
  // A drawing inside a part of the page: its kind, every path's d in order, its size, the sun's x, hidden from screen readers,
  // and whether it is the first thing in that part (or inside the first thing)
  const artIn = (root, art) => p.ev((r, a) => { var host = document.querySelector(r), s = host && host.querySelector(a); if (!s) return null; var b = s.getBoundingClientRect(), all = [].slice.call(s.querySelectorAll('*'));
    return { id: s.dataset.testId || null, d: all.filter((e) => e.tagName === 'path').map((e) => e.getAttribute('d')), height: Math.round(b.height), width: Math.round(b.width), hidden: s.getAttribute('aria-hidden') === 'true',
      sun: all.filter((e) => e.tagName === 'circle' && e.getAttribute('fill') === '#F6C561').map((e) => Number(e.getAttribute('cx'))), first: !!host.firstElementChild && (host.firstElementChild === s || host.firstElementChild.contains(s)),
      bottom: Math.round(host.getBoundingClientRect().bottom - b.bottom), sides: [Math.round(b.left - host.getBoundingClientRect().left), Math.round(host.getBoundingClientRect().right - b.right)] }; }, root, art);
  // Which of these touch a drawn shape: words by their own letters' boxes (a chip by its whole box), shapes by each drawn group
  const boxesTouch = (art, names) => p.ev((a, n) => { var shapes = [].filter.call(document.querySelector(a).children, (c) => c.tagName !== 'defs').map((c) => c.getBoundingClientRect()).filter((r) => r.width && r.height);
    var hit = (r) => shapes.some((d) => r.right > d.left && r.left < d.right && r.bottom > d.top && r.top < d.bottom);
    return n.filter((x) => { var e = document.querySelector(x); if (!e || !e.getClientRects().length) return false; var cs = getComputedStyle(e);
      if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') return hit(e.getBoundingClientRect()); var rg = document.createRange(); rg.selectNodeContents(e); return [].some.call(rg.getClientRects(), hit); }); }, art, names);
  const scenery = {
    // The camp page (or provider page) header: its drawing, and which of title, place line and type chip touch it
    async header(where = 'camp') { const [hero, name, loc, type] = where === 'camp' ? [T('camp-hero'), T('camp-name'), T('camp-loc'), T('camp-type')] : [T('umbrella-hero'), T('umbrella-name'), T('umbrella-loc'), T('umbrella-type')];
      const art = await artIn(hero, ART.camp); const touching = await boxesTouch(`${hero} ${ART.camp}`, [name, loc, type]);
      return { ...art, touching: touching.map((x) => ({ [name]: 'title', [loc]: 'place', [type]: 'type' })[x]) }; },
    // The owner page header: its mini scene, the old label and outline drawing (gone), its background
    owner: async () => ({ art: await artIn(T('owner-hero'), ART.mini), ...(await p.ev((h) => ({ label: !!document.querySelector('[data-test="owner-kicker"]'), oldDrawing: !!document.querySelector('[data-test="owner-hero-drawing"]'), sky: getComputedStyle(document.querySelector(h)).backgroundImage }), T('owner-hero'))) }),
    // Session 18: the top of a sign-in sheet: any mini scene in it (none now), and the grab handle (phone): shown, centred, just above the title
    sheetTop: async (form) => ({ art: await artIn(T(form), ART.mini), ...(await p.ev((x, t) => { var w = document.querySelector(x), s = w.querySelector('[role="dialog"]'), g = s.firstElementChild, h = w.querySelector(t), sb = s.getBoundingClientRect(), hb = h.getBoundingClientRect(), gb = g.getBoundingClientRect();
      return { titleTop: Math.round(hb.top - sb.top), handle: g.getClientRects().length && g !== h.closest('div') ? { centred: Math.abs((gb.left + gb.right) / 2 - (sb.left + sb.right) / 2) < 1, gapToTitle: Math.round(hb.top - gb.bottom), fromTop: Math.round(gb.top - sb.top) } : null }; }, T(form), T('sheet-title'))) }),
    thanks: () => artIn(T('owner-done'), ART.mini),
    // An empty screen: any scenery drawing in it (none since Session 18) and its words
    empty: async (which) => ({ art: await artIn(T(which), ART.any), text: await p.ev((x) => document.querySelector(x).textContent.replace(/\s+/g, ' ').trim(), T(which)) }),
    footer: async () => ({ art: await artIn(T('footer'), ART.trees), ...(await p.ev((x) => { var f = document.querySelector(x), cs = getComputedStyle(f); return { bg: cs.backgroundColor, color: cs.color, text: f.textContent.replace(/\s+/g, ' ').trim(), width: Math.round(f.getBoundingClientRect().width) }; }, T('footer'))) }),
    // The 2027 sessions box: each row's date column width, where its description starts (x), the date's lines
    sessionRows: () => p.ev((x) => [].filter.call(document.querySelectorAll(x), (r) => r.getClientRects().length).map((r) => { var b = r.firstElementChild, sp = r.lastElementChild, bb = b.getBoundingClientRect();
      return { dates: b.textContent, dateWidth: Math.round(bb.width), descX: Math.round(sp.getBoundingClientRect().left), dateLines: Math.round(bb.height / parseFloat(getComputedStyle(b).lineHeight)), descAlign: getComputedStyle(sp).textAlign }; }), T('session-row')),
    // The back button showing now: name, size, place, look
    back: () => p.ev((x) => { var b = [].find.call(document.querySelectorAll(x), (e) => e.getClientRects().length); if (!b) return null; var r = b.getBoundingClientRect(), cs = getComputedStyle(b);
      return { name: b.getAttribute('aria-label'), size: [Math.round(r.width), Math.round(r.height)], left: Math.round(r.left), cls: b.className, radius: cs.borderRadius, bg: cs.backgroundColor, arrow: b.textContent.trim() === '' && b.children.length === 1 }; }, '[data-back]'),
    // The wash behind a pop-up (its test name), the Filters sheet or the menu
    // (for a pop-up, the fixed layer it sits on)
    wash: (name) => p.ev((x) => { var e = [].find.call(document.querySelectorAll(x), (y) => y.getClientRects().length); while (e && getComputedStyle(e).position !== 'fixed') e = e.parentElement; return e ? getComputedStyle(e).backgroundColor : null; }, T(name)),
    async openMenu() { await p.click(T('nav-menu')); await p.until((x) => document.querySelector(x).getClientRects().length, 'menu open', T('menu-scrim')); },
    async closeMenu() { await p.key('Escape'); await gone(T('menu-scrim'), 'menu closed'); },
    // The menu items marked as the page you're on (shown ones), with their look
    current: () => p.ev(() => [].filter.call(document.querySelectorAll('[aria-current="page"]'), (e) => e.getClientRects().length).map((e) => ({ text: e.textContent.trim(), weight: getComputedStyle(e).fontWeight, color: getComputedStyle(e).color, bg: getComputedStyle(e).backgroundColor, marker: getComputedStyle(e, '::before').backgroundColor }))),
    // Every field marked "needs fixing" now: its name and its outline
    marked: () => p.ev(() => [].filter.call(document.querySelectorAll('[aria-invalid="true"]'), (e) => e.getClientRects().length).map((e) => { var cs = getComputedStyle(e); return { field: e.dataset.testId || e.dataset.test || e.id, outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor }; })),
    heartFill: () => p.ev((x) => getComputedStyle([].find.call(document.querySelector(x).querySelectorAll('*'), (e) => e.tagName === 'svg')).fill, T('camp-heart')),
    // The calendar entries' badges: text, tint, tick, and how far from the entry's right edge
    badges: () => p.ev((e, b) => [].filter.call(document.querySelectorAll(e), (x) => x.getClientRects().length).map((x) => { var g = x.querySelector(b), r = g.getBoundingClientRect();
      return { text: g.textContent.trim(), bg: getComputedStyle(g).backgroundColor, tick: g.children.length > 0, right: Math.round(x.getBoundingClientRect().right - r.right), top: Math.round(r.top - x.getBoundingClientRect().top) }; }), T('calendar-entry'), T('entry-badge')),
    // The Change form: how a session looks (outline, background, corners, the title inside), and the phone's time boxes left (none)
    ownerSessions: () => p.ev((x, nm) => { var r = document.querySelector(x), cs = getComputedStyle(r), l = r.querySelector(nm).getBoundingClientRect(), rb = r.getBoundingClientRect();
      return { border: cs.borderTopWidth, bg: cs.backgroundColor, radius: cs.borderTopLeftRadius, titleInside: l.top >= rb.top + 4, timeBoxes: document.querySelectorAll('[type="time"]').length }; }, T('change-session'), T('change-session-name')),
    // A page's headings (Privacy, Terms) as written
    headings: (pg) => p.ev((x) => [].filter.call(document.querySelector(x).querySelectorAll('*'), (e) => /^H[1-4]$/.test(e.tagName)).map((e) => e.textContent.trim()), T(pg)),
    // The account window's title (the email): the text on each line
    async accountTitle() { await p.click(T('nav-account')); await untilOpen('account');
      const r = await p.ev((x) => { var h = document.querySelector(x), lines = {}, tw = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), all = []; while (tw.nextNode()) all.push(tw.currentNode); all.forEach((n) => { var rg = document.createRange();
        for (var i = 0; i < n.length; i++) { rg.setStart(n, i); rg.setEnd(n, i + 1); var t = Math.round(rg.getClientRects()[0].top); lines[t] = (lines[t] || '') + n.data[i]; } });
        return { lines: Object.keys(lines).sort((a, b) => a - b).map((k) => lines[k]), size: parseFloat(getComputedStyle(h).fontSize), fits: h.scrollWidth <= h.clientWidth + 1 }; }, T('account-email'));
      await p.clickAt(5, 5); await untilClosed('account'); return r; },
    // My Family's Account box: its labels
    accountBox: async () => { await go('profile'); return p.ev((x) => [].map.call(document.querySelector(x).querySelectorAll('*'), (e) => e).filter((e) => e.children.length === 2 && e.firstElementChild.tagName === 'DIV' && !e.firstElementChild.children.length).map((e) => e.firstElementChild.textContent.trim()), T('profile-account')); },
    // The Add to calendar pop-up's sessions: text, chosen, cut off; and whether the list scrolls inside
    addSessions: () => p.ev((x) => { var l = [].filter.call(document.querySelectorAll(x), (e) => e.getClientRects().length), box = l.length && l[0].parentNode;
      return { chips: l.map((e) => ({ text: e.textContent.trim(), chosen: e.getAttribute('aria-pressed') === 'true', cut: e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > box.getBoundingClientRect().right + 1 })),
        innerScroll: !!box && (box.scrollHeight > box.clientHeight + 1 || /auto|scroll/.test(getComputedStyle(box).overflowY)) }; }, T('add-session')),
    async tapSession(i) { const at = await p.ev((x, k) => { var b = [].filter.call(document.querySelectorAll(x), (e) => e.getClientRects().length)[k]; b.scrollIntoView({ block: 'center' }); var r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, T('add-session'), i); await p.clickAt(at.x, at.y); },
    searchAge: () => value(T('search-age')),
    async findFromEmptyCalendar() { await p.click(T('calendar-find')); await shown(T('home-view'), 'home'); },
    // My Calendar's child buttons: how many rows they take, and whether "+ Add child" is wholly on screen
    childButtons: () => p.ev((tab, add) => { var l = [].filter.call(document.querySelectorAll(tab + ',' + add), (e) => e.getClientRects().length), a = l.find((e) => e.matches(add)).getBoundingClientRect();
      return { rows: new Set(l.map((e) => Math.round(e.getBoundingClientRect().top))).size, addOnScreen: a.left >= 0 && a.right <= innerWidth && a.width > 40 }; }, T('child-tab'), `${T('page-calendar')} ${T('add-child')}`),
    // Animations in the new drawings now: [{ name, state, art }]
    anims: () => p.ev(() => document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest('[data-sc]')).map((a) => ({ name: a.animationName, state: a.playState, art: a.effect.target.closest('[data-sc]').dataset.sc }))),
    scrollTo: (y) => p.ev((v) => window.scrollTo(0, v), y),
    typeSignUpEmail: (v) => p.fill(T('signup-email'), v),
    escape: () => p.key('Escape'),
    // The footer treeline tiles: how many, each one's size, whether one sits in the very middle, the row covers the screen, nothing wider than the screen
    footerTiles: () => p.ev((x) => { var l = [].slice.call(document.querySelectorAll(x)), r = l.map((e) => e.getBoundingClientRect()), mid = innerWidth / 2;
      return { count: l.length, sizes: [...new Set(r.map((b) => Math.round(b.width) + 'x' + Math.round(b.height)))], centred: r.some((b) => Math.abs((b.left + b.right) / 2 - mid) < 1),
        covers: r.length > 0 && Math.min(...r.map((b) => b.left)) <= 0 && Math.max(...r.map((b) => b.right)) >= innerWidth, overlaps: r.slice(1).map((b, i) => Math.round((r[i].right - b.left) * 100) / 100), fits: document.documentElement.scrollWidth <= innerWidth }; }, T('footer-trees')),
    // My Family's Account box: the email, line by line
    accountBoxEmail: async () => { await go('profile'); return p.ev((x) => { var h = document.querySelector(x), lines = {}, tw = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), rg = document.createRange();
      while (tw.nextNode()) { var n = tw.currentNode; for (var i = 0; i < n.length; i++) { rg.setStart(n, i); rg.setEnd(n, i + 1); var t = Math.round(rg.getClientRects()[0].top); lines[t] = (lines[t] || '') + n.data[i]; } }
      return { lines: Object.keys(lines).sort((a, b) => a - b).map((k) => lines[k]), fits: h.scrollWidth <= h.parentNode.parentNode.clientWidth + 1 }; }, T('account-box-email')); },
    async openTerms() { await p.click(T('foot-terms')); await shown(T('page-terms'), 'terms page'); },
    async selectAllKids() { await go('calendar'); await p.click(T('all-kids-tab')); },
    async openProvider(id) { await showCamps(); await p.click(T('camp-card', id)); await shown(T('page-umbrella'), 'the provider page'); },
  };

  const page = {
    owner, photos, campOwner, motion, scene, scenery,
    resize: p.resize, shot: p.shot, axName: p.axName, goUrl: p.go, origin: p.origin, ev: p.ev, // ev: only for scripts outside the tests (screenshots); the test files may not use it
    sample: (id) => ROWS.find((r) => String(r.id) === String(id)),
    // buddies
    buddyChoices: () => idsOf(T('buddy-option')),
    async buddiesOn(place) { const [where, name] = BUDDY_PLACES[place]; if (where) await go(where); await shown(T(name)); return idsOf(`${T(name)} ${T('buddy')}`); },
    // which child
    chosenChild: async () => [(await p.ev((x, k) => { var e = [].find.call(document.querySelectorAll(x), (y) => y.getAttribute('aria-pressed') === 'true'); return e && e.textContent; }, T('add-child-option'))).match(/^[A-Z][a-z]+/)[0], await text(T('add-confirm-dates'))],
    async addChildFromSheet(name, age) { await p.click(T('add-form-new-child')); await untilOpen('add child'); await addChild(name, age); },
    sessionChoices: () => idsOf(T('add-session')),
    async addSession(day) { await start(); await p.click(T('add-session', day)); await p.click(T('add-confirm-dates')); await shown(T('add-registered-no')); await answerRegistered(); return (await messages()).pop(); },
    // dates
    goHome, pickDate, openDate, leaveDateSheet, clearDate, searchDates: async () => [await value(T('search-start')), await value(T('search-end'))], filterDates: async () => [await value(T('filter-start')), await value(T('filter-end'))],
    dateSheet: () => p.ev((m, d, pr, x) => { var r = document.querySelector(x).firstElementChild.getBoundingClientRect(); return { month: document.querySelector(m).dataset.testId, disabled: [].filter.call(document.querySelectorAll(d), (e) => e.disabled).map((e) => e.dataset.testId), backAllowed: !document.querySelector(pr).disabled, left: r.left, right: r.right, top: r.top, bottom: r.bottom, pageWidth: document.documentElement.scrollWidth }; }, T('date-month'), T('date-day'), T('date-prev'), T('date-sheet')),
    // cards
    async card(camp, provider) {
      await showCamps(); let sel = T('camp-card', camp.id);
      if (provider) { await p.click(T('camp-card', provider.id)); await shown(T('page-umbrella')); sel = T('program', camp.id); }
      await p.until((x) => !!document.querySelector(x), 'card', sel);
      const get = (n) => oneText(`${sel} ${T(n)}`);
      const on = await idsOf(`${sel} ${T('summer-week-on')}`), off = await idsOf(`${sel} ${T('summer-week-off')}`);
      const out = { dates: await get('card-dates'), meta: await get('card-meta'), reg: await get('card-reg'), multi: await get('card-multi'), updated: await get('card-updated'), on, weeks: [...on, ...off].sort(), months: await texts(`${sel} ${T('summer-month')}`) };
      if (provider) await go('search');
      return out;
    },
    allCardTexts: async () => { await showCamps(); return texts(T('camp-card')); },
    async campPage() { const g = (n) => oneText(`${T('page-camp')} ${T(n)}`); return { ages: await g('camp-ages'), hours: await g('camp-hours'), season: await g('season-dates'), gaps: await g('season-gaps'), more: await g('season-more'), checked: await g('dates-checked'), sessions: await texts(T('session-row')) }; },
    homeIds: () => idsOf(T('home-card')), seeAll: () => p.click(T('see-all')),
    // search and filters
    async search({ city = '', age = 'Any', start: a, end: b }) { await goHome(); await p.fill(T('search-city'), city); await p.fill(T('search-age'), age); await clearDate('search-start'); await clearDate('search-end'); if (a) await pickDate('search-start', a); if (b) await pickDate('search-end', b); await p.click(T('search-submit')); await shown(T('results-view'), 'results'); },
    resultIds: async () => (await idsOf(T('camp-card'))),
    // A date search: the camps on those dates, and below the heading the ones without 2027 dates
    async resultGroups() { const all = await idsOf(T('camp-card')), undated = await idsOf(`${T('camp-card')}[data-test-group="undated"]`); return { dated: all.filter((x) => !undated.includes(x)), undated, heading: await oneText(T('undated-head')), none: await oneText(T('no-dated-results')) }; },
    moreButton: () => oneText(T('results-more')),
    // Taps "Show more camps"; returns where the page was scrolled before and after
    async showMore() { const before = await p.ev((x) => { var b = document.querySelector(x); b.scrollIntoView({ block: 'center' }); return window.scrollY; }, T('results-more')); const n = (await idsOf(T('camp-card'))).length; await p.click(T('results-more')); await p.until((x, k) => document.querySelectorAll(x).length > k, 'more camps', T('camp-card'), n); return [before, await p.ev(() => window.scrollY)]; },
    resultCount: async () => Number((await text(T('results-count'))).match(/^\d+/)[0]), noResults: () => oneText(T('no-results')),
    openResult: async (camp) => { await p.click(T('camp-card', camp.id)); await shown(T('page-camp')); },
    async filters({ type, city, name, meals, overnight }) { await openFilters(); if (type) await p.click(T('filter-type', type)); if (city) { if (!(await visible(T('filter-location', city)))) await p.click(T('more-locations')); await p.click(T('filter-location', city)); } if (name) await p.fill(T('filter-name'), name); if (meals) await p.click(T('filter-meals')); if (overnight) await p.click(T('filter-overnight')); await closeFilters(); },
    async clearFilters() { await openFilters(); await p.click(T('filters-clear')); await closeFilters(); },
    // Session 10: the Filters button and the "Filters" heading. name = what a screen reader says (aria-label, else the text
    // without anything hidden); icons = the drawings in it hidden from screen readers; same = both drawings are the same one
    filterLook: () => p.ev((btn, head, ico, count) => {
      var say = (e) => { if (e.getAttribute('aria-label')) return e.getAttribute('aria-label'); var c = e.cloneNode(true); [].forEach.call(c.querySelectorAll('[aria-hidden="true"],[hidden]'), (x) => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
      var b = document.querySelector(btn), h = document.querySelector(head), bi = b.querySelectorAll(ico), hi = h.querySelectorAll(ico), r = b.getBoundingClientRect(), n = document.querySelector(count);
      var hid = (l) => [].filter.call(l, (e) => e.tagName.toLowerCase() === 'svg' && e.getAttribute('aria-hidden') === 'true').length;
      return { button: { name: say(b), icons: hid(bi), first: b.firstElementChild === bi[0], iconSize: bi[0] ? Math.round(bi[0].getBoundingClientRect().width) : 0, iconColor: bi[0] ? getComputedStyle(bi[0]).stroke : '', color: getComputedStyle(b).color, height: Math.round(r.height), inside: r.left >= 0 && r.right <= innerWidth },
        heading: { name: say(h), icons: hid(hi), first: h.firstElementChild === hi[0] }, same: !!(bi[0] && hi[0]) && bi[0].innerHTML === hi[0].innerHTML,
        count: { shown: n.getClientRects().length > 0, text: n.textContent.trim(), height: Math.round(n.getBoundingClientRect().height), width: Math.round(n.getBoundingClientRect().width) }, fits: document.documentElement.scrollWidth <= innerWidth };
    }, T('filters-open'), '#filters-title', T('filter-icon'), T('filter-count')),
    // Session 19: the "2027 dates posted" switch (in the phone's Filters sheet, or the side panel on a computer).
    // Sets it on or off; returns the sheet's "Show N camps" button text (null on a computer, where there is none)
    async datesPosted(on) {
      const sheet = await visible(T('filters-open')); if (sheet) await openFilters();
      if ((await p.ev((x) => document.querySelector(x).checked, T('filter-dates-posted'))) !== on) await p.click(T('filter-dates-posted'));
      const show = sheet ? await text(T('filters-show')) : null; if (sheet) await closeFilters(); return show;
    },
    // How the switch looks and what a screen reader hears; leaves the Filters sheet as it found it
    async datesPostedLook() {
      const sheet = await visible(T('filters-open')); if (sheet) await openFilters();
      const out = await p.ev((row, sw, label, help) => {
        var r = document.querySelector(row), s = document.querySelector(sw), l = document.querySelector(label), h = document.querySelector(help), rb = r.getBoundingClientRect(), sb = s.getBoundingClientRect();
        var lf = getComputedStyle(l);
        return { role: s.getAttribute('role'), type: s.type, on: s.checked,
          name: s.getAttribute('aria-labelledby') === l.id ? l.textContent.trim() : null, help: s.getAttribute('aria-describedby') === h.id ? h.textContent.trim() : null,
          rowHeight: Math.round(rb.height), inside: rb.left >= 0 && rb.right <= innerWidth && sb.right <= rb.right + 0.5, switchSize: [Math.round(sb.width), Math.round(sb.height)],
          track: getComputedStyle(s).backgroundColor, labelBold: Number(lf.fontWeight) >= 700, helpLighter: Number(getComputedStyle(h).fontWeight) < Number(lf.fontWeight), pageWidth: document.documentElement.scrollWidth };
      }, T('filter-dates-posted-row'), T('filter-dates-posted'), T('filter-dates-posted-label'), T('filter-dates-posted-help'));
      if (sheet) await closeFilters(); return out;
    },
    countLine: () => text(T('results-count')),
    // Session 38: the Nearby switch (in the Filters panel; on or off), the city box's suggestions for what is typed, every city
    // chip (also those behind "+ N more"), the camp page's "Last summer (2026)" lines, a provider page's ages, the date sheet's
    // back arrow
    async nearby(on) { await openFilters(); if ((await p.ev((x) => document.querySelector(x).checked, T('filter-nearby'))) !== on) await p.click(T('filter-nearby')); await closeFilters(); },
    async cityOptions(typed) { await goHome(); await p.fill(T('search-city'), typed); return shownTexts(T('city-option')); },
    locationChips: () => p.ev((x) => [].map.call(document.querySelectorAll(x), (e) => e.dataset.testId), T('filter-location')),
    async lastSummerLines() { return { hours: await oneText(T('camp-hours-last')), care: await oneText(T('camp-care-last')), meals: await oneText(T('camp-meals-last')) }; },
    async providerAges(camp) { await showCamps(); await p.click(T('camp-card', camp.id)); await shown(T('page-umbrella')); return oneText(T('umbrella-ages')); },
    // Session 45: the Location chips. look: the highlighted ones (in order), those of them in view without "+ more" or scrolling the
    // chips' own box, every chip on show, the checkbox, the city box. tap: chips by name, one after the other
    cityChips: {
      async inPanel(fn) { const sheet = (await visible(T('filters-open'))) && !(await visible(T('filters-show'))); if (sheet) await openFilters(); const out = await fn(); if (sheet) await closeFilters(); return out; },
      look() { return this.inPanel(() => p.ev((x, near, box, more) => {
        var name = (e) => e.dataset.testId.replace(/, WA$/, ''), all = [].slice.call(document.querySelectorAll(x)), on = all.filter((e) => e.classList.contains('selected')), b = document.querySelector('[id="location-filter-chips"]'); b.scrollTop = 0; var r = b.getBoundingClientRect();
        return { on: on.map(name), inView: on.filter((e) => { var q = e.getBoundingClientRect(); return q.height > 0 && q.top >= r.top - 0.5 && q.bottom <= r.bottom + 0.5; }).map(name), shown: all.filter((e) => e.getClientRects().length).map(name),
          pressed: all.filter((e) => e.getAttribute('aria-pressed') === 'true').map(name), moreInView: [].some.call(document.querySelectorAll(more), (e) => { var q = e.getBoundingClientRect(); return q.height > 0 && q.bottom <= r.bottom + 0.5; }), near: document.querySelector(near).checked, box: document.querySelector(box).value, fits: document.documentElement.scrollWidth <= innerWidth };
      }, T('filter-location'), T('filter-nearby'), T('search-city'), T('more-locations'))); },
      tap(...names) { return this.inPanel(async () => { for (const n of names) { const c = T('filter-location', `${n}, WA`); if (!(await visible(c))) await p.click(T('more-locations')); await p.click(c); } }); },
      near(on) { return this.inPanel(async () => { if ((await p.ev((x) => document.querySelector(x).checked, T('filter-nearby'))) !== on) await p.click(T('filter-nearby')); }); },
      more: () => p.click(T('more-locations')), loaded: () => still(),   // the camps are here; no tap, no other screen
    },
    // Session 45: a search as a parent makes it: the city, and the checkbox under it; then only the button again; the box's ✕
    async searchNear(city, near = true) { await goHome(); await p.fill(T('search-city'), city); if ((await p.ev((x) => document.querySelector(x).checked, T('search-nearby'))) !== near) await p.click(T('search-nearby')); await p.click(T('search-submit')); await shown(T('results-view'), 'results'); },
    async searchAgain({ age } = {}) { await goHome(); if (age) await p.fill(T('search-age'), age); await p.click(T('search-submit')); await shown(T('results-view'), 'results'); },
    datePrev: () => p.click(T('date-prev')), openFilters: () => openFilters(),
    datesPostedOff: () => p.click(T('dates-posted-off')),
    filterTags: () => texts(T('filter-tag')), filterCount: () => text(T('filter-count')), removeTag: (label) => p.click(T('filter-tag', label)), summaryPill: () => p.ev((x) => [].map.call(document.querySelectorAll(x + ' > :not(.sr)'), (e) => e.textContent.replace(/\u00a0/g, ' ')).join('|'), T('search-summary')), // Session 39: "Any age" is kept together with a no-break space
    // calendar
    showAllKids, summary: async () => ({ line: await text(T('summary-line')), on: await idsOf(`${T('summary')} ${T('summer-week-on')}`) }),
    allKidsCards: () => p.ev((c, k) => [].map.call(document.querySelectorAll(c), (e) => [].map.call(e.querySelectorAll(k), (x) => x.dataset.testId)), T('calendar-entry'), T('kid')),
    kidGaps: () => p.ev((c, k) => [].map.call(document.querySelectorAll(c), (e) => [].map.call(e.querySelectorAll(k), (x) => x.dataset.testId)), T('kids-gap'), T('kid')),
    async openSharedEntry(child) { await p.click(T('calendar-entry')); await shown(T('choose-entry')); await clickNamed(T('choose-entry-kid'), child); await untilOpen('entry'); },
    async changeEntry(child, camp, from, { start: a, end: b, note, registered }) { await openEntry(child, camp, from); await pickDate('popup-start', a); await pickDate('popup-end', b); await p.fill(T('popup-note'), note); await p.click(T(registered ? 'popup-registered-yes' : 'popup-registered-no')); await start(); await p.click(T('popup-save')); const m = await message(); await untilClosed('entry'); return m; },
    // Session 20: every empty week is its own dotted box ({ Monday: its words }); "Find camps" in one week returns the searched dates
    openWeeks: () => p.ev((x) => Object.fromEntries([].map.call(document.querySelectorAll(x), (e) => [e.dataset.testId, [].map.call(e.children, (c) => c.textContent.trim()).join(' | ')])), T('calendar-open-week')),   // 'Open week | Find camps'
    async findCampInGap(i) { const l = await p.ev((x) => [].map.call(document.querySelectorAll(x), (e) => e.dataset.testId), T('calendar-open-week')); assert.ok(l.length > i); return this.findCampInWeek(l[i]); },   // the i-th empty week
    async findCampInWeek(monday) { await p.click(T('calendar-open-week', monday)); await shown(T('results-view')); return [await value(T('search-start')), await value(T('search-end'))]; },
    async savedCamps() { await go('calendar'); await p.click(T('saved-tab')); return texts(`${T('saved-list')} ${T('card-name')}`); }, savedTab: () => text(T('saved-tab')),
    async unsave(camp) { await p.click(`${T('saved-card', camp.id)} ${T('card-heart')}`); await gone(T('saved-card', camp.id)); },
    // the whole look: goes to a page or window
    async visit(place) {
      for (const [x, close] of [['entry-popup', 'popup-close'], ['child-form', 'child-cancel'], ['signup-form', 'signup-cancel'], ['filters-show', 'filters-show']]) if (await visible(T(x))) { await p.click(T(close)); await gone(T(x)); }
      const at = { home: goHome, results: showCamps, filters: async () => { await showCamps(); await openFilters(); }, camp: () => openCamp(SAMPLE.stem), provider: async () => { await showCamps(); await p.click(T('camp-card', CAMP.umbrella.id)); await shown(T('page-umbrella')); }, calendar: () => selectChild('Maya'), 'all kids': showAllKids, entry: () => openEntry('Maya', CAMP.steve, '2027-07-05'), family: () => go('profile'), 'add child': async () => { await go('calendar'); await p.click(`${T('page-calendar')} ${T('add-child')}`); await untilOpen('add child'); }, saved: async () => { await go('calendar'); await p.click(T('saved-tab')); }, portal: () => go('portal'), privacy: async () => { await p.click(T('foot-privacy')); await shown(T('page-privacy')); }, 'sign up': async () => { await logOut(); await openSignUp(); } }[place];
      const signedIn = await page.signedIn();
      if (place === 'sign up' && !signedIn) await openSignUp(); else { if (place !== 'sign up' && !signedIn) { await logIn(); await message(/Welcome back/); } await at(); }
    },
    screen: () => p.ev(() => ({ width: document.documentElement.scrollWidth, text: document.body.innerText.replace(/\s+/g, ' ') })),
    access: p.access,
    // set-up and database
    forgetDatabase: () => p.ev(() => localStorage.removeItem('__fake_db')), // the next page load starts the fake database again (Session 27)
    cfg: p.cfg, stored: p.stored, accounts: p.accounts, changeStored: p.changeStored, sleep: p.sleep,
    async open({ ready = true, hash = '' } = {}) { mark = 0; if (hash) await p.go(`${p.origin}/blank`); await p.go(`${p.origin}/${hash}`); if (ready) await page.campsReady(); },
    // Session 39a: until the signed-in family (children and calendar) is read; a tap before that says "still loading", as it should
    familyLoaded: () => p.until(() => familyStatus() === 'ready', 'the family loaded'),
    async campsReady() {   // the home page shows camps, and "Browse all" leads to all of them
      await p.until((h, b, r) => [].some.call(document.querySelectorAll(h), (e) => e.getClientRects().length) ? !!document.querySelector(b) : !!document.querySelector(r), 'camps loaded', T('home-view'), T('browse-all'), T('camp-card'));
      if (await visible(T('home-view'))) await p.click(T('browse-all'));
      await p.until((x, id) => document.querySelectorAll(x).length > 5 && !!document.querySelector(id), 'camps shown', T('camp-card'), T('camp-card', CAMP.steve.id));
    },
    // A visitor coming back: the site's own address opens again (Session 22: a real refresh keeps the screen it is on; that is refresh() below)
    async reload(o) { mark = 0; await p.go(`${p.origin}/blank`); await p.go(`${p.origin}/`); if (o?.ready !== false) await page.campsReady(); },
    finish: p.finish,
    // Stores an entry as another tab of the same parent would (this page is not told)
    storeEntryElsewhere: (camp, dates) => p.ev(async (c, d) => { var u = JSON.parse(localStorage.getItem('__fake_session')).user.id, k = JSON.parse(localStorage.getItem('__fake_db')).tables.user_children[0].id, r = await window.supabase.createClient().from('user_schedules').insert({ user_id: u, child_id: k, camp_supabase_id: c, custom_dates: d }); if (r.error) throw new Error(r.error.message); }, camp.id, dates),
    // account
    openSignUp, openLogIn, signUp, logIn, logOut, navName: () => text(T('nav-account')),
    // Session 16: signed in, the header's round badge: its letter and its name
    navBadge: () => p.ev((x) => { var b = document.querySelector(x); return { initial: b.textContent.trim(), name: b.getAttribute('aria-label') }; }, T('nav-account')),
    signUpAgain: () => p.click(T('signup-submit')), signUpError: async () => (await visible(T('signup-error')) ? text(T('signup-error')) : ''),
    untilSignUpError: (re) => p.until((x, src) => { var e = document.querySelector(x); return e && e.getClientRects().length && new RegExp(src, 'i').test(e.textContent); }, `sign-up message ${re}`, T('signup-error'), re.source),
    untilLogInError: () => shown(T('login-error'), 'log-in message'),
    logInError: () => text(T('login-error')),
    async openPrivacy() { await p.click(T('foot-privacy')); await shown(T('page-privacy'), 'privacy page'); },
    // Session 12: the sign-in windows. Each one's ✕ (its name) and the names of all its buttons (soft exits like "Cancel" or "Maybe later" included).
    signin: {
      async windows() {
        const look = (form, close) => p.ev((f, c) => { var w = document.querySelector(f), x = w.querySelector(c); return { close: x && x.getAttribute('aria-label'), buttons: [].map.call(w.querySelectorAll('[type="button"]'), (b) => b.getAttribute('aria-label') || b.textContent.trim()) }; }, T(form), T(close));
        const out = {};
        await openSignUp(); out.signUp = await look('signup-form', 'signup-close');
        await p.click(T('signup-login-link')); await untilOpen('log in'); out.logIn = await look('login-form', 'login-close');
        await p.click(T('login-forgot')); await shown(T('forgot-form'), 'reset window'); out.reset = await look('forgot-form', 'forgot-close');
        await p.click(T('forgot-close')); await gone(T('forgot-form'));
        return out;
      },
      async openReset() { await openLogIn(); await p.click(T('login-forgot')); await shown(T('forgot-form'), 'reset window'); },
      // Asks for a reset link; returns what the window then shows: its title, words, buttons and any message, and the addresses the service was asked to send to
      async sendReset(email, { fails = false } = {}) {
        await p.fill(T('forgot-email'), email); await p.click(T('forgot-submit'));
        if (fails) await shown(T('forgot-error'), 'reset message'); else await shown(T('forgot-done'), 'Done');
        return page.signin.resetWindow();
      },
      // field: the email box is there
      resetWindow: () => p.ev((f, e, d, title, body, inp) => { var w = document.querySelector(f); if (!w) return null; var err = w.querySelector(e);
        return { title: w.querySelector(title).textContent.trim(), sub: (w.querySelector(title).nextElementSibling || { textContent: '' }).textContent.trim(), text: w.querySelector(body).innerText.replace(/\s+/g, ' ').trim(), buttons: [].map.call(w.querySelectorAll('[type="button"]'), (b) => b.getAttribute('aria-label') || b.textContent.trim()),
          field: !!w.querySelector(inp), error: err && err.getClientRects().length ? err.textContent : null, focus: document.activeElement === w.querySelector(d), sentTo: window.__fakeResets || [] }; }, T('forgot-form'), T('forgot-error'), T('forgot-done'), T('sheet-title'), T('sheet-body'), T('forgot-email')),
      async done() { await p.click(T('forgot-done')); await gone(T('forgot-form')); },
      async closeReset() { await p.click(T('forgot-close')); await gone(T('forgot-form')); },
      // The page as opened from the reset link (the fake signs in that address and says PASSWORD_RECOVERY)
      // (cfg: the test's own settings, kept: p.cfg replaces them)
      async openResetLink(email, cfg = {}) { await p.cfg({ ...cfg, recovery: email }); mark = 0; await p.go(`${p.origin}/blank`); await p.go(`${p.origin}/#access_token=x&refresh_token=y&type=recovery`); await shown(T('new-password-form'), 'new password window'); },
      newPasswordWindow: () => p.ev((f, e, title) => { var w = document.querySelector(f); if (!w) return null; var err = w.querySelector(e); return { title: w.querySelector(title).textContent.trim(), buttons: [].map.call(w.querySelectorAll('[type="button"]'), (b) => b.getAttribute('aria-label') || b.textContent.trim()), error: err && err.getClientRects().length ? err.textContent : null }; }, T('new-password-form'), T('new-password-error'), T('sheet-title')),
      async saveNewPassword(pass, { fails = false, confirm = pass } = {}) { // confirm: what is typed in "Confirm new password"
        await start(); await p.fill(T('new-password'), pass); await p.fill(T('new-password-confirm'), confirm); await p.click(T('new-password-submit'));
        if (fails) { await p.until((b, e) => !document.querySelector(b).disabled && document.querySelector(e).getClientRects().length > 0, 'new password message', T('new-password-submit'), T('new-password-error')); return page.signin.newPasswordWindow(); }
        await gone(T('new-password-form')); return message();
      },
    },
    signUpTerms: () => p.ev((x, links) => { var e = document.querySelector(x); return { text: e.textContent.replace(/\s+/g, ' ').trim(), links: links.map((x) => e.querySelector(x)).map((a) => [a.textContent, a.getAttribute('href'), a.target, a.rel]) }; }, T('signup-terms'), [T('terms-link'), T('privacy-link')]),
    async accountTexts() { await go('profile'); const box = await text(T('profile-account')); await p.click(T('nav-account')); await untilOpen('account'); const panel = await text(T('account-panel')); await p.clickAt(5, 5); await untilClosed('account'); return [box, panel]; },
    // Session 16: "Clear My Data" asks in our own pop-up; this answers "Clear my data"
    async clearData() { await go('profile'); await start(); await p.click(T('clear-data')); await shown(T('clear-data-yes'), 'the question'); const asked = await text(T('clear-data-ask')); await p.click(T('clear-data-yes')); await message(); return asked; },
    // Session 16: "Clear My Data", then "Cancel": the question closes, nothing else happens
    async clearDataCancel() { await go('profile'); await p.click(T('clear-data')); await shown(T('clear-data-cancel'), 'the question'); await p.click(T('clear-data-cancel')); await gone(T('clear-data-ask'), 'the question closed'); },
    dialogs: () => p.dialogs.slice(),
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
    // Session 18: a child needs a name and an age. Types what is given into the add (or edit) form, taps "Add"/"Save", and reads the form:
    // still open, the fields with the red outline (and their outline), the field with the focus, the message, and where the message sits
    async tryChild({ name, age, edit = false } = {}) {
      const f = CHILD_FIELDS[edit ? 'edit' : 'add'];
      await p.sleep(80); // a person is never faster than the form putting the focus in its first field
      await start(); if (name != null) await p.fill(T(f.name), name); if (age != null) await p.fill(T(f.age), age); await p.click(T(f.save)); await p.sleep(150);
      return { open: await isOpen(f.form), ...(await childFormNow(edit)) };
    },
    childFormNow: (edit = false) => childFormNow(edit),
    ageShown: (edit = false) => value(T(CHILD_FIELDS[edit ? 'edit' : 'add'].age)),
    async chooseAge(age, edit = false) { await p.fill(T(CHILD_FIELDS[edit ? 'edit' : 'add'].age), age); },
    async typeChildName(name, edit = false) { await p.fill(T(CHILD_FIELDS[edit ? 'edit' : 'add'].name), name); },
    // camps and adding them
    openCamp, openProgram, heart, tapHeart, addButton: () => text(T('add-to-calendar')), untilAddButton: (re) => p.until((x, src) => new RegExp(src).test(document.querySelector(x).textContent), `button ${re}`, T('add-to-calendar'), re.source),
    tapAddToCalendar, chooseChild, chooseDates, answerRegistered, asksRegistered, addToCalendar, addSessionNumber, childOptions, addFormText: () => text(T('add-form')),
    campName: () => text(T('camp-name')),
    // "How to contact this camp": the page it opens, and its "Add to My Calendar"
    async contactPage() { await p.click(T('contact-camp')); await shown(T('page-register')); return { text: await text(T('page-register')), link: await p.ev((x) => { var a = document.querySelector(x); return a && [a.textContent, a.getAttribute('href'), a.target, a.rel, getComputedStyle(a).fontWeight, getComputedStyle(a).textDecorationLine]; }, T('contact-website')) }; },
    contactAddToCalendar: () => p.click(T('contact-add-to-calendar')), async backFromCamp() { await p.click(T('camp-back')); }, umbrellaName: () => text(T('umbrella-name')),
    // calendar
    readCalendar, calendarIs, editDates, saveNote, markRegistered, removeEntry, openEntry, closeEntry,
    noteField: async () => ({ text: await value(T('popup-note')), canSave: await visible(T('popup-save')) }), saveNoteAgain: async () => { await start(); await p.click(T('popup-save')); return message(); },
    // Session 21: each calendar card's top row: the overlap mark (words, screen-reader name, picture) and the badge, measured from the card's corners
    cardTops: () => p.ev((en, nm, ov, bd, kd) => [].filter.call(document.querySelectorAll(en), (x) => x.getClientRects().length).map((x) => {
      var c = x.getBoundingClientRect(), o = x.querySelector(ov), b = x.querySelector(bd).getBoundingClientRect(), k = x.querySelector(kd), mid = (r) => (r.top + r.bottom) / 2, or = o && o.getBoundingClientRect();
      return { camp: x.querySelector(nm).textContent.trim(), badgeRight: Math.round(c.right - b.right), badgeTop: Math.round(b.top - c.top),
        overlap: o ? { text: o.textContent.trim(), label: o.getAttribute('aria-label'), role: o.getAttribute('role'), icon: [].some.call(o.children, (e) => e.tagName.toLowerCase() === 'svg'),
          left: Math.round(or.left - c.left), sameRow: Math.abs(mid(or) - mid(b)) <= 4, gapToBadge: Math.round(b.left - or.right) } : null,
        kids: k ? { names: [].map.call(k.children, (e) => e.dataset.testId), left: Math.round(k.getBoundingClientRect().left - c.left) } : null }; }),
      T('calendar-entry'), T('entry-name'), T('entry-overlap'), T('entry-badge'), T('entry-kids')),
    viewCamp: () => p.click(T('popup-view-camp')), overlapNote: () => visible(T('overlap-note')), calendarText: () => text(T('page-calendar')),
    // The whole summer: since Session 20 every week is always shown (nothing to open); waits for the week list
    async showFullSummer() { await shown(T('calendar-week'), 'the week list'); },
    // Session 20: the "registered?" question of the add-camp sheet (open on that step): its words, look, and the buttons it labels
    // (Session 44: also the line under the question, and how each button looks)
    registeredQuestion: () => p.ev((q, no, yes) => { var e = document.querySelector(q), cs = getComputedStyle(e), n = document.querySelector(no);
      var look = (b) => { var c = getComputedStyle(b); return { bg: c.backgroundColor, color: c.color, border: `${c.borderTopWidth} ${c.borderTopStyle} ${c.borderTopColor}` }; };
      return { text: e.textContent.trim(), size: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), color: cs.color, labelsButtons: n.parentElement.getAttribute('aria-labelledby') === e.id, buttons: [n.textContent.trim(), document.querySelector(yes).textContent.trim()],
        line: e.nextElementSibling.textContent.trim(), looks: [look(n), look(document.querySelector(yes))] }; }, T('add-registered-q'), T('add-registered-no'), T('add-registered-yes')),
    // Session 20: the entry sheet's buttons, top to bottom (open sheet): how each looks and where it sits
    entryButtons: () => p.ev((sheet, list) => { var box = document.querySelector(sheet).getBoundingClientRect(); return list.map(([name, sel]) => { var e = document.querySelector(sel), cs = getComputedStyle(e), r = e.getBoundingClientRect();
      return { name, tag: e.tagName, text: e.textContent.trim(), bg: cs.backgroundColor, color: cs.color, border: parseFloat(cs.borderTopWidth), underline: cs.textDecorationLine.includes('underline'), size: parseFloat(cs.fontSize), height: Math.round(r.height), top: Math.round(r.top), inside: r.left >= box.left - 0.5 && r.right <= box.right + 0.5 && r.right <= innerWidth }; }); },
      T('entry-popup'), [['save', T('popup-save')], ['view', T('popup-view-camp')], ['remove', T('popup-remove')], ['ics', T('popup-ics')]]),
    weeks: async () => (await texts(T('week-label'))).filter(Boolean).map(monday),
    weekOf: (camp) => p.ev((wk, en, nm, lb, n) => { var e = [].find.call(document.querySelectorAll(en), (x) => x.querySelector(nm).textContent.trim() === n); return e && e.closest(wk).querySelector(lb).textContent.trim().split('–')[0]; }, T('calendar-week'), T('calendar-entry'), T('entry-name'), T('week-label'), camp.name),
    async findCampInFirstOpenWeek() { await p.click(T('calendar-open-week')); await shown(T('page-search')); return [await value(T('search-start')), await value(T('search-end'))]; },
    // ---- Session 23: usability fixes ----
    // The age warning in the "add to calendar" window (null when there is none)
    ageWarning: async () => (await shownTexts(`${T('add-age-warning')}, ${T('add-session-age-warning')}`)).join(' / ') || null,
    // ---- Session 25 ----
    // Where the warning sits (top to bottom): the parts of the window on show, in order
    ageWarningOrder: () => p.ev((list) => list.map(([n, x]) => [n, document.querySelector(x)]).filter(([, e]) => e && e.getClientRects().length).sort((a, b) => a[1].getBoundingClientRect().top - b[1].getBoundingClientRect().top).map(([n]) => n),
      [['children', T('add-child-option')], ['warning', `${T('add-age-warning')}:not([hidden])`], ['warning', `${T('add-session-age-warning')}:not([hidden])`], ['sessions', T('add-session')], ['dates', T(`${'add-start'}-open`)], ['button', T('add-confirm-dates')]]),
    footerCopyright: () => text(T('foot-copyright')),
    // The "Last updated" line of Privacy or Terms: its words and look (the page must be open)
    updatedLine: (name) => p.ev((pg) => { var e = [].filter.call(document.querySelectorAll(pg + ' *'), (x) => !x.children.length && /^Last updated/.test(x.textContent))[0], cs = getComputedStyle(e); return { text: e.textContent, look: [cs.fontSize, cs.fontWeight, cs.color, cs.fontFamily] }; }, T(`page-${name}`)),
    privacyLinks: () => p.ev((x) => [].map.call(document.querySelectorAll(x + ' a'), (a) => [a.getAttribute('href'), a.textContent]).filter((a) => /popcamps\.one\/#/.test(a.join())), T('page-privacy')),
    async linkWindowOwner() { await p.click(T('forgot-owner-link')); await gone(T('forgot-form')); await shown(T('owner-email'), 'the owner login'); },
    async closeNewPassword(how = 'x') { await start(); if (how === 'outside') await p.clickAt(5, 5); else await p.click(T('new-password-close')); await gone(T('new-password-form')); await p.until(() => !localStorage.getItem('__fake_session'), 'the sign-in forgotten'); },
    newPasswordError: () => oneText(T('new-password-error')), async typeNewPassword(v) { await p.fill(T('new-password'), v); },
    async typeLogInPassword(v) { await p.fill(T('login-password'), v); }, logInErrorShown: () => visible(T('login-error')), resetErrorShown: () => visible(T('forgot-error')), async typeResetEmail(v) { await p.fill(T('forgot-email'), v); },
    // Session 31a: the password box of "sign up" or "new password" (its window is open): the hint and whether it fits, and the message: its words, and fully on screen inside its window
    passwordBox: (which) => p.ev((box, msg) => {
      var e = document.querySelector(box), cs = getComputedStyle(e), g = document.createElement('canvas').getContext('2d'), m = document.querySelector(msg); g.font = cs.font;
      var room = e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), shown = !!m.getClientRects().length; if (shown) m.scrollIntoView({ block: 'nearest' });
      var r = m.getBoundingClientRect(), onTop = shown && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { hint: e.placeholder, hintFits: g.measureText(e.placeholder).width <= room, sideways: document.documentElement.scrollWidth > innerWidth, message: shown ? m.textContent : null, messageFits: shown && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && m.scrollWidth <= m.clientWidth && m.contains(onTop) };
    }, ...(which === 'sign up' ? [T('signup-password'), T('signup-error')] : [T('new-password'), T('new-password-error')])),
    // Session 31: the same browser's other tab, as this one hears it (told: false = this tab was asleep and heard nothing)
    otherTab: {
      logsOut: ({ told = true } = {}) => p.ev((x) => window.__fakeAdmin.otherTab('SIGNED_OUT', null, x), told),
      logsIn: (email, { told = true } = {}) => p.ev((e, x) => window.__fakeAdmin.otherTab('SIGNED_IN', e, x), email, told),
      opensResetLink: (email) => p.ev((e) => window.__fakeAdmin.otherTab('PASSWORD_RECOVERY', e, true), email),
    },
    backOnThisTab: () => p.ev(() => { document.dispatchEvent(new Event('visibilitychange')); }),
    removeStoredEntries: () => p.ev(() => { var d = JSON.parse(localStorage.getItem('__fake_db')); d.tables.user_schedules = []; localStorage.setItem('__fake_db', JSON.stringify(d)); }), // as another device would
    async navBadgeSoon(letter) { await p.until((x, l) => document.querySelector(x).textContent.trim() === l, `the badge "${letter}"`, T('nav-account'), letter); return page.navBadge(); },
    async childrenSoon(want) { await p.until((x, n) => document.querySelectorAll(x).length === n, 'the children', T('profile-child'), want.length); assert.deepEqual(await readChildren(), want); },
    async savedSoon(want) { let got; for (let i = 0; i < 30; i++) { got = await page.savedCamps(); if (got.length === want.length) break; await p.sleep(100); } assert.deepEqual([...got].sort(), [...want].sort()); },
    async storedCount(table, n) { let got; for (let i = 0; i < 40; i++) { got = (await p.stored(table)).length; if (got === n) return; await p.sleep(50); } assert.equal(got, n, table); },
    untilReviewError: (re) => p.until((x, src) => { var e = document.querySelector(x); return e && e.getClientRects().length && new RegExp(src).test(e.textContent); }, `review message ${re}`, T('admin-error'), re.source),
    // Session 32: what was asked about passwords: 5 characters each time, never a password
    passwordQuestions: () => p.pwned.slice(),
    async closeSignUpWhileSending(email, pass) { await openSignUp(); await p.fill(T('signup-email'), email); await p.fill(T('signup-password'), pass); await p.click(T('signup-submit')); await p.click(T('signup-close')); await untilClosed('sign up'); },
    async closeNewPasswordWhileSending(pass) { await p.fill(T('new-password'), pass); await p.fill(T('new-password-confirm'), pass); await p.click(T('new-password-submit')); await p.click(T('new-password-close')); await gone(T('new-password-form')); },
    storedPassword: (email) => p.ev((e) => JSON.parse(localStorage.getItem('__fake_db')).users.find((u) => u.email === e).password, email), // the fake's own
    forgotError: () => oneText(T('forgot-error')),
    ownerLogin: {
      async ask(email) { await page.open({ hash: '#admin-login', ready: false }); await shown(T('owner-email'), 'the owner login'); await p.fill(T('owner-email'), email); await p.click(T('owner-login-send')); await shown(T('owner-login-msg'), 'the answer'); return text(T('owner-login-msg')); },
      // Session 37 (D-4): Enter pressed twice quickly in the box: how many links were asked for, and the answer
      async enterTwice(email) {
        await page.open({ hash: '#admin-login', ready: false }); await shown(T('owner-email'), 'the owner login'); await p.fill(T('owner-email'), email);
        await p.key('Enter'); await p.key('Enter'); await shown(T('owner-login-msg'), 'the answer'); await p.sleep(100);
        return { links: await p.ev(() => window.__fakeLog.filter((x) => x.key === 'auth.signInWithOtp').length), message: await text(T('owner-login-msg')) };
      },
      intro: () => text(`${T('admin-login')} #owner-login-section p`),
      // the box, shown or not: what is typed in it, and its message if that is showing
      box: () => p.ev((i, m) => ({ email: document.querySelector(i).value, message: document.querySelector(m).style.display === 'none' ? null : document.querySelector(m).textContent }), T('owner-email'), T('owner-login-msg')),
    },
    // Pastes a long text into each named field that is on the page: how much of it stayed
    async pasteLong(...names) { const out = {}; for (const n of names) { const [name, id] = [].concat(n), sel = T(name, id); await shown(sel, name); await p.paste(sel, 'x'.repeat(3000)); out[id || name] = await p.ev((x) => [].find.call(document.querySelectorAll(x), (e) => e.getClientRects().length).value.length, sel); } return out; },
    newPasswordOpen: () => visible(T('new-password-form')),
    // Is any of these words in the page at all, shown or not (also in fields)?
    wordsLeft: (...words) => p.ev((list) => { var all = [].filter.call(document.body.querySelectorAll('*'), (e) => e.tagName !== 'SCRIPT' && e.tagName !== 'STYLE').map((e) => [].filter.call(e.childNodes, (n) => n.nodeType === 3).map((n) => n.data).join('') + ' ' + (e.type === 'checkbox' ? '' : e.value || '')).join(' '); return list.filter((w) => all.includes(w)); }, words),
    dashboardInMenu: () => p.ev((x) => !!document.querySelector(x + ':not([hidden])'), T('nav-dashboard')),
    tapOwnerSend: () => p.click(T('owner-submit')), tapApprove: () => p.click(T('admin-approve')),
    hasStoredSignIn: () => p.ev(() => !!localStorage.getItem('__fake_session')),
    // Taps "Log out" (the dashboard's, or the account window's) and says what is on screen right after the tap
    async logOutTap(where = 'account') {
      await start(); if (where === 'account') await p.click(T('nav-account'));
      const sel = where === 'account' ? `${T('account-panel')} ${T('log-out')}` : T('owner-logout');
      return p.ev((x, home, nav) => { [].find.call(document.querySelectorAll(x), (e) => e.getClientRects().length).click(); return { home: document.querySelector(home).getClientRects().length > 0, account: document.querySelector(nav).textContent.trim(), signOuts: window.__fakeSignOuts }; }, sel, T('home-view'), T('nav-account'));
    },
    signOuts: () => p.ev(() => window.__fakeSignOuts || []), logInCalls: () => p.ev(() => window.__fakeLogIns || []),
    reviewCamps: () => p.ev((card, h, a, id) => [].map.call(document.querySelectorAll(card), (c) => { var l = c.querySelector(a), i = c.querySelector(id); return { name: c.querySelector(h).textContent, link: l && l.getAttribute('href'), target: l && l.target, id: i && i.textContent }; }), T('admin-request'), T('admin-camp'), T('admin-camp-link'), T('admin-camp-id')),
    ownerTypes: () => p.ev((x) => { var e = document.querySelector(x); return { value: e.value, options: [].map.call(e.options, (o) => o.value) }; }, T('owner-type')),
    changeTypes: () => p.ev((a, b) => [a, b].map((x) => [].map.call(document.querySelector(x).options, (o) => o.value)), T('change-field', 'camp_type'), T('change-field', 'camp_type_2')),
    oldListTypes: () => p.ev((x) => [].map.call(document.querySelector(x).options, (o) => o.value), T('list-type')),
    // The owner dashboard's banners
    ownerBanners: async () => ({ rejected: await visible(T('owner-rejected')), pending: await visible(T('owner-pending')), rejectedText: await text(T('owner-rejected')) }),
    // The menu's "Camp dashboard" / "Review edits" (null when not there); looked at in the phone menu when the top bar has no room
    async dashboardEntry() {
      const inBar = (await visible(T('nav-dashboard'))) || !(await visible(T('nav-menu')));
      if (!inBar) await p.click(T('nav-menu'));
      const out = await p.ev((x) => { var e = [].find.call(document.querySelectorAll(x), (b) => b.getClientRects().length); return e ? e.textContent.trim() : null; }, T('nav-dashboard'));
      if (!inBar) await p.click(T('nav-menu'));
      return out;
    },
    async openDashboard() {
      if (!(await visible(T('nav-dashboard')))) await p.click(T('nav-menu'));
      await p.click(T('nav-dashboard'));
      await p.until((a, b) => [a, b].some((x) => document.querySelector(x).getClientRects().length), 'the dashboard', T('page-owner'), T('page-admin'));
    },
    // Waits for this screen (the sign-in may move the page a moment after it is still)
    untilScreen: (name) => shown(T(`page-${name}`), `${name} page`),
    // Signed in and the owner tools read: the menu entry is there (then the page has decided where it stays)
    untilOwnerToolsRead: () => p.until((x) => !!document.querySelector(x + ':not([hidden])'), 'owner tools read', T('nav-dashboard')),
    // The page opened from this person's magic or invite link (#access_token=…&type=magiclink|invite); the fake signs them in
    async openSignInLink(email, type, cfg = {}) {
      await p.cfg({ ...cfg, signInLink: email }); mark = 0;
      await p.go(`${p.origin}/blank`); await p.go(`${p.origin}/#access_token=fake-token&expires_in=3600&refresh_token=fake-refresh&token_type=bearer&type=${type}`);
      await still();
    },
    // Reject on P's review page: the question it asks first, then "cancel" or "yes"
    async rejectAsk(campName) {
      const id = await p.until((card, camp, n) => { var c = [].find.call(document.querySelectorAll(card), (x) => x.querySelector(camp).textContent === n); return c ? c.dataset.testId : false; }, `request of ${campName}`, T('admin-request'), T('admin-camp'), campName);
      await start(); await p.click(`${T('admin-request', id)} ${T('admin-reject')}`); await shown(T('admin-reject-ask'), 'the "Reject these changes?" window');
      return { title: await text(`${T('admin-reject-ask')} ${T('sheet-title')}`), text: await text(T('admin-reject-ask')), buttons: await texts(`${T('admin-reject-ask')} ${T('sheet-body')} button`), messages: await messages() };
    },
    async rejectAnswer(yes) {
      await p.click(T(yes ? 'admin-reject-yes' : 'admin-reject-cancel')); await gone(T('admin-reject-ask'), 'the window closed');
      if (yes) await message(/rejected|failed/);
    },
    // Session 37 (D-1): Approve on one request (its id). Returns the "Approve the older request?" window if it opened
    // ({ asked: { title, text, buttons } }), otherwise what happened ({ asked: null, message, error })
    async approveRequest(id) {
      const card = T('admin-request', id); await shown(card, 'the request'); await start(); await p.click(`${card} ${T('admin-approve')}`);
      await p.until((a, m, c, e) => !!document.querySelector(a) || window.__messages.length > m || (!!document.querySelector(c) && getComputedStyle(document.querySelector(c + ' ' + e)).display !== 'none'), 'asked or reviewed', T('admin-older-ask'), mark, card, T('admin-error'));
      if (await visible(T('admin-older-ask'))) return { asked: { title: await text(`${T('admin-older-ask')} ${T('sheet-title')}`), text: await text(`${T('admin-older-ask')} .sub`), buttons: await texts(`${T('admin-older-ask')} ${T('sheet-body')} button`) } };
      return { asked: null, message: (await messages()).pop() || null, error: await oneText(`${card} ${T('admin-error')}`) };
    },
    // ... and the answer to that window: "cancel" (nothing happens) or "yes" (approved, or the error shown on the request)
    async olderAnswer(yes, id) {
      await start(); await p.click(T(yes ? 'admin-older-yes' : 'admin-older-cancel')); await gone(T('admin-older-ask'), 'the window closed');
      if (!yes) return { message: null, error: null };
      const card = T('admin-request', id);
      await p.until((m, c, e) => window.__messages.length > m || (!!document.querySelector(c) && getComputedStyle(document.querySelector(c + ' ' + e)).display !== 'none'), 'reviewed', mark, card, T('admin-error'));
      return { message: (await messages()).pop() || null, error: await oneText(`${card} ${T('admin-error')}`) };
    },

    // ---- Session 29: the Privacy policy and the Terms, as read on the page ----
    async legal(name) {
      await p.click(T(`foot-${name}`)); await shown(T(`page-${name}`), `${name} page`);
      return p.ev((x) => { var r = document.querySelector(x), clean = (e) => e.textContent.replace(/\s+/g, ' ').trim(), all = (tag) => [].filter.call(r.querySelectorAll('*'), (e) => e.tagName === tag);
        return { text: clean(r), headings: all('H1').concat(all('H2')).map(clean), contents: all('OL').length ? [].map.call(all('OL')[0].children, clean) : all('A').filter((a) => /^#/.test(a.getAttribute('href'))).map(clean),
          links: all('A').map((a) => a.getAttribute('href')), badLinks: all('A').map((a) => a.getAttribute('href')).filter((h) => /^#/.test(h) && ![].some.call(r.querySelectorAll('*'), (e) => e.id === h.slice(1))), lists: all('UL').map((u) => [].map.call(u.children, (li) => clean(li))), looks: all('UL').map((u) => new Set([].map.call(u.children, (li) => { var c = getComputedStyle(li); return [c.fontSize, c.color, c.lineHeight, c.margin].join(); })).size) }; }, T(`page-${name}`));
    },
    // ---- Session 28: My family with and without children ----
    family: {
      // The add-child buttons of a page one can see and really hit (nothing on top), and how many there are at all
      addButtons: (pg = 'profile') => p.ev((x) => { var all = [].slice.call(document.querySelectorAll(x)), hit = all.filter((e) => { if (!e.getClientRects().length || e.disabled) return false; e.scrollIntoView({ block: 'center' }); var r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === e || e.contains(t); }); return { all: all.length, usable: hit.length, texts: hit.map((e) => e.textContent.trim()) }; }, `${T(`page-${pg}`)} ${T('add-child')}`),
      words: () => p.ev((x) => document.querySelector(x).innerText.replace(/\s+/g, ' ').trim(), T('profile-add')),
      // How a box, its heading, line and button look (which: 'profile-add', 'saved-empty', 'calendar-empty')
      look: (which) => p.ev((x) => { var b = document.querySelector(x), by = (tag) => [].find.call(b.children, (e) => e.tagName === tag), pick = (e, ks) => ks.map((k) => k + ' ' + getComputedStyle(e)[k]).join('; ');
        var text = ['fontSize', 'fontWeight', 'color', 'textAlign', 'lineHeight', 'marginTop', 'marginBottom'], box = ['backgroundColor', 'borderRadius', 'paddingTop', 'paddingLeft', 'paddingBottom', 'borderTopWidth', 'boxShadow'], r = by('BUTTON').getBoundingClientRect();
        return { box: pick(b, box.concat('textAlign')), heading: pick(by('H3'), text), line: pick(by('P'), text), button: pick(by('BUTTON'), text.concat(box, 'display', 'minHeight')), height: Math.round(r.height), below: Math.round(b.getBoundingClientRect().bottom - r.bottom) }; }, T(which)),
      // Where the box and the button are, next to the Account box and its heading
      place: () => p.ev((w, a, acc) => { var b = document.querySelector(w).getBoundingClientRect(), btn = document.querySelector(a).getBoundingClientRect(), box = document.querySelector(acc), c = box.getBoundingClientRect(), h = box.previousElementSibling.getBoundingClientRect();
        return { sameWidth: b.left === c.left && b.width === c.width, centred: Math.abs(btn.left + btn.width / 2 - b.left - b.width / 2) < 1, gap: Math.round((h.top - b.bottom) * 10) / 10, fits: document.documentElement.scrollWidth <= innerWidth }; }, T('profile-add'), `${T('page-profile')} ${T('add-child')}`, T('profile-account')),
      // With children: what the wrapper still adds (nothing), and whether anything on the page moves when it is taken away, leaving the page as it was before Session 28
      wrapper: () => p.ev((w, pg) => { var b = document.querySelector(w), cs = getComputedStyle(b), root = document.querySelector(pg), shown = (e) => e.getClientRects().length;
        var out = { cls: b.className, style: b.getAttribute('style') || '', css: [cs.padding, cs.margin, cs.backgroundColor, cs.borderRadius, cs.borderWidth, cs.textAlign], shown: [].filter.call(b.children, shown).length };
        var els = [].filter.call(document.body.querySelectorAll('*'), (e) => e !== b && shown(e)), at = () => els.map((e) => { var r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].join(); }), before = at(), mark = document.createComment('');
        b.replaceWith(mark, ...b.childNodes); var after = at(); out.moved = els.filter((e, i) => before[i] !== after[i]).length; out.checked = els.length;
        var n = mark.nextSibling; mark.replaceWith(b); while (n && n.tagName !== 'H2') { var next = n.nextSibling; b.appendChild(n); n = next; } return out; }, T('profile-add'), T('page-profile')),
      async tabToAdd() { for (let i = 0; i < 30; i++) { await p.key('Tab'); if (await page.family.onAdd()) return; } throw new Error('Tab never reached the add-child button'); },
      onAdd: () => p.ev((x) => document.activeElement === document.querySelector(x), `${T('page-profile')} ${T('add-child')}`),
      press: () => p.key('Enter'), escape: () => p.key('Escape'),
      formsOpen: () => p.ev((x) => document.querySelectorAll(x).length, T('child-form')),
    },
    // ---- Session 27: a camp's sessions by week ----
    campWeeks: {
      // The box from top to bottom: each week (its words, open or closed, the programs on show) and each plain row
      read: () => p.ev((row, list, plain) => { var first = document.querySelector(row), box = first && first.parentElement; if (!box) return null; var svgs = (e) => [].filter.call(e.querySelectorAll('*'), (y) => y.tagName === 'svg'), words = (e) => e.textContent.replace(/\s+/g, ' ').trim();
        return [].filter.call(box.children, (e) => !e.matches(list)).map((e) => { if (!e.matches(row)) return { plain: words(e), tag: e.tagName, icons: svgs(e).length };
          var l = e.nextElementSibling; if (l.id !== e.getAttribute('aria-controls')) return null;
          return { text: words(e), tag: e.tagName, icons: svgs(e).length, expanded: e.getAttribute('aria-expanded'), shown: l.getClientRects().length > 0, named: l.getAttribute('aria-labelledby') === e.id, programs: [].map.call(l.querySelectorAll(plain), words) }; }); }, T('wk-btn'), T('wk-list'), T('session-row')),
      tap: (monday) => p.click(T('wk-btn', monday)),
      // Presses Tab, as a person would, until that week has the focus; then what has the focus and how its ring looks
      async tabTo(monday) { for (let i = 0; i < 40; i++) { await p.key('Tab'); const f = await page.campWeeks.focus(); if (f.week === monday) return f; } throw new Error(`Tab never reached ${monday}`); },
      focus: () => p.ev(() => { var e = document.activeElement, cs = getComputedStyle(e); return { week: e.dataset.testId || null, ring: cs.outlineStyle + ' ' + cs.outlineWidth, offset: cs.outlineOffset }; }),
      key: (k) => p.key(k),
      hint: () => oneText(T('week-hint')),
      // Fresh dates arriving: the site draws the camp page again
      drawAgain: () => p.ev(() => redrawAll()),
      // The arrow's turning and the programs' fade: how long each takes
      motion: (monday) => p.ev((row, list) => ({ arrow: getComputedStyle(document.querySelector(row).lastElementChild).transitionDuration, fade: getComputedStyle(document.querySelector(list)).animationName }), T('wk-btn', monday), T('wk-list', monday)),
      // Nothing cut off or on top of something else: every text of the box inside it, one line for each week's dates
      fits: () => p.ev((row) => { var box = document.querySelector(row).parentElement, b = box.getBoundingClientRect(); return { inside: [].every.call(box.querySelectorAll('*'), (e) => { var r = e.getBoundingClientRect(); return !r.width || (r.left >= b.left && r.right <= b.right && e.scrollWidth <= e.clientWidth + 1 || !!e.closest('svg')); }),
        rows: [].map.call(document.querySelectorAll(row), (e) => Math.round(e.getBoundingClientRect().height)), page: document.documentElement.scrollWidth <= innerWidth,
        oneBox: [].every.call(document.querySelectorAll(row), (e) => { var r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.left === b.left && r.right === b.right && cs.borderLeftWidth === '0px' && cs.marginTop === '0px'; }) }; }, T('wk-btn')),
      // The open programs: the part of the row's width the words have, the words' look; and every range of the box that is on two lines (none should be)
      look: () => p.ev((list, plain) => { var rows = [].filter.call(document.querySelectorAll(list + ' ' + plain), (e) => e.getClientRects().length);
        return rows.map((r) => { var w = r.lastElementChild, cs = getComputedStyle(w), rs = getComputedStyle(r); return { parts: r.children.length, full: Math.round(w.getBoundingClientRect().width) === Math.round(r.clientWidth - parseFloat(rs.paddingLeft) - parseFloat(rs.paddingRight)), font: cs.fontSize + ' ' + cs.color + ' ' + cs.textAlign }; }); }, T('wk-list'), T('session-row')),
      splitRanges: () => p.ev((plain) => { var out = [], n = 0; [].filter.call(document.querySelectorAll(plain), (e) => e.getClientRects().length).forEach((row) => {
        var w = document.createTreeWalker(row, NodeFilter.SHOW_TEXT), nodes = [], text = ''; while (w.nextNode()) { nodes.push([w.currentNode, text.length]); text += w.currentNode.data; }
        var at = (i) => { var k = nodes.filter((x) => x[1] <= i).pop(); return [k[0], i - k[1]]; };
        [...text.matchAll(/(?:(?:[Aa]ges|[Gg]rades?|[A-Z][a-z]{2}) )?[\d½]+–(?:[A-Z][a-z]{2} )?[\d½]+/g)].forEach((m) => { n++; var r = document.createRange(), a = at(m.index), b = at(m.index + m[0].length - 1); r.setStart(a[0], a[1]); r.setEnd(b[0], b[1] + 1);
          if (new Set([].map.call(r.getClientRects(), (x) => Math.round(x.bottom))).size > 1) out.push(m[0]); }); }); return { ranges: n, split: out }; }, T('session-row')),
      shot: (file, o) => p.shot(file, o),
    },
    // ---- Session 26: the logo ----
    logo: {
      // Its name, words, letters (colour, box) and look; "plain" is the same word written without splitting it, in the same place
      look: () => p.ev((x) => {
        var b = document.querySelector(x), box = (e) => { var r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, width: r.width }; }, cs = getComputedStyle(b), leaves = [].filter.call(b.querySelectorAll('*'), (e) => !e.children.length);
        var bg = null; for (var e = b; e && !bg; e = e.parentElement) { var c = getComputedStyle(e).backgroundColor; if (!/, 0\)$/.test(c)) bg = c; }
        var out = { tag: b.tagName, name: b.getAttribute('aria-label'), text: b.textContent, hidden: leaves.every((l) => l.closest('[aria-hidden="true"]')), size: cs.fontSize, weight: [...new Set(leaves.map((l) => getComputedStyle(l).fontWeight))], family: cs.fontFamily, bg, tap: b.getBoundingClientRect().height, parts: leaves.map((l) => ({ text: l.textContent, color: getComputedStyle(l).color, ...box(l) })), width: b.getBoundingClientRect().width };
        var twin = b.cloneNode(false); twin.textContent = 'PopCamps'; twin.style.position = 'absolute'; b.parentElement.appendChild(twin); out.plain = twin.getBoundingClientRect().width; twin.remove(); return out;
      }, T('logo')),
      click: () => p.click(T('logo')),
      // Reaches it with the Tab key, from the top of the page (Session 39: past "Skip to content", the first stop)
      async tabTo() { await p.ev(() => { document.activeElement.blur(); window.scrollTo(0, 0); document.body.tabIndex = -1; document.body.focus(); document.body.removeAttribute('tabindex'); }); await p.key('Tab'); await p.key('Tab'); await p.until((x) => document.activeElement === document.querySelector(x), 'the keyboard on the logo', T('logo')); },
      enter: () => p.key('Enter'),
      async mouseOver() { const [x, y] = await p.ev((s) => { var r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, T('logo')); await p.moveTo(x, y); },
      mouseAway: () => p.moveTo(200, 500),
      async touch() { const [x, y] = await p.ev((s) => { var r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, T('logo')); await p.touchAt(x, y); },
      hops: () => p.ev(() => window.__hops),
      // Waits until this many letters have finished hopping and nothing in the logo moves any more
      settled: (n) => p.until((x, k) => window.__hopEnds === k && !document.querySelector(x).getAnimations({ subtree: true }).length, `${n} letters hopped and settled`, T('logo'), n),
      moving: () => p.ev((x) => document.querySelector(x).getAnimations({ subtree: true }).length, T('logo')),
    },
    // The tab icon's file, as the page names it
    tabIcon: () => p.ev(async () => { var l = document.querySelector('[rel="icon"]'); return { type: l.type, svg: await (await fetch(l.href)).text() }; }),
    // ---- Session 22: page addresses ----
    // The address after the "#" ('' on the home page); every address written so far (and the one now)
    address: () => p.ev(() => location.hash), addressesSeen: () => p.ev(() => window.__addresses.concat(location.href)),
    // The screen on show: home, results, camp, umbrella, register, missing, calendar, profile, portal, privacy, terms, admin, owner
    async onScreen() {
      const n = await p.ev((x) => { var e = [].find.call(document.querySelectorAll(x), (el) => el.getClientRects().length); return e ? e.dataset.test.replace('page-', '') : null; }, '[data-test^="page-"]');
      return n !== 'search' ? n : (await visible(T('results-view'))) ? 'results' : 'home';
    },
    // A pasted link: the address opened in a fresh page; a refresh of this page; the browser's Back and Forward. Each waits until the page is still.
    async openAddress(hash) { mark = 0; await p.go(`${p.origin}/blank`); await p.go(`${p.origin}/${hash}`); await still(); },
    async refresh() { mark = 0; await p.reloadHere(); await still(); },
    back: () => historyStep(-1), forward: () => historyStep(1),
    scrollY: () => p.ev(() => Math.round(window.scrollY)),
    campGone: () => oneText(T('camp-gone')), async campGoneSearch() { await p.click(T('camp-gone-search')); await shown(T('home-view'), 'home'); },
    // What the site sent to Google Analytics this page load: the event names (and "config" / "js" for the tag's own set-up)
    analytics: () => p.ev(() => (window.dataLayer || []).map((a) => (a[0] === 'event' ? a[1] : a[0]))),
    isOpen, openFilters, filtersOpen: () => visible(T('filters-show')), menuOpen: () => visible(T('menu-scrim')),
    legalBack: async () => { await p.click(T('legal-back')); await still(); }, resultsBackArrow: async () => { await p.click(T('results-back')); await still(); },
    umbrellaBackArrow: async () => { await p.click(T('umbrella-back')); await still(); }, campBackArrow: async () => { await p.click(T('camp-back')); await still(); },
    // ---- Session 43: the back arrow on show (its name; a tap on it), and the ways to a camp that aren't the results ----
    arrowName: () => p.ev((x) => { var b = [].find.call(document.querySelectorAll(x), (e) => e.getClientRects().length); return b ? b.getAttribute('aria-label') : null; }, '[data-back]'),
    async arrow() { await p.click('[data-back]'); await still(); },
    async openSavedCard(camp) { await p.click(`${T('saved-card', camp.id)} ${T('card-name')}`); await still(); },
    async openHomeCard() { await goHome(); const c = `${T('home-card')} ${T('card-name')}`, name = await text(c); await p.click(c); await still(); return name; },
    async openProviderCard(camp) { await p.click(`${T('camp-card', camp.id)} ${T('card-name')}`); await shown(T('page-umbrella')); await still(); },
    async openProgramCard(camp) { await p.click(`${T('program', camp.id)} ${T('card-name')}`); await shown(T('page-camp')); await still(); },
    async viewAllPrograms() { await p.click(`${T('page-camp')} button`, 'View all programs'); await shown(T('page-umbrella')); await still(); },
    childShown: () => p.ev((a, b) => { var e = [].find.call(document.querySelectorAll(a + ',' + b), (x) => x.getAttribute('aria-pressed') === 'true'); return e ? e.textContent.trim() : null; }, T('child-tab'), T('all-kids-tab')),
    pageText: (name) => text(T(`page-${name}`)), savedListText: () => text(T('saved-list')),
    // The add-camp sheet's start date: its one-month sheet opened over it
    openAddStartDate: () => openDate('add-start'), dateSheetOpen: () => visible(T('date-sheet')),
    // Signs up from a camp's "Add to calendar", adds Maya (8), and adds that camp for July 5–9, 2027.
    // Session 34: what My calendar, Saved camps and My family say, and whether they offer to add a child
    familyScreens: async () => {
      const out = {}, one = async (pg) => ({ text: await p.ev((x) => document.querySelector(x).innerText.replace(/\s+/g, ' ').trim(), T(pg)), add: await visible(`${T(pg)} ${T('add-child')}`) });
      await go('calendar'); await p.click(T('plan-tab')); out.calendar = await one('page-calendar');
      await p.click(T('saved-tab')); out.saved = await one('page-calendar'); await p.click(T('plan-tab'));
      await go('profile'); out.family = await one('page-profile'); return out;
    },
    calendarText: () => text(T('page-calendar')), profileText: () => text(T('page-profile')),
    untilCalendarSays: (re) => p.until((x, src) => new RegExp(src).test(document.querySelector(x).innerText.replace(/\s+/g, ' ')), `calendar says ${re}`, T('page-calendar'), re.source),
    entryCards: () => texts(T('calendar-entry')), overlapText: () => oneText(T('overlap-note')),
    async goneEntry() { await p.click(T('calendar-entry')); await untilOpen('entry'); return { title: await text(T('popup-name')), line: await oneText(T('popup-gone')), viewCamp: await visible(T('popup-view-camp')), calendarFile: await visible(T('popup-ics')), remove: await visible(T('popup-remove')) }; },
    async noteAndSave(v) { await p.fill(T('popup-note'), v); await start(); await p.click(T('popup-save')); return message(); },
    async removeOpenEntry() { await start(); await p.click(T('popup-remove')); return message(); },
    tapAddChildOnFamily: async () => { await go('profile'); await p.click(`${T('page-profile')} ${T('add-child')}`); },
    savedGone: async () => { await go('calendar'); await p.click(T('saved-tab')); return oneText(T('saved-gone')); },
    storeSaved: (sid, name = null) => p.ev((id, nm) => { var d = JSON.parse(localStorage.getItem('__fake_db')); d.tables.user_saved_camps.push({ user_id: JSON.parse(localStorage.getItem('__fake_session')).user.id, camp_supabase_id: id, camp_name: nm }); localStorage.setItem('__fake_db', JSON.stringify(d)); }, sid, name),
    async removeSavedGone() { await start(); await p.click(T('saved-gone-remove')); return message(); },
    async tapAddTooEarly() { await start(); await p.click(T('add-to-calendar')); return message(); },
    async addPickedSession(i) { await p.ev((x, k) => document.querySelectorAll(x)[k].click(), T('add-session'), i); await p.click(T('add-confirm-dates')); await shown(T('add-registered-no')); await answerRegistered(); },
    // ---- Session 36: the calendar's C4–C12, "Removed · Undo", the signed-out view ----
    entryChanged: () => shownTexts(T('entry-changed')), popupOverlap: () => oneText(T('popup-overlap')), popupChanged: () => oneText(T('popup-changed')),
    focused: () => p.ev(() => { var e = document.activeElement; return e && e !== document.body ? e.dataset.test || e.tagName : null; }),
    async undo() { await start(); await p.click(T('toast-undo')); return message(); },
    toastLook: () => p.ev((x) => { var cs = getComputedStyle(document.querySelector(x)); return { border: cs.borderTopWidth + ' ' + cs.borderTopStyle + ' ' + cs.borderTopColor, bg: cs.backgroundColor }; }, T('toast')),
    typeNote: (v) => p.fill(T('popup-note'), v), setStart: (iso) => pickDate('popup-start', iso), endShown: () => value(T('popup-end')),
    entryOpen: () => isOpen('entry'), discardAsked: () => visible(T('discard-ask')),
    async tapClose() { await p.click(T('popup-close')); await p.sleep(60); },
    async keepEditing() { await p.click(T('discard-cancel')); await p.sleep(60); },
    async discard() { await p.click(T('discard-yes')); await untilClosed('entry'); },
    async viewCampFromEntry() { await p.click(T('popup-view-camp')); await p.sleep(60); },
    phoneBack: () => historyStep(-1),
    // The Google / Apple Calendar file of the open entry, as text
    calendarFile: () => p.ev((x) => { var out, B = window.Blob; window.Blob = function(parts, o){ out = parts[0]; return new B(parts, o); };
      var a = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function(){}; try { document.querySelector(x).click(); } finally { window.Blob = B; HTMLAnchorElement.prototype.click = a; } return out; }, T('popup-ics')),
    // On another device: the child is removed (with their calendar rows)
    removeChildElsewhere: (name) => p.ev((n) => { var d = JSON.parse(localStorage.getItem('__fake_db')), k = d.tables.user_children.find((c) => c.name === n);
      d.tables.user_children = d.tables.user_children.filter((c) => c !== k); d.tables.user_schedules = d.tables.user_schedules.filter((r) => r.child_id !== k.id); localStorage.setItem('__fake_db', JSON.stringify(d)); }, name),
    // The add window, saving slowly: tap "Not yet" and read which buttons can be pressed while it saves
    async answerAndLook() { await p.click(T('add-registered-no')); await p.sleep(80);
      return p.ev((c, x) => ({ cancel: !document.querySelector(c).disabled, close: !document.querySelector(x).disabled }), T('add-cancel'), `${T('add-form')} .sheet-head .iconbtn`); },
    tapTypeFilter: (type) => p.ev((x) => document.querySelector(x).click(), T('filter-type', type)),
    pressedTypes: () => p.ev((x) => [].filter.call(document.querySelectorAll(x), (e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.dataset.testId), T('filter-type')),
    async openSaved() { await p.click(T('saved-tab')); await p.sleep(60); },
    escape: () => p.key('Escape'), showCamps: () => showCamps(), go: (name) => go(name),
    loggedOutTexts: () => shownTexts(T('logged-out')), childTabsText: () => text('#child-tabs'), profileAddShown: () => visible('#profile-add'),
    async loggedOutLogIn() { await p.click(T('logged-out-login')); await untilOpen('log in'); },
    // ---- Session 39: keyboard, headings, titles, text spacing (G-1 to G-6) ----
    a11y: {
      // What has the keyboard: '<data-test or tag> <its text>', or 'BODY'
      focused: () => p.ev(() => { var e = document.activeElement; if (!e || e === document.body) return 'BODY'; return (e.dataset.test || e.tagName) + ' ' + e.textContent.replace(/\s+/g, ' ').trim().slice(0, 40); }),
      untilFocus: (re) => p.until((src) => { var e = document.activeElement; return e && e !== document.body && new RegExp(src).test((e.dataset.test || e.tagName) + ' ' + e.textContent.replace(/\s+/g, ' ').trim()); }, `the keyboard on ${re}`, re.source),
      // Puts the keyboard on the k-th shown element (as Tab would), then keys
      focusOn: (sel, k = 0) => p.ev((x, i) => { var e = [].filter.call(document.querySelectorAll(x), (y) => y.getClientRects().length)[i]; e.scrollIntoView({ block: 'center' }); e.focus(); }, sel, k),
      fromTop: () => p.ev(() => { document.activeElement.blur(); window.scrollTo(0, 0); document.body.tabIndex = -1; document.body.focus(); document.body.removeAttribute('tabindex'); }),
      key: (k) => p.key(k),
      shiftTab: () => p.ev(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }))),
      ring: () => p.ev(() => getComputedStyle(document.activeElement).outlineStyle),
      // The top window's title has the keyboard (with this text, if given)
      onSheetHeading: (txt) => p.until((t) => { var e = document.activeElement, w = e && e.closest('[role="dialog"]'); return w && e.id && w.getAttribute('aria-labelledby') === e.id && (!t || e.textContent.trim() === t); }, 'the window\'s title has the keyboard', txt || ''),
      inSheet: (sel) => p.ev((x) => document.querySelector(x).contains(document.activeElement), sel),
      tap: (sel) => p.ev((x) => document.querySelector(x).click(), sel),
      title: () => p.ev(() => document.title),
      untilTitle: (want) => p.until((w) => document.title === w, `title "${want}"`, want),
      setAddress: (h) => p.ev((x) => { location.hash = x; }, h),
      shownHeadings: (sel) => p.ev((x) => [].filter.call(document.querySelectorAll(x + ' h1'), (e) => e.getClientRects().length).map((e) => [e.textContent, Math.round(e.getBoundingClientRect().width)]), sel),
      box: (sel) => p.ev((x) => { var r = document.querySelector(x).getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height), width: Math.round(r.width) }; }, sel),
      // WCAG 1.4.12 text spacing, added to the page
      textSpacing: () => p.ev(() => { var s = document.createElement('style'); s.textContent = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'; document.head.appendChild(s); }),
      // Shown texts that don't fit their box: the results summary's two lines, every date field
      summaryCut: () => p.ev((x) => [].filter.call(document.querySelectorAll(x + ' > :not(.sr)'), (e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim()), T('search-summary')),
      summaryTop: () => p.ev((x) => document.querySelector(x).children[0].textContent, T('search-summary')),
      dateFieldsCut: () => p.ev((x) => [].filter.call(document.querySelectorAll(x), (e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim()), DATE_FIELDS),
      dateFieldHeights: () => p.ev((x) => [].filter.call(document.querySelectorAll(x), (e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().height)), DATE_FIELDS),
      topBar: () => p.ev((b, n) => { var e = document.querySelector(b), cs = getComputedStyle(e); return { cut: e.scrollWidth > e.clientWidth, pad: cs.paddingLeft, bar: getComputedStyle(document.querySelector(n).firstElementChild).paddingLeft, sideways: document.documentElement.scrollWidth > innerWidth }; }, T('nav-account'), T('nav')),
    },
    // ---- Session 40: speed and sharing ----
    // Session 41 (the generated pages): the same words read from the app and from a generated page
    s41: {
      // The rows the app reads, as the generator gets them
      rows: () => p.ev(async () => ({ camps: await readAllRows('camps', '*'), seasons: await readAllRows('camp_seasons', '*', ['season_year', SEASON_YEAR]), sessions: await readAllRows('camp_sessions', '*') })),
      // A listing on the app's own screen: all its words, in order (a camp: with every week open; without the "Open a week" hint)
      async app(camp) {
        const provider = camp.display_type === 'umbrella', [scr, title] = provider ? [T('page-umbrella'), T('umbrella-name')] : [T('page-camp'), T('camp-name')];
        await p.ev((i) => { location.hash = '#camp-' + i; }, camp.id); await p.until((x, n) => { var e = document.querySelector(x); return e.getClientRects().length && e.textContent === n; }, `"${camp.camp_name}" in the app`, title, camp.camp_name);
        await p.until((i) => location.hash === '#camp-' + i, 'its address', camp.id);
        if (provider) return p.ev((parts, card, hero) => { var t = (e) => e.textContent.replace(/\s+/g, ' ').trim(), a = document.querySelector(hero).lastElementChild; return { words: parts.map((x) => t(document.querySelector(x))), site: a.style.display === 'none' ? null : a.getAttribute('href'), cards: [].map.call(document.querySelectorAll(card), t) }; }, [T('umbrella-type'), T('umbrella-name'), T('umbrella-loc'), T('umbrella-ages')], `${T('page-umbrella')} ${T('program')}`, T('umbrella-hero'));
        return p.ev((scrn, week, hint, bar, reg) => { var e = document.querySelector(scrn), c = e.cloneNode(true), link = e.querySelector(reg);
          c.querySelectorAll(week).forEach((x) => { x.hidden = false; }); c.querySelectorAll(hint + ',[hidden]').forEach((x) => x.remove());
          return { words: c.textContent.replace(/\s+/g, ' ').trim(), bars: [].map.call(c.querySelectorAll(bar), (x) => x.getAttribute('aria-label')), register: link ? link.getAttribute('href') : null }; }, scr, T('wk-list'), T('week-hint'), T('summer-bar'), T('register-link'));
      },
      // The app's city search: every card, in order (the sample has fewer than one screenful)
      async appCity(city) {
        await p.ev((c) => { location.hash = '#search?city=' + c; }, city); await p.until((x, c) => document.querySelector(x).textContent.indexOf(c) === 0, `results for ${city}`, T('search-summary'), city); assert.equal(await visible(T('results-more')), false);
        return { count: (await text(T('results-count'))).split(' · ')[0], cards: await p.ev((x) => [].map.call(document.querySelectorAll(x), (e) => ({ id: e.dataset.testId, text: e.textContent.replace(/\s+/g, ' ').trim() })), `${T('results-view')} ${T('camp-card')}`) };
      },
      // A generated page: all its words but the breadcrumb and the "last updated" line, and what search engines read
      read: () => p.ev(() => { var t = (e) => (e ? e.textContent : '').replace(/\s+/g, ' ').trim(), q = (n) => document.querySelector('[data-test="' + n + '"]'), href = (n) => (q(n) ? q(n).getAttribute('href') : null), one = (x, a) => { var l = document.querySelectorAll(x); return l.length === 1 ? l[0].getAttribute(a) : 'count ' + l.length; };
        var page = q('generated-page'), own = page.cloneNode(true); own.querySelectorAll('[data-test="crumbs"],[data-test="page-updated"]').forEach((e) => e.remove());
        return { words: t(own), type: t(q('camp-type')), name: t(q('camp-name')), loc: t(q('camp-loc')), ages: t(q('umbrella-ages')), site: href('umbrella-website'), programs: t(q('program-count')), count: t(q('city-count')), cards: [].map.call(page.querySelectorAll('[data-test="camp-card"],[data-test="program"]'), (e) => ({ id: e.dataset.testId, text: t(e), href: e.querySelector('[data-test="card-name"]').getAttribute('href') })),
          bars: [].map.call(own.querySelectorAll('[data-test="summer-bar"]'), (e) => e.getAttribute('aria-label')), register: href('register-link'), title: document.title, h1: [].map.call(document.querySelectorAll('[data-test="generated-page"] h1'), t), description: one('[name="description"]', 'content'), canonical: one('[rel="canonical"]', 'href'), main: t(page), wide: document.documentElement.scrollWidth > innerWidth,
          data: [].map.call(document.querySelectorAll('[type="application/ld+json"]'), (e) => JSON.parse(e.textContent)), broken: [].filter.call(document.images, (i) => i.complete && !i.naturalWidth).length, font: getComputedStyle(document.body).fontFamily }; }),
      menu: () => p.ev((b) => { var e = document.querySelector(b), m = document.querySelector('[id="' + e.getAttribute('aria-controls') + '"]'); return { open: m.getClientRects().length > 0, expanded: e.getAttribute('aria-expanded'), focus: (document.activeElement.textContent || document.activeElement.getAttribute('aria-label') || '').trim() }; }, T('nav-menu')),
      menuTap: () => p.click(T('nav-menu')), key: p.key, noScript: () => p.noScript(), access: () => p.access(),
      tapCalendar: async () => { await p.click(T('add-to-calendar')); await shown(T('page-camp'), 'the camp in the app'); return { hash: await p.ev(() => location.hash), name: await text(T('camp-name')) }; },
    },
    // Session 41-fix: each row of "Last summer's dates (2026)": its words, and whether every line of it stays inside its row and its list
    s41fix: {
      lastSummer: () => p.ev((x) => [].map.call(document.querySelectorAll(x + ' > *'), (row) => { var box = document.querySelector(x).getBoundingClientRect(), w = document.createTreeWalker(row, NodeFilter.SHOW_TEXT), lines = [], n;
        while ((n = w.nextNode())) { var r = document.createRange(); r.selectNodeContents(n); lines.push(...[].filter.call(r.getClientRects(), (l) => l.width > 0)); }
        lines = lines, right = Math.min(box.right, row.getBoundingClientRect().right, innerWidth);
        return { text: row.textContent, lines: new Set(lines.map((l) => Math.round(l.top))).size, fits: lines.every((l) => l.right <= right + 0.5 && l.left >= box.left - 0.5) }; }), T('last-summer')),
      resize: (w) => p.resize(w, 844),
    },
    s40: {
      // Camp requests asked so far (the stand-in logs each one when it starts)
      campRequests: () => p.ev(() => (window.__fakeLog || []).filter((e) => e.key === 'camps.select').length),
      // Where the footer starts, the screen's height, and whether anything is wider than the screen
      footer: () => p.ev((x) => { var f = document.querySelector(x); return { top: Math.round(f.getBoundingClientRect().top + scrollY), screen: innerHeight, wide: document.documentElement.scrollWidth > innerWidth }; }, T('footer')),
      // The results summary: its name in Chrome's accessibility tree, and the words it shows
      summary: async () => ({ name: (await p.axName(T('search-summary'))).replace(/\u00a0/g, ' '), shown: await p.ev((x) => [].map.call(document.querySelectorAll(x + ' > :not(.sr)'), (e) => e.textContent.replace(/\u00a0/g, ' ')).join(' '), T('search-summary')) }),
      // The Privacy policy's opt-out link, and any of its links whose words are a bare web address
      optOut: () => p.ev((pg) => { var a = document.querySelector(pg + ' a[href*="gaoptout"]'); return { text: a.textContent, href: a.getAttribute('href'), target: a.target, bare: [].filter.call(document.querySelectorAll(pg + ' a'), (e) => /^https?:\/\/[^/]*google/.test(e.textContent.trim())).map((e) => e.textContent) }; }, T('page-privacy')),
      // The 404 page (it has no data-test names but the logo's): its title, headings, links, scripts, robots, every address it names
      other: () => p.ev((h, a, m, r) => ({ title: document.title, h1: [].map.call(document.querySelectorAll(h), (e) => e.textContent), links: [].map.call(document.querySelectorAll(a), (e) => [e.getAttribute('href'), e.textContent.trim()]),
        scripts: document.scripts.length, robots: (document.querySelector(m) || {}).content, refs: [].map.call(document.querySelectorAll(r), (e) => e.getAttribute('href') || e.getAttribute('src')),
        font: getComputedStyle(document.body).fontFamily, wide: document.documentElement.scrollWidth > innerWidth }), 'h1', 'a', 'meta[name="robots"]', '[href],[src]'),
      // The 404 page's "Search camps" link, really clicked
      searchCamps: () => p.click('a[href="/"]', 'Search camps'),
      loadError: () => p.until(() => /Could not load camp data/.test(document.body.textContent), 'the load error'),
      campGone: () => shown(T('camp-gone'), '"This camp isn’t listed anymore"'),
      homeShown: () => p.until((x) => { var e = document.querySelector(x); return e && e.getClientRects().length; }, 'the home page', T('home-view')),
    },
    // ---- Session 42: own plans (not camps) ----
    plans: {
      button: () => oneText(T('add-own-plan')),
      async open() { await go('calendar'); await p.click(T('add-own-plan')); await untilOpen('own plan'); },
      async fill({ title, start: a, end: b, note } = {}) { if (title != null) await p.fill(T('own-plan-title'), title); if (a) await pickDate('own-plan-start', a); if (b) await pickDate('own-plan-end', b); if (note != null) await p.fill(T('own-plan-note'), note); },
      children: () => p.ev((x) => [].map.call(document.querySelectorAll(x), (b) => b.textContent.trim() + (b.getAttribute('aria-pressed') === 'true' ? ' ✓' : '')), T('own-plan-child')),
      tapChild: (name) => clickNamed(T('own-plan-child'), name),
      async save() { await start(); await p.click(T('own-plan-save')); return message(); },
      // Opens the form, fills it in and saves; returns the message
      async add(o) { await this.open(); await this.fill(o); const m = await this.save(); await untilClosed('own plan'); return m; },
      // A tap on "Add" that must be refused in the form: the words, and what is marked
      async refused() { await p.click(T('own-plan-save')); await shown(T('own-plan-error')); return { says: await text(T('own-plan-error')), marked: await p.ev(() => [].map.call(document.querySelectorAll('[aria-invalid="true"]'), (e) => e.dataset.test)), focus: await p.ev(() => document.activeElement.dataset.test) }; },
      doubleTap: async () => { await start(); await p.ev((x) => { var b = document.querySelector(x); b.click(); b.click(); }, T('own-plan-save')); return message(); },
      busy: () => p.ev((...l) => l.map((x) => document.querySelector(x).disabled), T('own-plan-save'), T('own-plan-cancel'), `${T('own-plan-form')} .sheet-head .iconbtn`),
      tapSave: async () => { await start(); await p.click(T('own-plan-save')); },
      cancel: async () => { await p.click(T('own-plan-cancel')); await p.sleep(60); }, close: async () => { await p.click(T('own-plan-close')); await p.sleep(60); },
      discard: async () => { await p.click(T('discard-yes')); await p.sleep(80); }, discardText: () => oneText(T('discard-ask')),
      isOpen: () => visible(`${T('own-plan-form')},${T('own-plan-popup')}`),
      async openEntry(title, i = 0) { await go('calendar'); const at = await p.until((x, nm, n) => { var l = [].filter.call(document.querySelectorAll(x), (e) => e.querySelector(nm).textContent.trim() === n); return l.length && l.map((e) => [].indexOf.call(document.querySelectorAll(x), e) + 1); }, `the plan "${title}"`, T('calendar-entry'), T('entry-name'), title);
        await p.ev((x, k) => document.querySelectorAll(x)[k].click(), T('calendar-entry'), at[i] - 1); },
      chooser: async () => { await shown(T('choose-entry')); return { title: await text(`${T('choose-entry')} ${T('sheet-title')}`), kids: await texts(T('choose-entry-kid')) }; },
      choose: async (name) => { await clickNamed(T('choose-entry-kid'), name); await untilOpen('own plan entry'); },
      // The open plan's window: its fields and every button under them
      window: async () => { await untilOpen('own plan entry'); return { heading: await text(`${T('own-plan-popup')} ${T('sheet-title')}`), who: await text(T('own-plan-for')), title: await value(T('own-plan-title')), start: await value(T('own-plan-start')), end: await value(T('own-plan-end')), note: await value(T('own-plan-note')), overlap: await oneText(T('own-plan-overlap')),
        buttons: await p.ev((x) => [].filter.call(document.querySelectorAll(x + ' button'), (b) => b.getClientRects().length && !/-open$/.test(b.dataset.test)).map((b) => b.textContent.trim()), `${T('own-plan-popup')} ${T('sheet-body')}`), campThings: await p.ev((x) => /register|sign up|camp page/i.test(document.querySelector(x).textContent), T('own-plan-popup')) }; },
      async edit(title, o) { await this.openEntry(title); await untilOpen('own plan entry'); await this.fill(o); return this.save(); },
      async remove(title) { await this.openEntry(title); await untilOpen('own plan entry'); await start(); await p.click(T('own-plan-remove')); return message(); },
      calendarFile: () => p.ev((x) => { var out, B = window.Blob; window.Blob = function (parts, o) { out = parts[0]; return new B(parts, o); }; var a = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {}; try { document.querySelector(x).click(); } finally { window.Blob = B; HTMLAnchorElement.prototype.click = a; } return out; }, T('own-plan-ics')),
      // Every card, week by week: { 'Jul 5–9': ['My own plan | Grandma | Mon–Fri · Jul 5–9', ...] }; the last item 'Open week', 'Open for everyone' or 'Nothing yet for Leo'
      weeks: () => p.ev((wk, lb, en, nm, dt, ov, gp) => { var out = {}; document.querySelectorAll(wk).forEach((w) => { var l = [].map.call(w.querySelectorAll(en), (e) => e.querySelector(nm).textContent.trim() + ' | ' + e.querySelector(dt).parentNode.textContent.trim() + (e.querySelector(ov) ? ' | overlap' : '')); w.querySelectorAll(gp).forEach((g) => l.push(g.firstElementChild.textContent.trim())); if (w.querySelector(en)) out[w.querySelector(lb).textContent.trim()] = l; }); return out; }, T('calendar-week'), T('week-label'), T('calendar-entry'), T('entry-name'), T('entry-dates'), T('entry-overlap'), `${T('calendar-open-week')},${T('kids-gap')}`),
      looks: () => p.ev((en, own, kd, lk) => [].filter.call(document.querySelectorAll(en), (e) => e.querySelector(own)).map((e) => ({ bg: getComputedStyle(e.parentNode).backgroundColor, pill: e.querySelector(own).textContent, links: e.parentNode.querySelectorAll(lk).length, kids: [].map.call(e.querySelectorAll(kd), (k) => k.textContent.trim()) })), T('calendar-entry'), T('entry-own'), T('kid'), 'a[href]'),
      stored: async () => (await p.stored('user_own_plans')).map((r) => [r.title, r.start_date, r.end_date, r.notes]),
      changeStored: (set) => p.ev((o) => { var d = JSON.parse(localStorage.getItem('__fake_db')); if (o) d.tables.user_own_plans.forEach((r) => Object.assign(r, o)); else d.tables.user_own_plans = []; localStorage.setItem('__fake_db', JSON.stringify(d)); }, set),
      paste: async (title, note) => { await p.paste(T('own-plan-title'), title); await p.paste(T('own-plan-note'), note); },
      // The stand-in's rules for the table, as in session42-2-own-plans-2026-12-23.sql
      rules: () => p.ev(async () => {
        var c = window.supabase.createClient('x', 'y'), J = '2027-07-05', x = (n) => 'é'.repeat(n), code = async (q) => { var e = (await q).error; if (!e) return null; var m = /constraint "user_own_plans_(.*)"/.exec(e.message); return e.code + (m ? ' ' + m[1] : ''); };
        var join = async (email) => { var u = (await c.auth.signUp({ email: email, password: 'secret12' })).data.user.id; return { u: u, kid: (await c.from('user_children').insert({ user_id: u, name: 'K' }).select().single()).data.id }; };
        var a = await join('a@x.test'), add = (o) => code(c.from('user_own_plans').insert(Object.assign({ user_id: a.u, child_id: a.kid, title: 'T', start_date: J, end_date: J }, o))), out = {};
        out.title200 = await add({ title: x(200) }); out.title201 = await add({ title: x(201) }); out.blank = await add({ title: '   ' }); out.note1200 = await add({ notes: x(1200) }); out.note1201 = await add({ notes: x(1201) }); out.backwards = await add({ end_date: '2027-07-04' }); out.noTitle = await add({ title: null });
        await c.auth.signOut(); var b = await join('b@x.test'); out.otherChild = await add({ user_id: b.u }); var row = (k) => ({ user_id: b.u, child_id: k, title: 'T', start_date: J, end_date: J });
        await c.from('user_own_plans').insert([row(b.kid), row(a.kid)]); out.bothOrNone = JSON.parse(localStorage.getItem('__fake_db')).tables.user_own_plans.length; out.bSees = (await c.from('user_own_plans').select('*')).data.length; out.bAsA = await add({});
        await c.auth.signOut(); out.signedOut = await code(c.from('user_own_plans').select('*')); return out; }),
      asked: () => p.ev(() => window.__fakeLog.filter((x) => /^user_own_plans/.test(x.key)).map((x) => x.key)),
      analytics: () => p.ev(() => JSON.stringify((window.dataLayer || []).map((x) => [].slice.call(x)))),
      fine: () => p.ev((x) => /“Registered” is your own note/.test(document.querySelector(x).textContent), T('calendar')),
      removeChildAsks: async (name) => { await openEditChild(name); await p.click(T('edit-child-remove')); return p.ev((x) => { for (var e = document.querySelector(x); !/^Remove /.test(e.textContent.trim()); e = e.parentNode); return e.textContent.trim().split('?')[0] + '?'; }, T('edit-child-remove-yes')); },
      overflow: () => p.ev(() => document.documentElement.scrollWidth - document.documentElement.clientWidth + [].reduce.call(document.querySelectorAll('[role="dialog"]'), (a, e) => a + Math.max(0, e.scrollWidth - e.clientWidth), 0)),
    },
    async newFamily(camp = CAMP.steve) {
      await openCamp(camp); await tapAddToCalendar(); await signUp(); await addChild('Maya', '8');
      await untilOpen('add camp'); const said = await addToCalendar('Maya', '2027-07-05', '2027-07-09'); assert.match(said, /Added/); await shown(T('page-calendar'));
    },
  };
  return page;
}
