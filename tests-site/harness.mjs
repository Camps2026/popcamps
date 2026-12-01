// Loads index.html in the Chrome installed on this Mac (headless, throwaway profile), from a local web server, with the
// Supabase library replaced by fake-supabase.js. No test reaches the network: Chrome can resolve no outside name, every
// outside request is stopped and recorded, and a request to Supabase fails the test.
// SITE_INDEX=<file> runs the same tests against another copy of index.html (used to show they fail before a fix).
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const INDEX = process.env.SITE_INDEX || path.join(HERE, '..', 'index.html');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
// The only outside addresses the page itself names; stopped like all others.
const PAGE_TAGS = [/^https:\/\/www\.googletagmanager\.com\//, /^https:\/\/fonts\.(googleapis|gstatic)\.com\//];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function startSite() {
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    if (p === '/') { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(fs.readFileSync(INDEX)); return; }
    if (p === '/blank') { res.setHeader('content-type', 'text/html'); res.end('<!doctype html><title>blank</title>'); return; }
    res.statusCode = 404; res.end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'popcamps-site-test-'));
  const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync',
    '--disable-background-networking', '--disable-component-update', '--disable-domain-reliability', '--no-pings', '--mute-audio',
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 150 && !fs.existsSync(portFile); i++) await sleep(100);
  await sleep(150);
  const [port, wsPath] = fs.readFileSync(portFile, 'utf8').trim().split('\n');
  const ws = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('Chrome connection failed')); });
  let id = 0; const pending = new Map(), listeners = new Set();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.j(new Error(m.error.message)) : p.r(m.result); } else for (const l of listeners) l(m); };
  const send = (method, params = {}, sessionId) => new Promise((r, j) => { const n = ++id; pending.set(n, { r, j }); ws.send(JSON.stringify(sessionId ? { id: n, method, params, sessionId } : { id: n, method, params })); });
  return {
    origin,
    newPage: (cfg) => newPage({ send, listeners, origin, cfg }),
    async close() { try { await send('Browser.close'); } catch {} ws.close(); proc.kill(); server.close(); server.closeAllConnections(); await sleep(400); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); },
  };
}

async function newPage({ send, listeners, origin, cfg = {} }) {
  const { browserContextId } = await send('Target.createBrowserContext');   // its own empty storage
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  const errors = [], blocked = [];
  const fake = fs.readFileSync(path.join(HERE, 'fake-supabase.js'), 'utf8');
  const camps = fs.readFileSync(path.join(HERE, 'camps.sample.json'), 'utf8');
  let onLoad = null;
  const listen = (m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Page.loadEventFired' && onLoad) onLoad();
    if (m.method === 'Fetch.requestPaused') {
      const { requestId, request: { url } } = m.params;
      if (url.startsWith(`${origin}/`)) s('Fetch.continueRequest', { requestId }).catch(() => {});
      else if (url === SDK) s('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'application/javascript' }], body: Buffer.from(`window.__FAKE_CAMPS = ${camps};\n${fake}`).toString('base64') }).catch(() => {});
      else if (/^(data|blob):/.test(url)) s('Fetch.continueRequest', { requestId }).catch(() => {});
      else { blocked.push(url); s('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => {}); }
    }
  };
  listeners.add(listen);
  await s('Page.enable'); await s('Runtime.enable'); await s('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  await s('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });   // iPhone size
  // Animations off, so a click lands on what is there.
  await s('Page.addScriptToEvaluateOnNewDocument', { source: "document.addEventListener('DOMContentLoaded',function(){var st=document.createElement('style');st.textContent='*{transition:none!important;animation:none!important;scroll-behavior:auto!important}';document.head.appendChild(st);});" });
  const go = async (url) => { const done = new Promise((r) => { onLoad = r; }); await s('Page.navigate', { url }); await done; onLoad = null; };
  const ev = async (fn, ...args) => {
    const r = await s('Runtime.evaluate', { expression: `(${fn})(${args.map((a) => JSON.stringify(a)).join(',')})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const page = {
    ev, errors, blocked, origin,
    async cfg(c) { await ev((x) => localStorage.setItem('__fake_cfg', JSON.stringify(x)), c); },
    async open({ ready = true } = {}) { await go(`${origin}/`); if (ready) await page.until(() => document.querySelectorAll('#camps-grid .camp-card').length > 5 && typeof _campsReady !== 'undefined' && _campsReady, 'camps shown'); },
    async reload(o) { await page.open(o); },
    async reloadHere() { const done = new Promise((r) => { onLoad = r; }); await s('Page.reload'); await done; onLoad = null; },
    async until(fn, what, ...args) { const t0 = Date.now(); for (;;) { let v; try { v = await ev(fn, ...args); } catch { v = false; } if (v) return v; if (Date.now() - t0 > 4000) throw new assert.AssertionError({ message: `never happened: ${what || fn}` }); await sleep(25); } },
    sleep,
    db: (t) => ev((x) => JSON.parse(localStorage.getItem('__fake_db') || '{"tables":{}}').tables[x] || [], t),
    count: (sel) => ev((x) => document.querySelectorAll(x).length, sel),
    text: (sel) => ev((x) => { var e = document.querySelector(x); return e ? e.textContent.trim() : null; }, sel),
    visible: (sel) => ev((x) => { var e = document.querySelector(x); return !!(e && e.getClientRects().length); }, sel),
    toast: () => ev(() => { var t = document.getElementById('toast'); return t.classList.contains('show') ? t.textContent : ''; }),
    untilToast: (re) => page.until((r) => { var t = document.getElementById('toast'); return t.classList.contains('show') && new RegExp(r).test(t.textContent) && t.textContent; }, `toast ${re}`, re.source),
    // A real mouse click in the middle of the element; fails if something else covers it.
    async click(sel, label) {
      const pt = await page.until((x, l) => {
        var list = [].slice.call(document.querySelectorAll(x)).filter(function (e) { return e.getClientRects().length && (l == null || e.textContent.replace(/\s+/g, ' ').trim().indexOf(l) >= 0); });
        if (!list.length) return false;
        var e = list[0]; e.scrollIntoView({ block: 'center' });
        var r = e.getClientRects()[0], px = r.left + r.width / 2, py = r.top + r.height / 2, top = document.elementFromPoint(px, py);
        return top && (top === e || e.contains(top)) ? { x: px, y: py } : false;
      }, `clickable ${sel}${label ? ` "${label}"` : ''}`, sel, label ?? null);
      await page.clickAt(pt.x, pt.y);
    },
    async clickAt(x, y) { for (const type of ['mousePressed', 'mouseReleased']) await s('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); },
    async fill(sel, v) { await page.until((x) => !!document.querySelector(x), `field ${sel}`, sel); await ev((x, val) => { var e = document.querySelector(x); e.focus(); e.value = val; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, sel, v); },
    // ---- steps a parent takes ----
    async signUpForm(email = 'maria@example.test', pass = 'secret1') { await page.fill('#su-email', email); await page.fill('#su-pass', pass); await page.click('#signup-modal button', 'Create Account'); },
    async firstChild(name = 'Maya', age = '8') { await page.fill('#fc-name', name); await page.fill('#fc-age', age); await page.click('#first-child-modal button', 'Add Child & Continue'); },
    async logIn(email = 'maria@example.test', pass = 'secret1') { await page.fill('#li-email', email); await page.fill('#li-pass', pass); await page.click('#li-submit'); },
    async openCamp(sid) { await ev((x) => { openDetail(camps.find(function (c) { return c.supabaseId === x; }).id); }, sid); await page.until(() => document.getElementById('page-detail').classList.contains('active'), 'camp page'); },
    async pickDates(a = '2027-07-05', b = '2027-07-09') { await page.fill('#custom-start-date', a); await page.fill('#custom-end-date', b); await page.click('#add-sched-modal button', 'Confirm Dates'); },
    async addChildInCalendar(name) { await ev(() => showPage('schedule')); await page.click('.add-child-tab'); await page.fill('#new-child-name', name); await page.click('#add-child-modal button', 'Add Child'); await page.until((n) => children.some(function (c) { return c.name === n; }), `${name} added`, name); },
    // Signs up from a camp's "Add to My Calendar", adds Maya, and adds the camp for Jul 5–9, 2027.
    async newFamily(sid = 8) {
      await page.openCamp(sid); await page.click('#detail-cta-card button', 'Add to My Calendar');
      await page.signUpForm(); await page.firstChild(); await page.pickDates(); await page.click('#add-sched-modal button', 'Not yet');
      await page.until(() => document.getElementById('page-schedule').classList.contains('active') && scheduleItems.length === 1, 'camp in the calendar');
      await page.until(() => JSON.parse(localStorage.getItem('__fake_db')).tables.user_schedules.length === 1, 'camp saved');
    },
    async logOut() { await ev(() => logOut()); await page.until(() => !currentUser && !localStorage.getItem('__fake_session'), 'logged out'); },
    // End of every test: no script errors, nothing sent to Supabase, nothing outside asked for but the page's own tags (stopped).
    async finish({ allowErrors = false } = {}) {
      if (!allowErrors) assert.deepEqual(errors, [], 'script errors on the page');
      assert.deepEqual(blocked.filter((u) => !PAGE_TAGS.some((re) => re.test(u))), [], 'requests outside the test');
      listeners.delete(listen); await send('Target.disposeBrowserContext', { browserContextId });
    },
  };
  await go(`${origin}/blank`); await page.cfg(cfg);
  return page;
}
