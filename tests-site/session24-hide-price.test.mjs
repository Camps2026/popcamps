// Session 24 (Dec 11, 2026): PopCamps shows no price yet, so camp owners are not asked for one.
// - The owner dashboard's Summer 2027 section has no Price field.
// - "Send for review" never sends price_text: a price stored in the database can't be blanked or changed by an owner,
//   also when a script fills in the hidden field.
// - Approving an owner's request leaves the stored price as it was.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, SAMPLE } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const { stem } = SAMPLE;
const CFG = { seasons: 'on', magicLink: 'click', seasonPatch: { 36: { price_text: '$100 a week' } } };
const OWNER = 'owner@camp.test', ADMIN = 'p@popcamps.test', PRICE = '$100 a week';
// P's approval and the owner signed in; the camp has a price stored (seasonPatch in CFG)
const withPrice = async (p) => { await approved(p); await p.owner.logIn(OWNER); };
const approved = async (p) => { await p.owner.asP.invite(OWNER); await p.owner.asP.addOwner(OWNER, stem); await p.owner.asP.invite(ADMIN); await p.owner.asP.makeAdmin(ADMIN); };
const stemPrice = async (p) => (await p.stored('camp_seasons')).find((s) => s.camp_id === stem.id).price_text;
const sent = async (p) => (await p.stored('camp_edit_requests')).map((r) => r.edits);

t('the dashboard asks no price; sending new hours sends no price_text; approving keeps the stored price', CFG, async (p) => {
  const o = p.owner;
  await withPrice(p);
  assert.equal(await o.formShown(), true);
  assert.equal(await o.priceShown(), false, 'no Price field');
  assert.equal((await o.read()).price, '', 'the stored price is not even loaded into the page');
  await o.edit({ fields: { hours: '9am–4pm' } }); assert.equal((await o.send()).message, 'Changes sent for review!');
  const [e] = await sent(p);
  assert.deepEqual(e.season, { hours: '9am–4pm' }, 'only the hours');
  assert.equal(JSON.stringify(e).includes('price_text'), false, 'no price_text anywhere in the request');
  await o.logOut();
  await o.logIn(ADMIN);
  assert.deepEqual((await o.requests())[0].changes.filter((c) => /Price/.test(c)), [], 'the review lists no price');
  assert.equal((await o.review(stem.name, 'approve')).message, 'Changes approved and published!');
  assert.equal(await stemPrice(p), PRICE, 'the stored price is unchanged');
  assert.equal((await p.stored('camp_seasons')).find((s) => s.camp_id === stem.id).hours, '9am–4pm', 'the hours were applied');
});

t('a script filling in (or clearing) the hidden Price field still sends no price', CFG, async (p) => {
  const o = p.owner;
  await withPrice(p);
  await o.setHiddenPrice('$1'); await o.edit({ fields: { hours: '9am–4pm' } }); await o.send();
  await o.setHiddenPrice(''); await o.edit({ fields: { description: 'Robots.' } }); await o.send();
  const all = await sent(p); assert.equal(all.length, 2, 'both sent');
  for (const e of all) assert.equal(JSON.stringify(e).includes('price_text'), false);
});

t('a stored price and nothing changed: "Nothing has changed yet.", nothing sent', CFG, async (p) => {
  const o = p.owner;
  await withPrice(p);
  const r = await o.send();
  assert.equal(r.error, 'Nothing has changed yet.', 'a stored price is not seen as a change');
  assert.deepEqual(await sent(p), []);
});
