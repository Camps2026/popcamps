// (Session 32: Have I Been Pwned added to the providers, and the date.)
// Session 29 (Dec 12, 2026): the Privacy policy and the Terms describe only what PopCamps does. Words only: the pages'
// headings, numbering, contents and links are as before. If a page's words change again, its date and this file change too.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite } from './harness.mjs';
import { newPage } from './page.mjs';
let site; before(async () => { site = await startSite(); }); after(() => site.close());
const t = (name, cfg, fn) => test(name, async () => { const p = await newPage(site, cfg); await p.open(); await fn(p); await p.finish(); });
const DATE = 'Last updated December 13, 2026', PRIVACY_DATE = 'Last updated December 23, 2026', times = (text, s) => text.split(s).length - 1;
const once = (text, list) => { for (const s of list) assert.equal(times(text, s), 1, s); }, none = (text, list) => { for (const s of list) assert.equal(times(text, s), 0, s); };
const MAIL = 'mailto:hello@popcamps.one', FAMILY = 'https://popcamps.one/#family';

t('Privacy policy: every new sentence once, every old one gone', {}, async (p) => {
  const { text, lists } = await p.legal('privacy');
  once(text, [PRIVACY_DATE, "Camp owners we've approved to manage their listing: their email address, which they use to log in with a link we email them (no password), and the changes they send.",
    "We do not send Google your name, your email address or your children's names. When you search, we measure the city and age you searched for; these are not linked to your name or email address. You can opt out",
    'Supabase — database and sign-in', "camp owners send changes through a form, or, once we've approved them, by logging in with a one-time link we email them (no password). We review every change before it appears on the site. However,",
    "You need an account to add a child's profile. This data is stored securely in our database and is deleted from our active database when you use \"Clear my data\" on your profile page. Copies may remain in our private backups. If you become aware"]);
  none(text, ['Usernames', 'file storage', "don't have accounts", 'local storage', 'not logged in', 'permanently deleted', 'for a limited time', 'any information about your children', 'December 5, 2026']);
  assert.deepEqual(lists[0].map((x) => x.split(/[ :]/).slice(0, 4).join(' ')), ['Names (a first name', 'Email addresses', 'Contact or authentication data', 'Camp owners who contact', "Camp owners we've approved", "Children's ages (used to"]);
  assert.deepEqual(lists[2], ['Supabase — database and sign-in', "Formspree — delivers the forms camp owners send us to add a camp or change a camp's details", 'Resend — sends account emails, such as password reset links', 'Google Analytics — measures how the site is used (see "Analytics and cookies" above)', 'Have I Been Pwned — checks whether a new password has appeared in a known data leak. It receives only the first 5 characters of a scrambled version, never your password', 'GitHub Pages — hosts the website', "Google Fonts and jsDelivr — deliver the site's fonts and code when a page loads", 'Microsoft Outlook — our email inbox, which receives the messages and forms sent to us', 'Porkbun — our domain provider, which forwards email sent to hello@popcamps.one', 'Anthropic (Claude) — an AI assistant we use to help run and maintain PopCamps, including the website, the camp database, and reviewing camp change requests and emails we receive']);
});
t('Terms: every new sentence once, every old one gone', {}, async (p) => {
  const { text } = await p.legal('terms');
  once(text, [DATE, "Camp owners can ask to add their camp or send changes to their camp's listing; we review every change before it appears on the site. We do not sell products",
    'Information you send us. When you send us camp information (for example dates, ages, hours or a description), you give us permission to publish, edit and display it on PopCamps. You are responsible for making sure it is accurate and that you have the right to share it. We may edit or remove it at any time.',
    "responsible for all activity under your account. Camp owners we've approved log in with a one-time link sent to their email; keep access to that email secure.",
    'Unauthorized collection of names or email addresses',
    "Camp owners can send us camp information through our forms or, once approved, through their login. Parents' children's profiles, calendars and saved camps are private to their account and are not shown to other users. By sending camp information, you confirm that it does not infringe anyone's rights, is not false or misleading, and does not break any law. We review camp information before it appears on the site.",
    'By sending camp information, you allow us to host, use, copy, publish, display, edit and reformat it on PopCamps and in materials that promote PopCamps. You keep ownership of what you send. We may edit, re-categorize or remove it at any time and have no obligation to publish it.',
    '(3) refuse, restrict, or disable any camp information you send us;', '(1) camp information you send us;',
    'We keep the data you send us to run the Services. We do not guarantee backups of your account data. You are solely responsible']);
  none(text, ['claim their listing', 'Camp operators', 'Your submissions', 'usernames', 'Contributions', 'irrevocable', 'photos', 'comments', 'routine backups', 'March 30, 2026']);
});
t('both pages: the same date line; headings, numbering, contents and links as before; list items look alike', {}, async (p) => {
  const a = await p.legal('privacy'), la = await p.updatedLine('privacy'), b = await p.legal('terms'), lb = await p.updatedLine('terms'); assert.deepEqual(la.look, lb.look); assert.equal(la.text, PRIVACY_DATE); assert.equal(lb.text, DATE);
  const numbered = (h) => h.filter((x) => /^\d+\. /.test(x)), bare = (x) => x.replace(/^\d+\. /, '');
  assert.deepEqual(a.headings.slice(0, 3), ['Privacy policy', 'Summary of key points', 'Table of contents']); assert.equal(a.headings.length, 14); assert.deepEqual(numbered(a.headings), a.contents);
  assert.deepEqual(b.headings.slice(0, 3), ['Terms and conditions', 'Agreement to our legal terms', 'Table of contents']); assert.equal(b.headings.length, 27); assert.deepEqual(numbered(b.headings).map(bare), b.contents);
  for (const x of [a, b]) { numbered(x.headings).forEach((h, i) => assert.ok(h.startsWith(`${i + 1}. `), h)); assert.deepEqual(x.badLinks, []); assert.ok(x.looks.every((n) => n === 1), JSON.stringify(x.looks)); }
  assert.deepEqual([b.headings[8], b.headings[9]], ['6. User generated contributions', '7. Contribution license']);
  assert.deepEqual(a.links.filter((l) => !l.startsWith('#')), ['https://popcamps.one/', MAIL, FAMILY, MAIL, 'https://tools.google.com/dlpage/gaoptout', MAIL, FAMILY, MAIL, FAMILY, MAIL, MAIL, FAMILY, MAIL, 'https://termly.io/products/privacy-policy-generator/']);
  assert.deepEqual(b.links, ['https://popcamps.one', MAIL, MAIL, MAIL, 'https://termly.io/products/terms-and-conditions-generator/']);
});
for (const w of [320, 1280]) t(`at ${w} px both pages fit the screen and stay readable`, {}, async (p) => {
  await p.resize(w, 844); for (const n of ['privacy', 'terms']) { await p.legal(n); assert.ok((await p.screen()).width <= w, n); assert.deepEqual((await p.access()).faint, []); }
});
