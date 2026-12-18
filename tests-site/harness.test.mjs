// The test setup itself: nothing reaches the network, the fake database behaves like the real one, and the tests know
// nothing about the site's layout.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startSite } from './harness.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
// The fake alone, on the site's page: const db = the library's client
const fake = async (cfg, fn, ...args) => { const p = await site.newPage(cfg); await p.go(`${p.origin}/`); const r = await p.ev(`async (...a) => { const db = window.supabase.createClient(); const set = (c) => localStorage.setItem('__fake_cfg', JSON.stringify(c)); const code = async (q) => { const r = await q; return r.error ? r.error.code : null; }; return (${fn})(...a); }`, ...args); await p.finish({ allowErrors: true }); return r; };

test('the site loads from the local server; every outside request is stopped and recorded', async () => {
  const p = await site.newPage(); await p.go(`${p.origin}/`);
  assert.equal(await p.ev(() => window.__FAKE_CAMPS.length), 20);
  assert.equal(await p.ev(() => fetch('https://ikhvkrbwwnapeofqpxdb.supabase.co/rest/v1/camps').then(() => 'reached', () => 'stopped')), 'stopped');
  assert.equal(p.blocked.filter((u) => u.includes('supabase.co')).length, 1, 'and it is recorded');
  p.blocked.length = 0; await p.finish();
});
test('the site\'s font, Plus Jakarta Sans, comes from tests-site/fonts/: widths are measured as on popcamps.one (Session 39a)', async () => {
  const html = process.env.SITE_INDEX ? fs.readFileSync(process.env.SITE_INDEX, 'utf8') : read('../index.html');
  assert.match(html, /https:\/\/fonts\.googleapis\.com\/css2\?family=Plus\+Jakarta\+Sans:/, 'the page still asks for this font'); assert.match(html, /--font:'Plus Jakarta Sans',/);
  const p = await site.newPage(); await p.go(`${p.origin}/`);
  assert.equal(await p.ev(() => document.fonts.check('600 14px "Plus Jakarta Sans"') && document.fonts.check('700 21px "Plus Jakarta Sans"') && document.fonts.check('400 16px "Plus Jakarta Sans"')), true, 'loaded');
  assert.deepEqual(p.blocked.filter((u) => /fonts\.(googleapis|gstatic)\.com/.test(u)), [], 'no font address stopped');
  await p.finish();
});
test('the fake: own rows only, insert refused when signed out, queries run only when awaited, failures can be simulated', async () => {
  const r = await fake({}, async () => {
    var out = {}, A = 'a@x.test', B = 'b@x.test', nobody = crypto.randomUUID();
    out.signedOut = await code(db.from('user_children').insert({ user_id: nobody, name: 'n' }));
    var a = (await db.auth.signUp({ email: A, password: 'secret12' })).data.user;
    await db.from('user_children').insert({ user_id: a.id, name: 'Maya' });
    db.from('user_children').insert({ user_id: a.id, name: 'never sent' });
    await db.auth.signOut(); var b = (await db.auth.signUp({ email: B, password: 'secret12' })).data.user;
    out.bSees = (await db.from('user_children').select('*')).data.length;
    out.bForA = await code(db.from('user_children').insert({ user_id: a.id, name: 'x' }));
    await db.from('user_children').delete().eq('user_id', a.id); await db.from('user_children').update({ name: 'changed' }).eq('user_id', a.id);
    await db.from('user_children').insert({ user_id: b.id, name: 'Leo' });
    out.giveAway = await code(db.from('user_children').update({ user_id: a.id }).eq('name', 'Leo'));
    await db.auth.signOut(); await db.auth.signInWithPassword({ email: A, password: 'secret12' });
    out.aSees = (await db.from('user_children').select('*')).data.map(function (x) { return x.name; });
    set({ fail: { 'user_children.insert': 1 } });
    out.fail = (await db.from('user_children').insert({ user_id: a.id, name: 'y' })).error.message;
    out.then = await code(db.from('user_children').insert({ user_id: a.id, name: 'y' }));
    out.wrong = (await db.auth.signInWithPassword({ email: A, password: 'nope' })).error.message;
    out.session = !!(await db.auth.getSession()).data.session;
    return out;
  });
  assert.deepEqual(r, { signedOut: '42501', bSees: 0, bForA: '42501', giveAway: '42501', aSees: ['Maya'], fail: 'simulated failure', then: null, wrong: 'Invalid login credentials', session: true });
});
test('the fake: primary keys, NOT NULL, types, foreign keys and defaults, as in the schema snapshot', async () => {
  const r = await fake({}, async () => {
    var out = {}, u = (await db.auth.signUp({ email: 'a@x.test', password: 'secret12' })).data.user, nobody = crypto.randomUUID();
    var kid = (await db.from('user_children').insert({ user_id: u.id, name: 'Maya' }).select().single()).data;
    out.kid = [kid.age, kid.emoji, kid.sort_order, !!kid.created_at, /^[0-9a-f-]{36}$/.test(kid.id)];
    out.kidCols = Object.keys(kid).sort();
    out.noName = await code(db.from('user_children').insert({ user_id: u.id }));
    out.nameEmptied = await code(db.from('user_children').update({ name: null }).eq('id', kid.id));
    out.sameKidId = await code(db.from('user_children').insert({ id: kid.id, user_id: u.id, name: 'x' }));
    out.profile = await code(db.from('user_profiles').insert({ id: u.id })); out.profileTwice = await code(db.from('user_profiles').insert({ id: u.id }));
    out.save = await code(db.from('user_saved_camps').insert({ user_id: u.id, camp_supabase_id: 8 })); out.saveTwice = await code(db.from('user_saved_camps').insert({ user_id: u.id, camp_supabase_id: 8 }));
    out.saveNoCamp = await code(db.from('user_saved_camps').insert({ user_id: u.id })); out.savedCols = Object.keys((await db.from('user_saved_camps').select('*')).data[0]).sort();
    var s = (x) => db.from('user_schedules').insert(Object.assign({ user_id: u.id, child_id: kid.id, camp_supabase_id: 8 }, x));
    var row = (await s({}).select().single()).data; out.row = [row.registered, row.custom_dates, row.notes, /^[0-9a-f-]{36}$/.test(row.id)]; out.rowCols = Object.keys(row).sort();
    out.noChild = await code(s({ child_id: null, camp_supabase_id: 9 })); out.noCamp = await code(s({ camp_supabase_id: null }));
    out.strangerChild = await code(s({ child_id: nobody, camp_supabase_id: 9 })); out.notAnId = await code(s({ child_id: 'emma', camp_supabase_id: 9 })); out.campText = await code(s({ camp_supabase_id: 'eight' }));
    out.unknownColumn = await code(s({ camp_supabase_id: 9, price: 1 })); out.unknownFilter = await code(db.from('user_schedules').select('*').eq('price', 1));
    out.sameRowId = await code(s({ id: row.id, camp_supabase_id: 9 }));
    out.stored = (await db.from('user_schedules').select('*')).data.length;
    return out;
  });
  assert.deepEqual(r, { kid: [null, null, 0, true, true], kidCols: ['age', 'created_at', 'emoji', 'id', 'name', 'sort_order', 'user_id'], noName: '23502', nameEmptied: '23502', sameKidId: '23505', profile: null, profileTwice: '23505', save: null, saveTwice: '23505', saveNoCamp: '23502',
    savedCols: ['camp_name', 'camp_supabase_id', 'created_at', 'user_id'], row: [false, null, null, true], rowCols: ['camp_name', 'camp_supabase_id', 'child_id', 'created_at', 'custom_dates', 'id', 'notes', 'registered', 'session_id', 'user_id'], noChild: '23502', noCamp: '23502', strangerChild: '23503', notAnId: '22P02', campText: '22P02', unknownColumn: 'PGRST204', unknownFilter: '42703', sameRowId: '23505', stored: 1 });
});
test('the fake: the unique rule of user_schedules, old and new', async () => {
  const run = (rule) => fake({ schedulesUnique: rule }, async () => {
    var u = (await db.auth.signUp({ email: 'a@x.test', password: 'secret12' })).data.user, kid = [];
    for (var n of ['Maya', 'Leo']) kid.push((await db.from('user_children').insert({ user_id: u.id, name: n }).select().single()).data.id);
    var add = (k, camp, d) => code(db.from('user_schedules').insert({ user_id: u.id, child_id: kid[k], camp_supabase_id: camp, custom_dates: d })), out = {};
    out.first = await add(0, 8, 'A'); out.sameAgain = await add(0, 8, 'A'); out.otherWeek = await add(0, 8, 'B'); out.otherChild = await add(1, 8, 'A'); out.otherCamp = await add(0, 9, 'A');
    out.noDates = [await add(0, 10, null), await add(0, 10, null)];   // empty values are never equal in a unique rule
    out.ontoAnother = out.otherWeek ? null : await code(db.from('user_schedules').update({ custom_dates: 'A' }).eq('custom_dates', 'B'));
    out.message = (await db.from('user_schedules').insert({ user_id: u.id, child_id: kid[0], camp_supabase_id: 8, custom_dates: 'A' })).error.message.match(/"(.*)"/)[1]; return out;
  });
  assert.deepEqual(await run('old'), { first: null, sameAgain: '23505', otherWeek: '23505', otherChild: null, otherCamp: null, noDates: [null, '23505'], ontoAnother: null, message: 'user_schedules_child_id_camp_supabase_id_key' });
  assert.deepEqual(await run('new'), { first: null, sameAgain: '23505', otherWeek: null, otherChild: null, otherCamp: null, noDates: [null, null], ontoAnother: '23505', message: 'user_schedules_child_id_camp_supabase_id_custom_dates_key' });
});
test('the fake: deleting a child deletes its calendar rows; deleting a login deletes everything of that person, and nothing of others', async () => {
  const r = await fake({}, async () => {
    var family = async (email) => { var u = (await db.auth.signUp({ email: email, password: 'secret12' })).data.user; await db.from('user_profiles').insert({ id: u.id }); await db.from('user_saved_camps').insert({ user_id: u.id, camp_supabase_id: 8 });
      for (var n of ['Maya', 'Leo']) { var k = (await db.from('user_children').insert({ user_id: u.id, name: n }).select().single()).data; await db.from('user_schedules').insert({ user_id: u.id, child_id: k.id, camp_supabase_id: 8 }); } };
    var counts = () => { var d = JSON.parse(localStorage.getItem('__fake_db')); return [d.users.length].concat(['user_profiles', 'user_saved_camps', 'user_children', 'user_schedules'].map((x) => d.tables[x].length)); }, out = [];
    await family('a@x.test'); await db.auth.signOut(); await family('b@x.test'); out.push(counts());
    await db.from('user_children').delete().eq('name', 'Maya'); out.push(counts()); window.__fakeAdmin.deleteUser('b@x.test'); out.push(counts());
    out.push(await code(db.from('user_children').insert({ user_id: (await db.auth.getSession()).data.session.user.id, name: 'late' }))); return out;
  });
  assert.deepEqual(r, [[2, 2, 2, 4, 4], [2, 2, 2, 3, 3], [1, 1, 1, 2, 2], '23503']);
});
test('the fake: the listing, the 2027 tables and the camp-owner tables follow the live rules (since Dec 1, 2026; rules: \'before\' = the ones before)', async () => {
  const r = await fake({ seasons: 'on', rules: 'before' }, async () => {
    var out = {}, n = (q) => q.then((x) => (x.error ? x.error.code : x.data.length));
    out.visitorReads = [await n(db.from('camps').select('id')), await n(db.from('camp_seasons').select('id')), await n(db.from('camp_sessions').select('id'))];
    out.visitorWrites = [await n(db.from('camps').update({ hours: 'x' }).eq('id', 8).select('id')), await n(db.from('camp_seasons').insert({ camp_id: 2, season_year: 2027, status: 'not_posted' }).select('id')), await n(db.from('camp_sessions').delete().eq('id', 1).select('id'))];
    var a = (await db.auth.signUp({ email: 'a@x.test', password: 'secret12' })).data.user;
    out.ownRequest = await n(db.from('camp_edit_requests').insert({ camp_id: 8, user_id: a.id, status: 'pending', edits: {} }).select('id'));
    out.forSomeoneElse = await n(db.from('camp_edit_requests').insert({ camp_id: 8, user_id: crypto.randomUUID(), status: 'pending', edits: {} }));
    out.userWrites = [await n(db.from('camp_edit_requests').update({ status: 'approved' }).eq('camp_id', 8).select('id')), await n(db.from('camp_sessions').update({ label: 'x' }).eq('id', 1).select('id')), await n(db.from('camps').update({ hours: 'x' }).eq('id', 8).select('id'))];
    set({ seasons: 'on' }); out.notOwnerAfterRule = await n(db.from('camp_edit_requests').insert({ camp_id: 8, user_id: a.id, status: 'pending', edits: {} }));
    window.__fakeAdmin.addOwner('a@x.test', 8); out.ownerAfterRule = await n(db.from('camp_edit_requests').insert({ camp_id: 8, user_id: a.id, status: 'pending', edits: {} }).select('id'));
    out.ownersRows = await n(db.from('camp_owners').select('camp_id'));
    out.ownerUpdatesListing = [await n(db.from('camps').update({ hours: 'x' }).eq('id', 8).select('id')), (set({ seasons: 'on', rules: 'before' }), await n(db.from('camps').update({ hours: 'x' }).eq('id', 8).select('id')))]; set({ seasons: 'on' });
    await db.auth.signOut(); var b = (await db.auth.signUp({ email: 'p@x.test', password: 'secret12' })).data.user; window.__fakeAdmin.makeAdmin('p@x.test');
    out.adminSees = [await n(db.from('camp_edit_requests').select('id')), await n(db.from('camp_owners').select('camp_id')), await n(db.from('site_admins').select('user_id'))];
    out.adminWrites = [await n(db.from('camps').update({ hours: 'x' }).eq('id', 8).select('id')), await n(db.from('camp_seasons').insert({ camp_id: 2, season_year: 2027, status: 'not_posted' }).select('id')), await n(db.from('camp_sessions').update({ label: 'x' }).eq('id', 1).select('id')), await n(db.from('camp_edit_requests').update({ status: 'approved' }).eq('camp_id', 8).select('id'))];
    set({ seasons: 'on', rules: 'before' }); out.adminDelete = await n(db.from('camp_sessions').delete().eq('id', 1).select('id'));
    set({ seasons: 'on' }); out.adminDeleteAfterRule = await n(db.from('camp_sessions').delete().eq('id', 1).select('id'));
    out.checks = [await n(db.from('camp_sessions').insert({ camp_season_id: 101, start_date: '2027-07-09', end_date: '2027-07-05' })), await n(db.from('camp_sessions').insert({ camp_season_id: 101, start_date: '2027-07-05', end_date: '2027-07-09', age_min: 12, age_max: 6 })), await n(db.from('camp_sessions').insert({ camp_season_id: 999, start_date: '2027-07-05', end_date: '2027-07-09' })), await n(db.from('camp_seasons').insert({ camp_id: 36, season_year: 2027, status: 'x' })), await n(db.from('camp_sessions').select('nope'))];
    return out;
  });
  assert.deepEqual(r, { visitorReads: [20, 9, 14], visitorWrites: [0, '42501', 0], ownRequest: 1, forSomeoneElse: '42501', userWrites: [0, 0, 0], notOwnerAfterRule: '42501', ownerAfterRule: 1, ownersRows: 1, ownerUpdatesListing: [0, 1],
    adminSees: [2, 0, 1], adminWrites: [1, 1, 1, 2], adminDelete: 0, adminDeleteAfterRule: 1, checks: ['23514', '23514', '23503', '23505', '42703'] });
});
test('the tests know nothing about the layout: only page.mjs has selectors, and only data-test ones that the site really has', () => {
  for (const f of ['flow.test.mjs', 'journey.test.mjs', 'constraint.test.mjs']) assert.doesNotMatch(read(f), /querySelector|getElementBy|data-test|\.ev\(|\.click\(|\.fill\(|innerHTML|showPage|scheduleItems|currentUser/, f);
  const page = read('page.mjs'); assert.doesNotMatch(page, /getElementById|getElementsBy|showPage|scheduleItems|currentUser|querySelector(All)?\(['"][.#a-z]/);
  const site = process.env.SITE_INDEX ? fs.readFileSync(process.env.SITE_INDEX, 'utf8') : read('../index.html');
  const used = new Set([...page.matchAll(/T\('([\w-]+)'/g)].map((m) => m[1])); for (const m of page.matchAll(/\['([\w-]+-(?:form|popup|panel))', (?:'([\w-]+)')?/g)) { used.add(m[1]); if (m[2]) used.add(m[2]); }
  assert.ok(used.size > 60, `${used.size} names`); assert.deepEqual([...used].filter((n) => !site.includes(`'${n}'`) && !site.includes(`"${n}"`)), [], 'not on the site');
});
