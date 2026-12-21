// engine.mjs — runs index.html's own script in Node, so the generated pages say exactly what the site says.
// How: the page's main <script>, unchanged, runs in a closed node:vm space with a stand-in page (below): elements only remember
// the text put in them; timers, scrolling, sign-in and the network do nothing. Then the site's own functions are asked
// (parseSupabaseRecord, getCampSeason, renderCampPage, openUmbrellaDetail, campCard …). No rule of the site is written again here.
// tests-site/session41-pages.test.mjs compares the result with the real app in Chrome.
import vm from 'node:vm';

// Everything used from index.html. One missing: stop, with its name (never a half-made page).
const NEEDED = ['parseSupabaseRecord', 'linkUmbrellaPrograms', 'getCampSeason', 'renderCampPage', 'openUmbrellaDetail', 'pbRender', 'campCard', 'typeLabel', 'typeKey', 'tintStyle', 'cityText', 'isOneCity',
  'bySoonest', 'withoutListedProviders', 'nearbyOf', 'regOpensText', 'shortDay', 'longDay', 'campLink', 'heartHtml', 'isFresh', 'setCampArt', 'renderGallery', 'showPage', 'wideRange', 'calendarButtonLabel'];
const NEEDED_VARS = ['SC_HEADERS', 'SC_FOOTER', 'SEASON_YEAR', '_seasonRows', '_openWeeks', 'pbShownCount', 'umbrellaCurrentCamp', 'detailSource'];

function standInPage() {
  const byId = {};
  const el = () => ({ style: {}, dataset: {}, hidden: false, innerHTML: '', textContent: '', className: '', value: '', href: '', children: [], options: [],
    classList: { add() {}, remove() {}, toggle: () => false, contains: () => false }, setAttribute() {}, removeAttribute() {}, getAttribute: () => null, hasAttribute: () => false,
    addEventListener() {}, removeEventListener() {}, appendChild() {}, insertAdjacentHTML() {}, querySelector: () => el(), querySelectorAll: () => [], remove() {}, focus() {}, closest: () => null, contains: () => false, getClientRects: () => [] });
  const never = () => new Promise(() => {}), nothing = () => {};
  const query = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? nothing : () => query) });   // a database question that is never answered
  const space = {
    document: { getElementById: (i) => (byId[i] ||= el()), querySelector: el, querySelectorAll: () => [], createElement: el, addEventListener: nothing, body: el(), head: el(), documentElement: el(), title: '', hidden: false, activeElement: null },
    location: { hash: '', search: '', pathname: '/', href: 'https://popcamps.one/', reload: nothing }, history: { state: null, replaceState: nothing, pushState: nothing, back: nothing, go: nothing },
    navigator: {}, localStorage: { getItem: () => null, setItem: nothing, removeItem: nothing }, console: { log: nothing, warn: nothing, error: nothing },
    supabase: { createClient: () => ({ from: () => query, auth: { onAuthStateChange: nothing, getSession: never } }) }, fetch: never, gtag: nothing, track: nothing,
    setTimeout: () => 0, clearTimeout: nothing, setInterval: () => 0, clearInterval: nothing, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener: nothing }),
    MutationObserver: class { observe() {} }, innerWidth: 1200, innerHeight: 800, scrollY: 0, scrollTo: nothing, addEventListener: nothing, removeEventListener: nothing, URLSearchParams, URL,
  };
  space.window = space;
  return space;
}

export function startEngine({ html, rows, now }) {
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).sort((a, b) => b.length - a.length)[0];
  if (!script || !script.includes('function renderCampPage')) throw new Error('index.html: the main script was not found.');
  const space = vm.createContext(standInPage());
  if (now) vm.runInContext(`(function(){ var D = Date, at = ${Number(now)}; Date = class extends D { constructor(...a) { super(...(a.length ? a : [at])); } static now() { return at; } }; })()`, space);
  try { vm.runInContext(script, space, { filename: 'index.html (script)', timeout: 20000 }); } catch (e) { throw new Error(`index.html's script could not run in the generator: ${e.message}`); }
  const missing = vm.runInContext(`${JSON.stringify(NEEDED)}.filter(function(n){ return eval('typeof ' + n) !== 'function'; }).concat(${JSON.stringify(NEEDED_VARS)}.filter(function(n){ return eval('typeof ' + n) === 'undefined'; }))`, space);
  if (missing.length) throw new Error(`index.html no longer has: ${missing.join(', ')}. The generator (site-pages/engine.mjs) needs an update.`);
  // Rows go in as text and come out as text: nothing is shared with the generator itself
  space.__rows = JSON.stringify(rows);
  const out = vm.runInContext(`(function(){
    var R = JSON.parse(__rows), g = function(i){ return document.getElementById(i); };
    // What a saved page can't have: hearts (they need the app), photos (off), the 30-day "Updated by the camp" badge (it would outlive its days)
    showPage = setCampArt = renderGallery = function(){}; heartHtml = function(){ return ''; }; isFresh = function(){ return false; };
    // P, Dec 21, 2026: on these pages a registration date always has its year (the app leaves out this year's)
    regOpensText = (function(app){ return function(s){ var short = shortDay, long = longDay; shortDay = function(iso){ return short(iso) + ', ' + iso.slice(0, 4); }; longDay = shortDay; try { return app(s); } finally { shortDay = short; longDay = long; } }; })(regOpensText);
    // As loadCampsFromSupabase and loadSeasonRows do
    var parsed = R.camps.filter(function(r){ var n = r.camp_name || ''; return n && !n.startsWith('←') && !n.startsWith('EXAMPLE'); }).map(parseSupabaseRecord);
    linkUmbrellaPrograms(parsed);
    camps = parsed.filter(function(c){ return c.displayType !== 'sub-program'; }); window.subPrograms = parsed.filter(function(c){ return c.displayType === 'sub-program'; });
    var map = new Map(), bySeason = new Map();
    R.seasons.forEach(function(s){ var e = { season: s, sessions: [] }; map.set(s.camp_id, e); bySeason.set(s.id, e); });
    R.sessions.forEach(function(x){ var e = bySeason.get(x.camp_season_id); if (e) e.sessions.push(x); });
    _seasonRows = R.seasons.length ? map : null; loadState = 'ready';
    var idOf = function(c){ return c ? c.supabaseId : null; }, open = new Proxy({}, { get: function(){ return true; } });
    var list = parsed.map(function(c) {
      var s = getCampSeason(c), parent = c.displayType === 'sub-program' ? camps.find(function(p){ return p.name === c.parentId; }) || null : null;
      var o = { id: c.supabaseId, index: c.id, name: c.name, kind: c.displayType, place: c.location, oneCity: isOneCity(c.location), city: cityText(c.location), parent: idOf(parent), overnight: !!c.overnight,
        type: typeLabel(c), typeKey: typeKey(c), tint: tintStyle(c), status: s.status, ages: s.agesText, range: s.status === 'dates' ? wideRange(s.start, s.end, false) : '', datesText: s.datesText, link: campLink(c), card: campCard(c) };
      if (c.umbrella) {
        openUmbrellaDetail(c.id); pbShownCount = 1e9; pbRender(); // every program, not the first 8
        o.provider = { loc: g('umb-loc').textContent, summary: g('umb-summary').textContent, website: g('umb-website-btn').style.display === 'none' ? '' : g('umb-website-btn').href, count: g('pb-count').textContent, cards: g('pb-list').innerHTML };
        o.bare = !s.agesText && !pbPrograms.length;
      } else {
        umbrellaCurrentCamp = parent; detailSource = 'search'; _openWeeks = { camp: c.id, on: open }; // every week open
        renderCampPage(c);
        o.camp = { loc: g('detail-loc').textContent, tiles: g('detail-tiles').innerHTML, checked: g('detail-checked').hidden ? '' : g('detail-checked').innerHTML, more: g('detail-more').innerHTML, actions: g('detail-cta-card').innerHTML, calendar: calendarButtonLabel(c.id) };
        o.last = /data-test="last-summer"/.test(o.camp.more);
        o.bare = s.status !== 'dates' && s.status !== 'not_running' && !s.agesText && !s.hours && !s.regText && !c.desc && !o.last; // only a name and a place
      }
      return o;
    });
    // A city's listings, as the app's city search shows them: programs in, a provider out when one of its programs is listed; soonest first
    var cities = {};
    parsed.forEach(function(c){ if (isOneCity(c.location) && !cities[c.location]) {
      var all = camps.concat(window.subPrograms).filter(function(x){ return x.location === c.location; });
      cities[c.location] = { place: c.location, city: cityText(c.location), ids: bySoonest(withoutListedProviders(all, all), '', '').map(idOf), nearby: nearbyOf(c.location) };
    } });
    return JSON.stringify({ year: SEASON_YEAR, list: list, cities: cities, headers: SC_HEADERS, footer: SC_FOOTER });
  })()`, space, { timeout: 60000 });
  return JSON.parse(out);
}
