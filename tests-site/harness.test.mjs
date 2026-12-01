// The test setup itself: nothing reaches the network, the fake behaves like the real thing where the site depends on it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());

test('the site loads from the local server with the sample camps; every outside request is stopped', async () => {
  const p = await site.newPage(); await p.open();
  assert.equal(await p.ev(() => camps.length + window.subPrograms.length), 20);
  assert.equal(await p.ev(() => fetch('https://ikhvkrbwwnapeofqpxdb.supabase.co/rest/v1/camps').then(() => 'reached', () => 'stopped')), 'stopped');
  assert.equal(p.blocked.filter((u) => u.includes('supabase.co')).length, 1, 'and it is recorded');
  p.blocked.length = 0; await p.finish();
});
test('the fake: own rows only, insert refused when signed out, queries run only when awaited, failures can be simulated', async () => {
  const p = await site.newPage(); await p.open();
  const r = await p.ev(async () => {
    var out = {}, A = 'a@x.test', B = 'b@x.test';
    out.signedOut = (await sbClient.from('user_children').insert({ user_id: 'x', name: 'n' })).error.code;
    var a = (await sbClient.auth.signUp({ email: A, password: 'secret1' })).data.user;
    await sbClient.from('user_children').insert({ user_id: a.id, name: 'Maya' });
    sbClient.from('user_children').insert({ user_id: a.id, name: 'never sent' });
    await sbClient.auth.signOut(); var b = (await sbClient.auth.signUp({ email: B, password: 'secret1' })).data.user;
    out.bSees = (await sbClient.from('user_children').select('*')).data.length;
    out.bForA = (await sbClient.from('user_children').insert({ user_id: a.id, name: 'x' })).error.code;
    await sbClient.from('user_children').delete().eq('user_id', a.id);
    await sbClient.auth.signOut(); await sbClient.auth.signInWithPassword({ email: A, password: 'secret1' });
    out.aSees = (await sbClient.from('user_children').select('*')).data.map(function (x) { return x.name; });
    localStorage.setItem('__fake_cfg', JSON.stringify({ fail: { 'user_children.insert': 1 } }));
    out.fail = (await sbClient.from('user_children').insert({ user_id: a.id, name: 'y' })).error.message;
    out.then = (await sbClient.from('user_children').insert({ user_id: a.id, name: 'y' })).error;
    out.wrong = (await sbClient.auth.signInWithPassword({ email: A, password: 'nope' })).error.message;
    out.session = !!(await sbClient.auth.getSession()).data.session;
    return out;
  });
  assert.deepEqual(r, { signedOut: '42501', bSees: 0, bForA: '42501', aSees: ['Maya'], fail: 'simulated failure', then: null, wrong: 'Invalid login credentials', session: true });
  await p.finish({ allowErrors: true });
});
