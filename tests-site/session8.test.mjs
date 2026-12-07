// Session 8 (Dec 4, 2026): the page for camp owners. Three choices (Add my camp, Change my camp's info, Email us); both forms
// only SEND a request (Formspree; answered inside the test), nothing is written to the database. The Change form is pre-filled
// from the data already loaded and sends every value in the stored format (popcamps-sweep/OWNER_FORM_FIELD_MAP.md).
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
import { newPage, CAMP, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const CFG = { seasons: 'on' };
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { steve, umbrella, program } = CAMP, { stem, orkila, sealth } = SAMPLE;
const ADD_URL = 'https://formspree.io/f/mdapagpg', CHANGE_URL = 'https://formspree.io/f/xqegeqgl';
const DANDYLYON = [1837, 1838, 1839, 1840];
const STEM_ROWS = [['1', '2027-06-21', '2027-06-25', 'Session 1'], ['2', '2027-06-28', '2027-07-02', 'Session 2'], ['3', '2027-07-05', '2027-07-09', 'Session 3'], ['4', '2027-07-12', '2027-07-16', 'Session 4'], ['5', '2027-07-19', '2027-07-23', 'Session 5'], ['6', '2027-08-02', '2027-08-06', 'Session 6']];
const STEM_SESSIONS = STEM_ROWS.map(([id, s, e, l]) => ({ id: Number(id), start_date: s, end_date: e, label: l }));
const SENDER = { name: 'Dana Director', email: 'dana@arenasports.net', phone: '(425) 555-0100' };
// Every key a "Change my camp's info" request carries
const KEYS = ['request_type', 'camp_id', 'camp_name_original', 'season', 'source', 'submitted_at', 'display_type', 'parent_camp_id',
  'original_camp_name', 'new_camp_name', 'original_camp_type', 'new_camp_type', 'original_website_url', 'new_website_url', 'original_city_state', 'new_city_state',
  'original_age_min', 'new_age_min', 'original_age_max', 'new_age_max', 'original_hours', 'new_hours',
  'original_sessions', 'original_sessions_text', 'new_sessions', 'new_sessions_text', 'original_description', 'new_description',
  'original_ages_source', 'original_hours_source', 'closed_or_not_running', 'changed_fields', 'sender_name', 'sender_email', 'sender_phone', 'work_confirmed', 'email_check', 'summary', '_replyto', '_subject', '_gotcha'];

// ---------------- the owner page ----------------
t('the menu says "For camp owners" (computer and phone menu); it opens the owner page', CFG, async (p) => {
  assert.deepEqual(await p.campOwner.navLabels(), ['For camp owners', 'For camp owners']);
  await p.campOwner.openPage(); assert.equal(await p.pageShown('portal'), true);
  await p.resize(1280, 800); await p.go('search'); await p.campOwner.openPage(); assert.equal(await p.pageShown('portal'), true);
});
t('the owner page: "For camp owners", "What would you like to do?", exactly three choices with their buttons; "Email us" writes to hello@popcamps.one, subject "Something else"', CFG, async (p) => {
  await p.campOwner.openPage(); const h = await p.campOwner.home();
  // Session 16: no small label above the title any more (the heading comes first)
  assert.deepEqual([h.above, h.heading, h.question], [0, 'For camp owners', 'What would you like to do?']);
  assert.deepEqual(h.choices.map((c) => [c.title, c.line, c.button, c.href]), [
    ['My camp is not on PopCamps', 'Add your camp to the directory.', 'Add my camp', null],
    ['My camp is on PopCamps', "Tell us what should change on your camp's page.", "Change my camp's info", null],
    ['Something else', 'A question, a problem, or a camp that should come off the site.', 'Email us', 'mailto:hello@popcamps.one?subject=Something%20else']]);
  assert.ok(h.choices.every((c) => c.height >= 44), 'buttons at least 44 px');
  assert.doesNotMatch(h.text, /log ?in|(?<!need an )account|claim|request access|remove my camp|business day|within \d|24 hours/i, 'no login, claim or timelines on the owner page');
});
for (const [w, hgt, big, small] of [[390, 844, 34, 17], [1280, 800, 44, 19]]) {
  t(`the owner page at ${w} px: the heading is the largest text (${big} px), the question ${small} px; the words never touch the drawing; nothing wider than the screen`, CFG, async (p) => {
    await p.resize(w, hgt); await p.campOwner.openPage();
    assert.deepEqual((await p.campOwner.home()).sizes, [big, small]);
    const l = await p.campOwner.layout(); assert.equal(l.overlap, false); assert.equal(l.fits, true);
  });
}
t('no mail app: the address is shown, and "Copy email address" copies it and says "Email address copied" in the message bubble', CFG, async (p) => {
  // Session 16: the dark message bubble says "Email address copied" (was the small grey "Copied")
  await p.campOwner.openPage(); assert.deepEqual(await p.campOwner.copyEmail(), { address: 'hello@popcamps.one', said: 'Email address copied', small: '', copied: 'hello@popcamps.one' });
});
t('the private address #admin-login still opens the admin sign-in (and only there: never on the owner page)', CFG, async (p) => {
  await p.campOwner.openPage(); assert.equal(await p.campOwner.adminLoginShown(), false);
  await p.open({ hash: '#admin-login', ready: false }); assert.equal(await p.campOwner.adminLoginShown(), true);
});

// ---------------- Add my camp ----------------
t('Add my camp: each missing or wrong field is said under it; nothing is sent', CFG, async (p) => {
  await p.campOwner.openAdd();
  let r = await p.campOwner.sendAdd();
  assert.deepEqual(r.problems, ['Please enter your camp’s name.', 'Please enter your camp’s website.', 'Please enter your name.', 'Please enter your work email.']);
  assert.equal(r.error, 'Please fix the 4 problems marked in red, then send again.'); assert.equal(r.thanks, null);
  r = await p.campOwner.sendAdd({ name: 'Wildwood Ranch', website: 'wildwood', sender: 'Jo', email: 'jo@wildwood' });
  assert.deepEqual(r.problems, ["Enter your camp's website, for example mycamp.org", 'Please check your email address.']); assert.deepEqual(r.sent, []);
});
t('Add my camp: sent to the List Your Camp form with request_type=add_camp and the spam trap; then "Thanks, Jo." and a way back', CFG, async (p) => {
  await p.campOwner.openAdd();
  const r = await p.campOwner.sendAdd({ name: '  Wildwood   Ranch ', website: 'https://wildwood.org/camp', sender: 'Jo Park', email: 'jo@wildwood.org' });
  assert.equal(r.thanks, 'Thanks, Jo.'); assert.equal(r.sent.length, 1); assert.equal(r.sent[0].url, ADD_URL);
  const { submitted_at: at, ...body } = r.sent[0].body; assert.ok(Date.now() - Date.parse(at) < 60000, 'an ISO time');
  assert.deepEqual(body, { request_type: 'add_camp', camp_name: 'Wildwood Ranch', website_url: 'https://wildwood.org/camp', sender_name: 'Jo Park', sender_email: 'jo@wildwood.org', work_confirmed: 'yes', _replyto: 'jo@wildwood.org', _subject: 'Add my camp: Wildwood Ranch', _gotcha: '' });
});
t('Add my camp: "Already listed? Tap your camp." under the name, at most 3, from the camps already loaded; tapping one opens the Change form for it; no box when nothing matches', CFG, async (p) => {
  await p.campOwner.openAdd();
  assert.deepEqual(await p.campOwner.typeAddName('S'), null, 'one letter: nothing yet');
  const m = await p.campOwner.typeAddName('Steve and Kates'); assert.equal(m.head, 'Already listed? Tap your camp.'); assert.deepEqual(m.ids, [steve.id]); assert.match(m.rows[0], /^Steve & Kate's Camp\s*Seattle\s*This is my camp$/);
  assert.equal((await p.campOwner.typeAddName('camp')).ids.length, 3, 'at most 3');
  assert.equal(await p.campOwner.typeAddName('Wildwood Ranch'), null, 'no match: no box');
  await p.campOwner.typeAddName('Steve'); await p.campOwner.tapAddMatch(steve); assert.equal((await p.campOwner.read()).camp, steve.name);
});

// ---------------- camp-name matching (one matcher: the Add box and the Change search) ----------------
t('camp search: partial names, any word order, "camp" left out, apostrophes and "&", one-letter typos, city only', CFG, async (p) => {
  await p.campOwner.openChange(); const ids = async (q) => (await p.campOwner.search(q)).ids;
  assert.deepEqual((await ids('dandy')).sort(), DANDYLYON, 'partial name');
  assert.equal((await ids('orkila ymca'))[0], orkila.id, 'words in another order');
  assert.deepEqual(await ids('steve kate'), [steve.id], 'without "camp" or the "s"');
  assert.deepEqual(await ids("Steve & Kate's Camp"), [steve.id], 'apostrophe and &');
  assert.deepEqual(await ids('steve and kates'), [steve.id], '"and" for "&", no apostrophe');
  assert.deepEqual(await ids('Orkilla'), [orkila.id], 'one letter too many');
  assert.deepEqual(await ids('Sealht'), [sealth.id], 'two letters swapped');
  assert.deepEqual(await ids('Issaquah'), [stem.id], 'city only');
  assert.deepEqual((await ids('Shoreline')).sort(), DANDYLYON, 'city only: an umbrella and its programs');
  assert.deepEqual(await ids('Arena Sports STEM Issaquah'), [stem.id]);
  assert.equal((await ids('camp')).length, 8, 'only a filler word: it is used; at most 8');
});
t('camp search: no match says so and leads to the Add form; punctuation only and one letter show nothing', CFG, async (p) => {
  await p.campOwner.openChange();
  assert.deepEqual(await p.campOwner.search('Zzqx Ranch'), { ids: [], noMatch: 'No match. Try fewer words, or add your camp.' });
  assert.deepEqual(await p.campOwner.search('&& -- !!'), { ids: [], noMatch: null });
  assert.deepEqual(await p.campOwner.search('a'), { ids: [], noMatch: null });
  await p.campOwner.search('Zzqx'); await p.campOwner.noMatchAdd();
});

// ---------------- Change my camp's info ----------------
t('the Change form opens pre-filled with what the site has now: listing fields, 2027 ages, hours and the six 2027 sessions (never last summer\'s dates)', CFG, async (p) => {
  await p.campOwner.choose('STEM Camp – Issaquah', stem);
  const f = await p.campOwner.read();
  assert.equal(f.camp, stem.name);
  assert.deepEqual(f.fields, { camp_name: stem.name, camp_type: 'STEM', camp_type_2: '', website_url: 'https://www.arenasports.net/camps/summer-camp/', city_state: 'Issaquah', age_min: '3.5', age_max: '11', hours_start: '09:00', hours_end: '15:00', description: '' });
  assert.deepEqual(f.sessions, STEM_ROWS); assert.equal(f.closed, false); assert.equal(f.hoursNow, null);
  assert.deepEqual(await p.campOwner.confirmBox('change'), { text: 'I confirm I work at this camp.', checked: false, type: 'checkbox' }, 'Session 9: a checkbox, not a sentence');
  await p.campOwner.switchCamp(); assert.equal((await p.campOwner.search('Sealth')).ids[0], sealth.id, '"Change camp" goes back to the search');
});
t('a camp with only last summer\'s hours: they are pre-filled ("8:30am–3:30pm" → 08:30 and 15:30) and named as 2026 in the request', CFG, async (p) => {
  await p.campOwner.choose('Camp Sealth', sealth);
  const f = await p.campOwner.read(); assert.deepEqual([f.fields.hours_start, f.fields.hours_end, f.sessions.length], ['08:30', '15:30', 2]);
  await p.campOwner.tickClosed(); const r = await p.campOwner.sendChange(SENDER); const b = r.sent[0].body;
  assert.deepEqual([b.original_hours, b.new_hours, b.original_hours_source, b.original_ages_source, b.changed_fields], ['8:30am–3:30pm', '8:30am–3:30pm', 'camps (2026 listing)', 'camps (2026 listing)', 'closed_or_not_running']);
});
t('nothing changed: "Change at least one thing before sending."; nothing sent. Ticking "closed or not running" alone is enough', CFG, async (p) => {
  await p.campOwner.choose('Issaquah', stem);
  let r = await p.campOwner.sendChange(SENDER); assert.equal(r.error, 'Change at least one thing before sending.'); assert.deepEqual(r.sent, []);
  await p.campOwner.tickClosed(); r = await p.campOwner.sendChange();
  assert.equal(r.thanks, 'Thanks, Dana.');
  const b = r.sent[0].body; assert.deepEqual([b.closed_or_not_running, b.changed_fields, b.summary], [true, 'closed_or_not_running', 'Closed or not running: yes\nEmail check: Email matches camp website']);
});
t('the request: every key, each value in the stored format (ages as numbers, "8:30am–3:30pm", ISO session dates plus the site\'s own date text), only the changed fields listed, and the summary P reads first', CFG, async (p) => {
  await p.campOwner.choose('Issaquah', stem);
  await p.campOwner.set({ camp_name: 'Arena  STEM Camp – Issaquah ', camp_type_2: 'Outdoor / Nature', age_min: '5', age_max: '12', hours_start: '08:30', hours_end: '15:30', description: 'Robots,\ncoding and   soccer.' });
  await p.campOwner.removeSession(6); await p.campOwner.addSession({ start: '2027-08-09', end: '2027-08-13' });
  const r = await p.campOwner.sendChange(SENDER);
  assert.equal(r.thanks, 'Thanks, Dana.'); assert.equal(r.sent[0].url, CHANGE_URL);
  const b = r.sent[0].body; assert.deepEqual(Object.keys(b).sort(), [...KEYS].sort()); assert.ok(Date.now() - Date.parse(b.submitted_at) < 60000);
  const newSessions = [...STEM_SESSIONS.slice(0, 5), { start_date: '2027-08-09', end_date: '2027-08-13' }];
  assert.deepEqual({ ...b, submitted_at: null }, {
    request_type: 'change_camp_info', camp_id: 36, camp_name_original: stem.name, season: 2027, source: 'owner_page', submitted_at: null, display_type: 'standard', parent_camp_id: '',
    original_camp_name: stem.name, new_camp_name: 'Arena STEM Camp – Issaquah', original_camp_type: 'STEM', new_camp_type: 'STEM, Outdoor / Nature',
    original_website_url: 'https://www.arenasports.net/camps/summer-camp/', new_website_url: 'https://www.arenasports.net/camps/summer-camp/', original_city_state: 'Issaquah, WA', new_city_state: 'Issaquah, WA',
    original_age_min: 3.5, new_age_min: 5, original_age_max: 11, new_age_max: 12, original_hours: '9am–3pm', new_hours: '8:30am–3:30pm',
    original_sessions: JSON.stringify(STEM_SESSIONS), original_sessions_text: 'Jun 21–25, Jun 28–Jul 2, Jul 5–9, Jul 12–16, Jul 19–23, Aug 2–6',
    new_sessions: JSON.stringify(newSessions), new_sessions_text: 'Jun 21–25, Jun 28–Jul 2, Jul 5–9, Jul 12–16, Jul 19–23, Aug 9–13',
    original_description: '', new_description: 'Robots, coding and soccer.', original_ages_source: 'camp_sessions 2027', original_hours_source: 'camp_seasons / camp_sessions 2027',
    closed_or_not_running: false, changed_fields: 'camp_name,camp_type,description,age_min,age_max,hours,sessions',
    sender_name: 'Dana Director', sender_email: 'dana@arenasports.net', sender_phone: '(425) 555-0100', work_confirmed: 'yes', email_check: 'Email matches camp website',
    summary: ['Camp name: Arena Sports + STEM Camp – Issaquah -> Arena STEM Camp – Issaquah', 'Camp type: STEM -> STEM, Outdoor / Nature', 'Description: (empty) -> Robots, coding and soccer.', 'Youngest age: 3.5 -> 5', 'Oldest age: 11 -> 12', 'Daily hours: 9am–3pm -> 8:30am–3:30pm',
      'Session dates: Jun 21–25, Jun 28–Jul 2, Jul 5–9, Jul 12–16, Jul 19–23, Aug 2–6 -> Jun 21–25, Jun 28–Jul 2, Jul 5–9, Jul 12–16, Jul 19–23, Aug 9–13', 'Email check: Email matches camp website'].join('\n'),
    _replyto: 'dana@arenasports.net', _subject: `Change camp info: ${stem.name} (id 36)`, _gotcha: '' });
});
t('a city typed as "Bellevue, Washington" is sent as "Bellevue, WA"; changing a session\'s dates keeps its id and label', CFG, async (p) => {
  await p.campOwner.choose('Issaquah', stem);
  await p.campOwner.set({ city_state: ' Bellevue,  Washington' }); await p.campOwner.setSession(1, { end: '2027-06-24' });
  const b = (await p.campOwner.sendChange(SENDER)).sent[0].body;
  assert.equal(b.new_city_state, 'Bellevue, WA'); assert.equal(b.changed_fields, 'city_state,sessions');
  assert.deepEqual(JSON.parse(b.new_sessions)[0], { id: 1, start_date: '2027-06-21', end_date: '2027-06-24', label: 'Session 1' }); assert.match(b.new_sessions_text, /^Jun 21–24, /);
});
for (const [email, check] of [['dana@arenasports.net', 'Email matches camp website'], ['dana@mail.arenasports.net', 'Email matches camp website'], ['dana@gmail.com', 'Needs checking'], ['dana@outlook.com', 'Needs checking'], ['dana@otherplace.org', 'Needs checking']]) {
  t(`email_check: ${email} → "${check}" (camp website www.arenasports.net)`, CFG, async (p) => {
    await p.campOwner.choose('Issaquah', stem); await p.campOwner.tickClosed();
    const b = (await p.campOwner.sendChange({ ...SENDER, email })).sent[0].body; assert.equal(b.email_check, check); assert.match(b.summary, new RegExp(`Email check: ${check}$`));
  });
}
t('before sending: a cleared name or city, a website that is not a web address, ages outside 0–21 or youngest above oldest, one time only, a session ending before it starts, no sender: each said under its field; nothing sent', CFG, async (p) => {
  await p.campOwner.choose('Issaquah', stem);
  await p.campOwner.set({ camp_name: ' ', website_url: 'arena sports', city_state: '', age_min: '12', age_max: '5', hours_start: '', hours_end: '16:00' });
  await p.campOwner.setSession(1, { start: '2027-06-28' });
  let r = await p.campOwner.sendChange();
  assert.deepEqual(r.problems, ['Please keep a camp name.', "Enter your camp's website, for example mycamp.org", 'Please enter the city.', 'The youngest age can’t be above the oldest age.', 'Please fill in both times.',
    'The end date can’t be before the start date.', 'Please enter your name.', 'Please enter your work email.']);
  assert.equal(r.error, 'Please fix the 8 problems marked in red, then send again.'); assert.deepEqual(r.sent, []);
  await p.campOwner.set({ age_min: '22', age_max: '3.3', hours_start: '17:00' });
  r = await p.campOwner.sendChange({ name: 'Dana', email: 'dana@arenasports' });
  assert.ok(r.problems.includes('Ages must be from 0 to 21.') && r.problems.includes('Use whole or half years (3.5 = 3½).') && r.problems.includes('The end time must be after the start time.') && r.problems.includes('Please check your email address.'), String(r.problems));
});
t('sending fails (no connection, or the form service refuses): a clear message, everything typed is kept; sending again works', CFG, async (p) => {
  await p.campOwner.choose('Issaquah', stem); await p.campOwner.set({ description: 'New words.' });
  let r = await p.campOwner.sendChange({ ...SENDER, status: 0 });
  assert.equal(r.thanks, null); assert.equal(r.error, 'Your request wasn’t sent. Please check your connection and try again.');
  assert.equal((await p.campOwner.read()).fields.description, 'New words.'); assert.deepEqual(await p.campOwner.senderValues(), [SENDER.name, SENDER.email]);
  r = await p.campOwner.sendChange({ status: 500 }); assert.equal(r.thanks, null);
  r = await p.campOwner.sendChange({ status: 200 }); assert.equal(r.thanks, 'Thanks, Dana.'); assert.equal(r.sent.length, 3);
});
t('an umbrella: only the camp-wide fields; its programs are listed, and choosing one opens that program\'s own form (its 2027 hours, "Part of", parent_camp_id)', CFG, async (p) => {
  await p.campOwner.choose('Dandylyon Drama', umbrella);
  const u = await p.campOwner.read();
  assert.deepEqual(Object.keys(u.fields), ['camp_name', 'camp_type', 'camp_type_2', 'website_url', 'city_state', 'description']); assert.deepEqual(u.programs, [1838, 1839, 1840]); assert.deepEqual(u.sessions, []);
  await p.campOwner.tickClosed(); const ub = (await p.campOwner.sendChange(SENDER)).sent[0].body;
  assert.deepEqual([ub.display_type, ub.original_hours, ub.new_sessions_text, ub.not_offered], ['umbrella', '', '', 'age_min,age_max,hours,sessions (an umbrella: these are set on each program)']);
  await p.campOwner.choose('Dandylyon Drama', umbrella); await p.campOwner.chooseProgram(program);
  const f = await p.campOwner.read(); assert.deepEqual([f.fields.hours_start, f.fields.hours_end], ['09:00', '12:00']);
  await p.campOwner.tickClosed(); const b = (await p.campOwner.sendChange({ ...SENDER, email: 'jo@dandylyondrama.org' })).sent.at(-1).body;
  assert.deepEqual([b.camp_id, b.display_type, b.parent_camp_id, b.original_hours, b.email_check], [1838, 'sub-program', 'Dandylyon Drama', '9am–12pm', 'Email matches camp website']);
});

// ---------------- the camp page ----------------
t('every camp page: under the note, "Is this your camp? Change this camp\'s info" opens the form with that camp (source camp_page); Back returns to the camp; no "Claim listing", no "Report wrong info"', CFG, async (p) => {
  await p.openCamp(stem); assert.equal(await p.campOwner.campPageLine(), "Is this your camp? Change this camp's info"); assert.equal(await p.campOwner.oldClaimShown(), false);
  assert.doesNotMatch((await p.screen()).text, /report wrong info|claim listing/i);
  await p.campOwner.fromCampPage(stem); assert.equal((await p.campOwner.read()).camp, stem.name);
  await p.campOwner.back(); assert.equal(await p.pageShown('camp'), true); assert.equal(await p.campName(), stem.name);
  await p.campOwner.fromCampPage(stem); await p.campOwner.tickClosed();
  assert.equal((await p.campOwner.sendChange(SENDER)).sent[0].body.source, 'camp_page');
  await p.openProgram(umbrella, program); await p.campOwner.fromCampPage(program); assert.equal((await p.campOwner.read()).camp, program.name);
});

// ---------------- the whole site ----------------
for (const [w, h] of [[390, 844], [1280, 800]]) {
  t(`at ${w} px: the owner page, both forms (with their problems shown) — every control named and 44 px, contrast 4.5, nothing wider than the screen`, CFG, async (p) => {
    await p.resize(w, h);
    const check = async (where) => { const a = await p.access(); assert.deepEqual(a, { unnamed: [], small: [], faint: [] }, where); assert.ok((await p.screen()).width <= w, `${where}: wider than the screen`); };
    await p.campOwner.openPage(); await check('owner page');
    await p.campOwner.openAdd(); await p.campOwner.typeAddName('Steve'); await p.campOwner.sendAdd(); await check('Add form');
    await p.campOwner.choose('Issaquah', stem); await p.campOwner.sendChange(); await check('Change form');
  });
}
test('no response times promised anywhere on the site', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /business days?|within \d+ (hours|days)|\d+ hours\b.*(reply|hear|follow)/i);
});
test('this file knows nothing about the layout either', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('./session8.test.mjs', import.meta.url), 'utf8').split("test('this file")[0], /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/);
});
