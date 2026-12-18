// Session 26 (Dec 11, 2026): the new logo. "Pop" is teal (#0F9A85, P's choice) and its letters hop once when the page opens,
// on mouse hover and on keyboard focus, never with "reduce motion"; screen readers hear one word; the tab icon is a drawn P.
// In plain actions only (page.mjs knows the elements).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage, CAMP } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const ON = { motion: 'on' }, REDUCE = { motion: 'reduce' };
const TEAL = 'rgb(15, 154, 133)', INK = 'rgb(29, 36, 34)', BAR = 'rgb(242, 244, 243)';
const lum = (c) => { const [r, g, b] = c.match(/\d+/g).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const HOP = [['P', 0], ['o', 80], ['p', 160]].map(([letter, delay]) => ({ letter, delay, ms: 440, times: 1, rise: 0.16, sinks: false }));

t('one button named "PopCamps"; its separate letters are hidden from screen readers', {}, async (p) => {
  const l = await p.logo.look();
  assert.deepEqual([l.tag, l.name, l.text, l.hidden], ['BUTTON', 'PopCamps', 'PopCamps', true]);
  assert.deepEqual(l.parts.map((x) => x.text), ['P', 'o', 'p', 'Camps']);
});
t('it goes home from the results, a camp and the calendar, by click and by keyboard', {}, async (p) => {
  const from = { results: () => p.search({}), camp: () => p.openCamp(CAMP.steve), calendar: () => p.go('calendar') };
  for (const [screen, open] of Object.entries(from)) for (const way of ['click', 'keyboard']) {
    await open(); assert.equal(await p.onScreen(), screen);
    if (way === 'click') await p.logo.click(); else { await p.logo.tabTo(); await p.logo.enter(); }
    await p.sleep(60); assert.equal(await p.onScreen(), 'home', `${screen}, ${way}`);
  }
});
for (const scene of ['day', 'evening', 'night']) test(`colours (${scene}): "Pop" teal at 3:1 or better on the bar, "Camps" as before`, async () => {
  const p = await newPage(site, {}); await p.scene.openForced(scene); const l = await p.logo.look();
  assert.deepEqual(l.parts.map((x) => x.color), [TEAL, TEAL, TEAL, INK]); assert.equal(l.bg, BAR);
  assert.ok(contrast(TEAL, l.bg) >= 3, String(contrast(TEAL, l.bg))); await p.finish();
});
t('size, weight, width and level letters as before', {}, async (p) => {
  const l = await p.logo.look();
  assert.deepEqual([l.size, l.weight, l.tap], ['21px', ['700'], 44]); assert.match(l.family, /^"Plus Jakarta Sans"/);
  assert.ok(Math.abs(l.width - l.plain) < 1, `${l.width} / ${l.plain}`); // the tests have no web font; with it the two are equal
  for (const x of l.parts) assert.deepEqual([x.top, x.bottom], [l.parts[0].top, l.parts[0].bottom], x.text);
});
t('the letters hop once when the page opens: P, o, p, 0.16em, 0.08 s apart, 0.6 s in all; changing screens never replays it', ON, async (p) => {
  await p.logo.settled(3); assert.deepEqual(await p.logo.hops(), HOP);
  await p.go('calendar'); await p.goHome(); await p.search({}); await p.sleep(300);
  assert.deepEqual(await p.logo.hops(), HOP); assert.equal(await p.logo.moving(), 0);
});
t('they hop again when the mouse comes over (not when it leaves) and when the keyboard reaches it; not on a finger\'s tap', ON, async (p) => {
  await p.logo.settled(3);
  await p.logo.mouseOver(); await p.logo.settled(6); assert.deepEqual((await p.logo.hops()).slice(3), HOP);
  await p.logo.mouseAway(); await p.sleep(250); assert.equal((await p.logo.hops()).length, 6, 'the mouse left');
  await p.logo.tabTo(); await p.logo.settled(9); assert.deepEqual((await p.logo.hops()).slice(6), HOP);
  await p.logo.touch(); await p.sleep(250); assert.equal((await p.logo.hops()).length, 9, 'a tap');
});
t('coming back while they hop does not start them over', ON, async (p) => {
  await p.logo.settled(3); await p.logo.mouseOver(); await p.logo.mouseAway(); await p.logo.mouseOver(); await p.logo.settled(6); await p.sleep(250);
  assert.equal((await p.logo.hops()).length, 6);
});
t('reduce motion: the logo never moves, on opening, hover or keyboard', REDUCE, async (p) => {
  await p.sleep(300); await p.logo.mouseOver(); assert.equal(await p.logo.moving(), 0); await p.sleep(150);
  await p.logo.mouseAway(); await p.logo.tabTo(); assert.equal(await p.logo.moving(), 0); await p.sleep(150);
  assert.deepEqual(await p.logo.hops(), []);
  const l = await p.logo.look(); assert.deepEqual(l.parts.map((x) => x.color), [TEAL, TEAL, TEAL, INK]);
});
// Session 40: P chose the camp-scene tab icon ("A · Day camp"): a drawn deep green P on the mint scene, rounded (details: session40-sharing)
t('the tab icon: a drawn deep green P on the Day camp scene, rounded, with no text or font', {}, async (p) => {
  const i = await p.tabIcon(); assert.equal(i.type, 'image/svg+xml');
  assert.match(i.svg, /<rect width="64" height="64" rx="14"\/>/); assert.match(i.svg, /<path fill="#143430" fill-rule="evenodd"/);
  assert.doesNotMatch(i.svg, /<text|font|f5c842|1a3a2a/i);
});
