// The stand-in database has the 13 rules that are live since Dec 13, 2026 (Session 33, session33-2-limits-2026-12-13.sql), and
// what the page allows at its longest still fits. The live rules themselves were tested in a real Postgres 17 before they ran.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const fake = async (fn, cfg = {}) => { const p = await site.newPage(cfg); await p.go(`${p.origin}/`); const r = await p.ev(fn); await p.finish(); return r; };

test('each limit: the most allowed is stored, one more is refused by its own rule', async () => {
  const r = await fake(async () => {
    const db = window.supabase.createClient(), out = [], x = (n) => 'x'.repeat(n), rule = (e) => e ? `${e.code} ${e.message.match(/constraint "([^"]+)"/)[1]}` : 'stored';
    const u = (await db.auth.signUp({ email: 'a@x.test', password: 'secret12' })).data.user, kid = (await db.from('user_children').insert({ user_id: u.id, name: 'K' }).select().single()).data;
    const two = async (n, make) => { for (const k of [n, n + 1]) out.push(rule((await make(k)).error)); };
    await two(60, (n) => db.from('user_children').insert({ user_id: u.id, name: x(n) }));
    await two(10, (n) => db.from('user_children').update({ age: x(n) }).eq('id', kid.id));
    await two(20, (n) => db.from('user_children').update({ emoji: x(n) }).eq('id', kid.id));
    await db.from('user_profiles').insert({ id: u.id });
    await two(120, (n) => db.from('user_profiles').update({ full_name: x(n) }).eq('id', u.id));
    await two(20, (n) => db.from('user_profiles').update({ zip: x(n) }).eq('id', u.id));
    await two(1200, (n) => db.from('user_schedules').insert({ user_id: u.id, child_id: kid.id, camp_supabase_id: n, notes: x(n) }));
    await two(30, (n) => db.from('user_schedules').insert({ user_id: u.id, child_id: kid.id, camp_supabase_id: 8, custom_dates: x(n) }));
    window.__fakeAdmin.addOwner('a@x.test', 8);
    const ask = (v) => db.from('camp_edit_requests').insert({ camp_id: 8, user_id: u.id, edits: {}, ...v });
    await two(60000, (n) => ask({ edits: { x: x(n - 9) } })); await two(20, (n) => ask({ status: x(n) }));
    await two(2000, (n) => ask({ photos_to_add: [x(n - 2)] })); await two(2000, (n) => ask({ photos_to_remove: [x(n - 2)] }));
    return out;
  }, { rules: 'beforeD5' }); // Session 37: since D-5 an owner can send only 'pending', so the status limit is checked with the rules before it
  const names = ['user_children_name_length', 'user_children_age_length', 'user_children_emoji_length', 'user_profiles_full_name_length', 'user_profiles_zip_length', 'user_schedules_notes_length', 'user_schedules_custom_dates_length',
    'camp_edit_requests_edits_size', 'camp_edit_requests_status_length', 'camp_edit_requests_photos_to_add_size', 'camp_edit_requests_photos_to_remove_size'];
  assert.deepEqual(r, names.flatMap((n) => ['stored', `23514 ${n}`]));
});
test("a calendar row with another parent's child is refused, added or moved; deleting a child still deletes its rows", async () => {
  const r = await fake(async () => {
    const db = window.supabase.createClient(), fk = (x) => x.error && `${x.error.code} ${x.error.message.match(/constraint "([^"]+)"/)[1]}`;
    const join = async (email) => { const u = (await db.auth.signUp({ email, password: 'secret12' })).data.user; return { u: u.id, kid: (await db.from('user_children').insert({ user_id: u.id, name: 'K' }).select().single()).data.id }; };
    const a = await join('a@x.test'); await db.auth.signOut(); const b = await join('b@x.test');
    const add = (child) => db.from('user_schedules').insert({ user_id: b.u, child_id: child, camp_supabase_id: 8, custom_dates: '2027-07-05|2027-07-09' });
    const out = [fk(await add(a.kid)), fk(await add(b.kid)), fk(await db.from('user_schedules').update({ child_id: a.kid }).eq('user_id', b.u))];
    await db.from('user_children').delete().eq('id', b.kid); out.push((await db.from('user_schedules').select('*')).data.length); return out;
  });
  assert.deepEqual(r, ['23503 user_schedules_child_same_parent_fkey', null, '23503 user_schedules_child_same_parent_fkey', 0]);
});
