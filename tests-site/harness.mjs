// Loads index.html in the Chrome installed on this Mac (headless, throwaway profile), from a local web server, with the
// Supabase library replaced by fake-supabase.js. No test reaches the network: Chrome can resolve no outside name, every
// outside request is stopped and recorded, and a request to Supabase fails the test.
// Nothing here knows the site's layout: every selector is in page.mjs.
// SITE_INDEX=<file> runs the same tests against another copy of index.html (files next to it are served too, for a split site).
// SCHEDULES_UNIQUE=old runs them with the database rule found live on Nov 30, 2026 (one row per child and camp); default: new.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const INDEX = process.env.SITE_INDEX || path.join(HERE, '..', 'index.html');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SDK = /^https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js(@[\w.]+)?(\/|$)/;
// The camp photos' public address (Supabase Storage, bucket camp-photos): answered from tests-site/photos/, every request recorded
const STORAGE = 'https://ikhvkrbwwnapeofqpxdb.supabase.co/storage/v1/object/public/camp-photos/';
const noFingerprint = (html) => html.replace(/ integrity="sha384-[^"]+"/, '');
const PWNED = 'https://api.pwnedpasswords.com/range/'; // cfg.leaked: the passwords it knows; 'down', 'slow' (no answer)
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
export const OLD_RULE = process.env.SCHEDULES_UNIQUE === 'old';
// The only outside address the page itself names; stopped like all others. (Session 39a: the fonts are answered below, so a font
// address the kit can't answer fails the test.)
const PAGE_TAGS = [/^https:\/\/www\.googletagmanager\.com\//];
// Session 39a: the site's font, Plus Jakarta Sans, from tests-site/fonts/ (a copy of Google's, SIL Open Font License), so widths are measured
// as on popcamps.one. The page's stylesheet address and its 4 font files are answered from there; any other font address is still stopped.
const FONT_CSS = /^https:\/\/fonts\.googleapis\.com\/css2\?family=Plus\+Jakarta\+Sans:/;
const FONT_FILE = /^https:\/\/fonts\.gstatic\.com\/s\/plusjakartasans\/v12\/([\w-]+\.woff2)$/;
const FONTS = path.join(HERE, 'fonts');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Session 41: pages: <folder> also serves the generated pages from there (default: the site folder), a folder's index.html at
// its address with "/", as GitHub Pages does (without the "/": sent on to it)
export async function startSite({ pages = path.dirname(INDEX) } = {}) {
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    // (Session 32: without the Supabase code's fingerprint: the stand-in is another file)
    if (p === '/') { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(noFingerprint(fs.readFileSync(INDEX, 'utf8'))); return; }
    if (p === '/blank') { res.setHeader('content-type', 'text/html'); res.end('<!doctype html><title>blank</title>'); return; }
    if (/^\/(camps|summer-camps|static)\//.test(p)) {
      const f = path.join(pages, path.normalize(p)), dir = path.join(f, 'index.html');
      if (!p.endsWith('/') && fs.existsSync(dir)) { res.statusCode = 301; res.setHeader('location', p + '/'); res.end(); return; }
      const hit = p.endsWith('/') ? dir : f, kind = p.endsWith('/') ? 'text/html; charset=utf-8' : TYPES[path.extname(p)];
      if (kind && fs.existsSync(hit)) { res.setHeader('content-type', kind); res.end(fs.readFileSync(hit)); return; }
    }
    const type = TYPES[path.extname(p)], file = path.join(path.dirname(INDEX), path.normalize(p));   // normalize: never above the site folder
    if (type && fs.existsSync(file)) { res.setHeader('content-type', type); res.end(fs.readFileSync(file)); return; }
    // Session 40 (H-9): an address that isn't a file gets the site's 404.html with status 404, as GitHub Pages does
    const missing = path.join(path.dirname(INDEX), '404.html');
    res.statusCode = 404; if (fs.existsSync(missing)) { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(fs.readFileSync(missing)); return; } res.end();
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
  const errors = [], blocked = [], dialogs = [];
  const fake = fs.readFileSync(path.join(HERE, 'fake-supabase.js'), 'utf8');
  const camps = fs.readFileSync(path.join(HERE, 'camps.sample.json'), 'utf8');
  const seasons = fs.readFileSync(path.join(HERE, 'seasons.sample.json'), 'utf8');
  const photos = fs.readFileSync(path.join(HERE, 'photos.sample.json'), 'utf8');
  const photoRequests = [], pwned = []; // pwned: what was asked about passwords (never the password)
  let onLoad = null;
  const listen = (m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Page.javascriptDialogOpening') { dialogs.push(m.params.message); s('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); }   // "Are you sure?": yes
    if (m.method === 'Page.loadEventFired' && onLoad) onLoad();
    if (m.method === 'Fetch.requestPaused') {
      const { requestId, request: { url } } = m.params;
      // The site with its photo switch on (PHOTOS_ENABLED = true) when the test sets photos ('on', 'denied' or 'missing')
      if (cfg.photos != null && new URL(url).origin === origin && new URL(url).pathname === '/') {
        const html = noFingerprint(fs.readFileSync(INDEX, 'utf8')), on = html.replace('var PHOTOS_ENABLED = false;', 'var PHOTOS_ENABLED = true;');
        if (on === html) throw new Error('index.html has no "var PHOTOS_ENABLED = false;" line');
        s('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/html; charset=utf-8' }], body: Buffer.from(on).toString('base64') }).catch(() => {});
      }
      else if (url.startsWith(`${origin}/`)) s('Fetch.continueRequest', { requestId }).catch(() => {});
      else if (url.startsWith(PWNED)) {
        const prefix = url.slice(PWNED.length), known = Array.isArray(cfg.leaked) ? cfg.leaked : []; pwned.push(prefix);
        const lines = known.map((w) => crypto.createHash('sha1').update(w).digest('hex').toUpperCase()).filter((h) => h.startsWith(prefix)).map((h) => h.slice(5) + ':42');
        if (cfg.leaked === 'down') s('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }).catch(() => {});
        else if (cfg.leaked !== 'slow') s('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'access-control-allow-origin', value: '*' }], body: Buffer.from(['0'.repeat(35) + ':1', ...lines].join('\r\n')).toString('base64') }).catch(() => {});
      }
      else if (SDK.test(url)) s('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'access-control-allow-origin', value: '*' }, { name: 'content-type', value: 'application/javascript' }], body: Buffer.from(`window.__FAKE_CAMPS = ${camps};\nwindow.__FAKE_SEASONS = ${seasons};\nwindow.__FAKE_PHOTOS = ${photos};\n${fake}`).toString('base64') }).catch(() => {});
      else if (FONT_CSS.test(url)) s('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/css' }, { name: 'access-control-allow-origin', value: '*' }], body: fs.readFileSync(path.join(FONTS, 'plus-jakarta-sans.css')).toString('base64') }).catch(() => {});
      else if (FONT_FILE.test(url) && fs.existsSync(path.join(FONTS, FONT_FILE.exec(url)[1]))) s('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'font/woff2' }, { name: 'access-control-allow-origin', value: '*' }], body: fs.readFileSync(path.join(FONTS, FONT_FILE.exec(url)[1])).toString('base64') }).catch(() => {});
      else if (/^(data|blob):/.test(url)) s('Fetch.continueRequest', { requestId }).catch(() => {});
      else if (url.startsWith(STORAGE)) {
        const rel = decodeURIComponent(url.slice(STORAGE.length).split('?')[0]), file = path.join(HERE, 'photos', path.normalize(rel));
        photoRequests.push(rel);
        const ok = file.startsWith(path.join(HERE, 'photos') + path.sep) && fs.existsSync(file);
        s('Fetch.fulfillRequest', ok ? { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'image/webp' }], body: fs.readFileSync(file).toString('base64') } : { requestId, responseCode: 404, responseHeaders: [], body: '' }).catch(() => {});
      }
      else { blocked.push(url); s('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => {}); }
    }
  };
  listeners.add(listen);
  await s('Page.enable'); await s('Runtime.enable'); await s('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  await s('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });   // iPhone size
  // Animations off, so a click lands on what is there. Session 11, only for the motion tests: cfg.motion 'on' keeps the
  // site's own motion; 'reduce' keeps it too, with the phone's "reduce motion" setting on.
  if (!cfg.motion) await s('Page.addScriptToEvaluateOnNewDocument', { source: "document.addEventListener('DOMContentLoaded',function(){var st=document.createElement('style');st.textContent='*{transition:none!important;animation:none!important;scroll-behavior:auto!important}';document.head.appendChild(st);});" });
  if (cfg.motion === 'reduce') await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const go = async (url) => { const done = new Promise((r) => { onLoad = r; }); await s('Page.navigate', { url }); await done; onLoad = null; await fontsReady(); };
  const fontsReady = () => s('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => 1)', awaitPromise: true }).catch(() => {});   // Session 39a: measure with the real font
  const ev = async (fn, ...args) => {
    const r = await s('Runtime.evaluate', { expression: `(${fn})(${args.map((a) => JSON.stringify(a)).join(',')})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const base = { schedulesUnique: cfg.schedulesUnique || (OLD_RULE ? 'old' : 'session35') };   // Session 35: the live rule since session35-2   // kept when a test changes the other settings
  const page = {
    ev, errors, blocked, dialogs, origin, sleep, go, photoRequests, pwned,
    onNewDocument: (source) => s('Page.addScriptToEvaluateOnNewDocument', { source }),
    // Session 40 (H-7): an element's name as Chrome's accessibility tree gives it (what a screen reader or voice control uses)
    async axName(sel) {
      const { root } = await s('DOM.getDocument', { depth: 0 }), { nodeId } = await s('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
      if (!nodeId) return null; const { nodes } = await s('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
      return nodes[0] && nodes[0].name ? nodes[0].name.value : null;
    },
    // Chrome's own counters for this tab (Session 11: to measure what the hero's motion costs); seconds of work so far
    async metrics() { await s('Performance.enable'); return Object.fromEntries((await s('Performance.getMetrics')).metrics.map((m) => [m.name, m.value])); },
    async cfg(c) { await ev((x) => localStorage.setItem('__fake_cfg', JSON.stringify(x)), { ...base, ...c }); },
    noScript: () => s('Emulation.setScriptExecutionDisabled', { value: true }),   // Session 41: the pages after this run no script
    async reloadHere() { const done = new Promise((r) => { onLoad = r; }); await s('Page.reload'); await done; onLoad = null; await fontsReady(); },
    async until(fn, what, ...args) { const t0 = Date.now(); for (;;) { let v; try { v = await ev(fn, ...args); } catch { v = false; } if (v) return v; if (Date.now() - t0 > 4000) throw new assert.AssertionError({ message: `never happened: ${what || fn}` }); await sleep(25); } },
    // ---- the fake database, as stored ----
    stored: (t) => ev((x) => JSON.parse(localStorage.getItem('__fake_db') || '{"tables":{}}').tables[x] || [], t),
    accounts: () => ev(() => JSON.parse(localStorage.getItem('__fake_db') || '{"users":[]}').users.map((u) => u.email)),
    // Changes every stored row of a table (to set up a starting point the site itself can't make).
    changeStored: (t, patch) => ev((x, v) => { var d = JSON.parse(localStorage.getItem('__fake_db')); d.tables[x].forEach(function (r) { Object.assign(r, v); }); localStorage.setItem('__fake_db', JSON.stringify(d)); }, t, patch),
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
    async resize(width, height) { await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await page.until((w, h) => innerWidth === w && innerHeight === h, 'window resized', width, height); },
    // Any page: controls without a name, controls under 44 px (text links in a sentence excepted), text under 4.5:1 (the logo, large and bold: under 3:1, Session 26).
    // Looks at every button, link, field and text there is; knows no element of this site.
    access: () => ev(() => {
      var seen = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden', top = [].filter.call(document.querySelectorAll('[role="dialog"]'), seen).pop(), root = top || document.body;
      var show = (e) => (e.dataset.test || e.id || e.className || e.tagName) + ' "' + (e.textContent || '').trim().slice(0, 30) + '"', unnamed = [], small = [], faint = [];
      [].filter.call(root.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea'), seen).forEach((e) => {
        var by = e.getAttribute('aria-labelledby'), name = (e.getAttribute('aria-label') || (by && by.split(' ').map((i) => (document.getElementById(i) || {}).textContent || '').join('')) || (e.labels && e.labels.length && e.labels[0].textContent) || (/BUTTON|A/.test(e.tagName) && e.textContent) || '').trim();
        if (!name) unnamed.push(show(e));
        var host = e.labels && /checkbox/.test(e.type) ? e.labels[0] : e, h = host.getBoundingClientRect().height, after = getComputedStyle(e, '::after');
        var inText = e.tagName === 'A' && getComputedStyle(e).display === 'inline' || /role|legal/.test((e.closest('.legal') || {}).className || ''), stretched = after.position === 'absolute' && after.content !== 'none';
        if (h < 43.5 && !inText && !stretched) small.push(show(e) + ' ' + Math.round(h));
      });
      var rgb = (c) => { var m = c.match(/[\d.]+/g).map(Number); return m.length < 4 ? m.concat(1) : m; };
      var lum = (c) => { var v = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      var walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
      while ((n = walk.nextNode())) {
        var e = n.parentElement; if (!n.textContent.trim() || !e || !seen(e) || e.disabled || /SCRIPT|STYLE|OPTION/.test(e.tagName) || e.closest('.toast')) continue;
        var bg = [255, 255, 255, 1]; for (var x = e; x; x = x.parentElement) { var b = rgb(getComputedStyle(x).backgroundColor); if (b[3] === 1) { bg = b; break; } }
        var a = lum(rgb(getComputedStyle(e).color)), c = lum(bg), ratio = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
        if (ratio < (e.closest('[data-test="logo"]') ? 3 : 4.5)) faint.push(show(e) + ' ' + ratio.toFixed(2));
      }
      return { unnamed, small: [...new Set(small)], faint: [...new Set(faint)] };
    }),
    // A picture of the whole page (for the report's screenshots; no test uses it)
    async shot(file, { full = true } = {}) { const { contentSize: c } = await s('Page.getLayoutMetrics'); const { data } = await s('Page.captureScreenshot', full ? { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: Math.ceil(c.width), height: Math.min(Math.ceil(c.height), 6000), scale: 1 } } : { format: 'png' }); fs.writeFileSync(file, Buffer.from(data, 'base64')); },
    // Presses one key on the keyboard (Escape, ArrowLeft, ArrowRight, Tab, Enter)
    async key(k) { const vk = { Escape: 27, ArrowLeft: 37, ArrowRight: 39, Tab: 9, Enter: 13 }[k]; const enter = k === 'Enter' ? { text: '\r' } : {}; /* a real Enter presses the button it is on */ for (const type of [k === 'Enter' ? 'keyDown' : 'rawKeyDown', 'keyUp']) await s('Input.dispatchKeyEvent', { type, ...(type === 'keyDown' ? enter : {}), key: k, code: k, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }); },
    // Moves the mouse there without pressing (Session 26), or touches there with a finger
    moveTo: (x, y) => s('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }),
    async touchAt(x, y) { await s('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await s('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); },
    async clickAt(x, y) { for (const type of ['mousePressed', 'mouseReleased']) await s('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); },
    // Pastes into a field as a person would: the field's own limit counts (fill does not mind it) (Session 32)
    async paste(sel, v) { await page.fill(sel, ''); await s('Input.insertText', { text: v }); },
    async fill(sel, v) { await page.until((x, val) => { var e = [].find.call(document.querySelectorAll(x), function (y) { return y.getClientRects().length; }); if (!e) return false; e.focus(); e.value = val; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; }, `field ${sel}`, sel, v); },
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
