// build.mjs — turns the live rows into the finished files. Pure: reads and writes nothing itself (generate.mjs does), so tests can call it.
// The facts come from engine.mjs (the site's own code). This file only places them: page frame, links, titles, addresses, sitemap.
import crypto from 'node:crypto';
import { startEngine } from './engine.mjs';

export const SITE = 'https://popcamps.one', CITY_MIN = 5;   // P, Dec 21, 2026: a city page from 5 listings on
export const MARK = '<!-- Made by site-pages/generate.mjs from the live listings and index.html. Never edit by hand: change index.html or the generator, then run it again. -->';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const longDate = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8))}, ${iso.slice(0, 4)}`;

// ---------- addresses ----------
export function slugOf(text) {
  return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/\+/g, ' plus ').replace(/['’‘]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
// "Seattle, WA", "Seattle WA" and "Seattle, Washington" are one city
export const citySlug = (place) => slugOf(String(place).trim().replace(/^(.+?)[\s,]+(wa|washington)\.?$/i, '$1'));
const hasWords = (name, words) => !!slugOf(words) && `-${slugOf(name)}-`.includes(`-${slugOf(words)}-`);
// Every listing's address. One already in pages.json never changes. Two that would be the same get their id; so does a newcomer.
export function assignSlugs(list, known) {
  const out = new Map(), taken = new Set(), by = new Map();
  for (const [id, e] of Object.entries(known)) { out.set(Number(id), e.slug); taken.add(e.slug); }
  for (const c of list) if (!out.has(c.id)) {
    const s = slugOf(c.oneCity && !hasWords(c.name, c.city) ? `${c.name} ${c.city}` : c.name) || 'camp';
    if (!by.has(s)) by.set(s, []); by.get(s).push(c.id);
  }
  for (const [s, ids] of by) for (const id of ids) { let v = ids.length > 1 || taken.has(s) ? `${s}-${id}` : s; while (taken.has(v)) v += '-camp'; out.set(id, v); taken.add(v); }
  return out;
}

// ---------- titles and descriptions ----------
const fit = (options, max = 155) => options.find((o) => o.length <= max) || options.at(-1).slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
const inPlace = (c) => (!c.oneCity || hasWords(c.name, c.city) ? c.name : `${c.name} in ${c.place}`);
const titleOf = (c) => (!c.oneCity || hasWords(c.name, c.city) ? c.name : `${c.name} – ${c.place}`);
function describe(c, year) {
  const facts = [c.overnight ? 'overnight' : '', c.ages ? `ages ${c.ages}` : ''].filter(Boolean).join(', '), start = inPlace(c) + (facts ? `: ${facts}` : '');
  if (c.kind === 'umbrella') return fit([`${start}. See all ${c.provider.count} on PopCamps.`, `${start}. On PopCamps.`, `${c.name}. On PopCamps.`]);
  if (c.status === 'dates') { const d = `${start}${facts ? ', ' : ': '}${year} dates ${c.range}.`; return fit([...(c.link ? [`${d} See sessions and register on the camp's website. On PopCamps.`] : []), `${d} See sessions on PopCamps.`, `${d} On PopCamps.`, d, `${c.name}. On PopCamps.`]); }
  const d = `${start}. ${c.datesText}.`;
  return fit([...(c.last && c.status !== 'not_running' ? [`${d} See last summer's dates (${year - 1}) for reference.`] : []), d, `${c.name}. ${c.datesText}.`, `${c.name}. On PopCamps.`]);
}

// ---------- pieces taken from index.html ----------
function piece(html, re, what) { const m = html.match(re); if (!m) throw new Error(`index.html: ${what} was not found.`); return m[1]; }
function partsOf(html) {
  return {
    css: piece(html, /<style>\n?([\s\S]*?)<\/style>/, 'the <style> block'),
    analytics: piece(html, /(<!-- Google tag \(gtag\.js\) -->[\s\S]*?<\/script>[\s\S]*?<\/script>)/, 'the Google Analytics tag'),
    icons: ['<meta name="theme-color"', '<link rel="icon"', '<link rel="apple-touch-icon"', '<link rel="preconnect" href="https://fonts.googleapis.com"', '<link rel="preconnect" href="https://fonts.gstatic.com"', '<link href="https://fonts.googleapis.com'].map((s) => piece(html, new RegExp(`(${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^>]*>)`), s)).join('\n'),
    picture: [...html.matchAll(/<meta (?:property="og:(?:image[^"]*|site_name)"|name="twitter:(?:image[^"]*|card)") content="[^"]*">/g)].map((m) => m[0]).join('\n'),
    disclaimer: piece(html, /(<p class="disclaimer">[\s\S]*?<\/p>)/, 'the disclaimer'),
    footer: piece(html, /<footer class="foot"[^>]*>([\s\S]*?)<\/footer>/, 'the footer'),
  };
}
// The one shared style file: index.html's styles as they are, then the same looks for links where the app has buttons
export function pagesCss(html) {
  const css = partsOf(html).css, twins = [];
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/^\s*((?:\.nav-links|\.mobile-menu|footer\.foot) button[^{,]*)\{([^{}]*)\}/gm)) twins.push(`${m[1].replace(' button', ' a')}{${m[2]}}`);
  if (twins.length < 6) throw new Error('index.html: the menu and footer button styles were not found.');
  return `/* Made by site-pages/generate.mjs. Never edit by hand. First index.html's <style> block, unchanged; then what only the generated pages need. */
${css}
/* ── Generated pages: links that look like the app's buttons (copied from the rules above by the generator) ── */
${twins.join('\n')}
.logo,.nav-links a,.mobile-menu a,.nav-account,.chip,.card-link{text-decoration:none;}
.nav-links a,.nav-account,footer.foot .fl a{display:inline-flex;align-items:center;}
.camp-card .top{min-height:44px;} /* no heart here: the card keeps its height */
.rows div.wk-btn:hover{background:none;}
.crumbs{padding:12px 4px;font-size:14px;line-height:1.6;color:var(--soft);}
.crumbs a{color:var(--deep);font-weight:600;}
.places p{margin:0 4px 8px;font-size:15px;line-height:1.7;}
main:focus{outline:none;}
`;
}
// The drawings as files of their own (each once, still)
const drawing = (svg) => svg.replace(/^<svg class="[^"]*"/, '<svg xmlns="http://www.w3.org/2000/svg"').replace(/^(<svg[^>]*?) style="[^"]*"/, '$1').replace(/^(<svg[^>]*?) aria-hidden="true"/, '$1');
export const PAGES_JS = `// Made by site-pages/generate.mjs. The phone menu of the generated pages; everything else on them works without a script.
(function () {
  var menu = document.getElementById('mob-menu'), btn = document.querySelector('.hamburger'), scrim = document.getElementById('menu-scrim');
  function toggle(open) { menu.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); scrim.hidden = !open; }
  btn.addEventListener('click', function () { toggle(!menu.classList.contains('open')); });
  scrim.addEventListener('click', function () { toggle(false); });
  window.addEventListener('pageshow', function () { toggle(false); });
  document.addEventListener('keydown', function (e) {
    if (!menu.classList.contains('open')) return;
    if (e.key === 'Escape') { toggle(false); btn.focus(); return; }
    if (e.key !== 'Tab') return;
    var f = [btn].concat([].slice.call(menu.querySelectorAll('a'))), i = f.indexOf(document.activeElement);
    if (e.shiftKey ? i <= 0 : i < 0 || i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : i < 0 ? 1 : 0].focus(); }
  });
})();
`;

// ---------- the page frame ----------
function footerHtml(raw, year) {
  const trees = Array(7).fill('<img class="ft-trees" src="/static/footer-trees.svg" alt="" width="400" height="76">').join('');
  const f = raw.trim().replace('<span id="foot-year"></span>', String(year)).replace(/<button type="button" data-test="(foot-(?:privacy|terms))" onclick="showPage\('(privacy|terms)'\)">([^<]*)<\/button>/g, '<a data-test="$1" href="/#$2">$3</a>');
  if (/<button|onclick/.test(f)) throw new Error('index.html: the footer has a button the generator does not know.');
  return `<footer class="foot" data-test="footer"><div class="ft-row" aria-hidden="true">${trees}</div>\n  ${f}\n</footer>`;
}
function frame(P, { title, description, url, body, data, noindex, year }) {
  const links = [['/', 'Find camps', 'nav-search'], ['/#calendar', 'My calendar', 'nav-calendar'], ['/#family', 'My family', 'nav-profile'], ['/#owners', 'For camp owners', 'nav-portal']];
  const nav = links.map(([h, t, n], i) => `<a data-test="${n}" href="${h}"${i ? '' : ' class="active"'}>${t}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
${MARK}
${P.analytics}
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:type" content="website">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
${P.picture}
${P.icons}
<link rel="stylesheet" href="/static/pages.css">
<noscript><style>.hamburger{display:none!important;}</style></noscript>
${data ? `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>\n` : ''}</head>
<body>
<a class="btn-white skip" data-test="skip-link" href="#pages">Skip to content</a>
<nav class="top" data-test="nav" aria-label="Main">
  <div class="bar">
    <a class="logo" data-test="logo" href="/" aria-label="PopCamps"><span class="pop" aria-hidden="true"><span>P</span><span>o</span><span>p</span></span><span aria-hidden="true">Camps</span></a>
    <div class="nav-links">${nav}</div>
    <div class="nav-right">
      <a data-test="nav-account" class="nav-account" href="/#family">Sign up / Log in</a>
      <button type="button" data-test="nav-menu" class="iconbtn hamburger" aria-label="Menu" aria-expanded="false" aria-controls="mob-menu"><svg aria-hidden="true" class="ico" width="20" height="20" viewBox="0 0 22 22"><path d="M4 7h14M4 11h14M4 15h14"/></svg></button>
    </div>
  </div>
</nav>
<div class="scrim menu-scrim" id="menu-scrim" hidden></div>
<div class="mobile-menu" id="mob-menu">${nav.replace(' class="active"', '')}</div>
<main id="pages" data-test="generated-page" tabindex="-1">
${body}
</main>
${footerHtml(P.footer, year)}
<script src="/static/pages.js" defer></script>
</body>
</html>
`;
}
const crumbs = (list) => `<nav class="crumbs" data-test="crumbs" aria-label="Breadcrumb">${list.map(([t, h]) => (h ? `<a href="${h}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`)).join(' › ')}</nav>`;
const crumbData = (list, url) => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([t, h], i) => ({ '@type': 'ListItem', position: i + 1, name: t, item: h ? SITE + h : url })) });
const hero = (c, inside) => `<section class="camp-hero with-art" style="${c.tint}"><img class="pc-hills sc-art" src="/static/art-${c.typeKey.toLowerCase()}.svg" alt="" style="position:absolute;left:0;right:0;bottom:0;width:100%;height:100px;display:block;pointer-events:none">
<span class="pill" data-test="camp-type">${esc(c.type)}</span>
<h1 data-test="camp-name">${esc(c.name)}</h1>
${inside}
</section>`;
const UPDATED = '@@UPDATED@@', updatedLine = `<p class="muted" data-test="page-updated" style="font-size:14px;margin:6px 4px 24px">This page was last updated ${UPDATED}.</p>`;

// ---------- everything ----------
// pages: pages.json as it is now ({ total, camps: { id: { slug, print, changed, gone? } }, cities: { slug: { place, print, changed } } })
// want: { cities: ['kirkland'], grow: [cities that have a page: their new camps get one too] } or { all: true, newCities: true|false }; today: 'YYYY-MM-DD' (Pacific)
// gone: ids P said yes to (the page becomes "This camp isn't listed anymore")
export function build({ html, rows, pages = {}, want, today, now, gone = [], home }) {
  const known = { total: 0, camps: {}, cities: {}, ...pages }, notes = [];
  // The app shows last summer's data when the 2027 tables are empty. In saved pages that would wipe out every 2027 date: stop
  if (!rows.camps.length || !rows.seasons.length || !rows.sessions.length) throw new Error('A table came back empty. Nothing written.');
  if (known.total && rows.camps.length < known.total * 0.95) throw new Error(`Only ${rows.camps.length} listings, ${known.total} last time (more than 5% fewer). Nothing written.`);
  const P = partsOf(html), E = startEngine({ html, rows, now }), byId = new Map(E.list.map((c) => [c.id, c])), byIndex = new Map(E.list.map((c) => [String(c.index), c]));
  if (byId.size !== E.list.length) throw new Error('Two listings have the same id. Nothing written.');
  const slugs = assignSlugs(E.list, known.camps);

  // Which cities and camps have a page
  const cityBySlug = new Map(); for (const c of Object.values(E.cities)) { const s = citySlug(c.place); if (cityBySlug.has(s)) throw new Error(`Two spellings of one city: "${cityBySlug.get(s).place}" and "${c.place}". Nothing written.`); cityBySlug.set(s, { ...c, slug: s }); }
  const cityOn = new Set();
  for (const s of Object.keys(known.cities)) { if (cityBySlug.has(s)) cityOn.add(s); else notes.push(`City page without camps: /summer-camps/${s}/ is left as it is. Remove it? (P)`); }
  for (const s of want.cities || []) { const c = cityBySlug.get(s); if (!c) throw new Error(`No city "${s}".`); if (c.ids.length < CITY_MIN && !cityOn.has(s)) throw new Error(`${c.place} has ${plural(c.ids.length, 'listing')}; a city page needs ${CITY_MIN}.`); cityOn.add(s); }
  if (want.all) for (const [s, c] of cityBySlug) if (c.ids.length >= CITY_MIN && !cityOn.has(s)) { if (want.newCities) cityOn.add(s); else notes.push(`New city page possible: ${c.place} (${c.ids.length} listings). Add it with --new-cities after P's yes.`); }
  const on = new Set(Object.keys(known.camps).map(Number).filter((id) => byId.has(id)));
  for (const c of E.list) if (want.all || [...(want.cities || []), ...(want.grow || [])].some((s) => c.oneCity && citySlug(c.place) === s)) on.add(c.id);

  const campUrl = (id) => (on.has(id) ? `/camps/${slugs.get(id)}/` : `/#camp-${id}`), cityUrl = (s) => `/summer-camps/${s}/`;
  const cityOf = (c) => (c.oneCity && cityOn.has(citySlug(c.place)) ? cityBySlug.get(citySlug(c.place)) : null);
  // The app's buttons become links; one this doesn't know stops everything
  const cardLinks = (h) => h.replace(/<button type="button" class="card-link" data-test="card-name" onclick="openCampById\((\d+)\)">([\s\S]*?)<\/button>/g, (m, i, name) => `<a class="card-link" data-test="card-name" href="${campUrl(byIndex.get(i).id)}">${name}</a>`);
  const actionLinks = (c) => c.camp.actions
    .replace(/<a class="btn" id="detail-reg-btn"/, `<a class="btn" onclick="track('visit_camp_website',{camp_id:${c.id}})"`)
    .replace(/<button type="button" class="btn"[^>]*onclick="openRegFlow\('(?:contact|phone)'\)">([^<]*)<\/button>/, `<a class="btn" data-test="contact-camp" href="/#contact-${c.id}">$1</a>`)
    .replace(/<button type="button" class="btn-white" id="detail-sched-btn" data-test="add-to-calendar"><\/button>/, `<a class="btn-white" data-test="add-to-calendar" href="/#camp-${c.id}">${esc(c.camp.calendar)}</a>`)
    .replace(/<button type="button" class="link" onclick="openUmbrellaDetail\(umbrellaCurrentCamp\.id\)">([^<]*)<\/button>/, `<a class="link" data-test="all-programs" href="${campUrl(c.parent)}">$1</a>`);
  const openWeeks = (h) => h.replace(/<p class="muted" data-test="week-hint"[^>]*>[^<]*<\/p>/, '')
    .replace(/<button type="button" class="r wk-btn"([^>]*?) aria-expanded="true" aria-controls="[^"]*" onclick="toggleWeek\(this\)">([\s\S]*?)<svg[\s\S]*?<\/svg><\/button>/g, '<div class="r wk-btn"$1>$2</div>');

  const ownInfo = (c) => `<p class="muted" style="font-size:14px;margin:6px 4px 0">Is this your camp? <a class="link" data-test="change-from-camp" style="font-size:14px" href="/#owners-change-${c.id}">Change this camp's info</a></p>`;
  if (!html.includes('Is this your camp? <button type="button" class="link" data-test="change-from-camp"') || !html.includes(">Change this camp's info</button>")) throw new Error('index.html: the "Is this your camp?" line changed. The generator needs an update.');

  // Same name, same city: the ages tell them apart in the title
  const baseTitles = new Map(); for (const c of E.list) baseTitles.set(titleOf(c), (baseTitles.get(titleOf(c)) || 0) + 1);
  const made = []; // { file, url, key, id, page: {…}, inMap }
  for (const id of [...on].sort((a, b) => a - b)) {
    const c = byId.get(id), url = `${SITE}${campUrl(id)}`, city = cityOf(c), t = titleOf(c), title = `${t}${baseTitles.get(t) > 1 && c.ages ? ` (ages ${c.ages})` : ''} · PopCamps`, description = describe(c, E.year);
    const trail = [['PopCamps', '/'], city ? [`Summer camps in ${c.place}`, cityUrl(city.slug)] : ['Summer camps by city', '/summer-camps/'], [c.name, '']];
    let body;
    if (c.kind === 'umbrella') {
      const p = c.provider;
      body = `<div class="wrap" style="max-width:860px;padding-bottom:16px">
${crumbs(trail)}
${hero(c, `<p data-test="camp-loc">${esc(p.loc)}</p>${p.summary ? `\n<p data-test="umbrella-ages" style="margin-top:6px">${esc(p.summary)}</p>` : ''}${p.website ? `\n<a class="link" data-test="umbrella-website" href="${esc(p.website)}" target="_blank" rel="noopener" style="margin-top:6px" onclick="track('visit_camp_website',{camp_id:${id}})">Camp's website ↗</a>` : ''}`)}
<h2 class="block-h" data-test="program-count">${esc(p.count)}</h2>
<div class="camps-grid" data-test="programs">${cardLinks(p.cards)}</div>
${P.disclaimer}
${ownInfo(c)}
${updatedLine}
</div>`;
    } else {
      const k = c.camp;
      body = `<div class="wrap">
${crumbs(trail)}
<div class="camp-cols">
<div>
${hero(c, `<p data-test="camp-loc">${esc(k.loc)}</p>`)}
<section class="tiles" data-test="camp-tiles" style="${c.tint}">${k.tiles}</section>
${k.checked ? `<p class="checked" data-test="camp-checked">${k.checked}</p>` : ''}
</div>
<aside><section class="actions" data-test="camp-actions">${actionLinks(c)}</section></aside>
<div data-test="camp-more">${openWeeks(k.more)}</div>
</div>
${P.disclaimer}
${ownInfo(c)}
${updatedLine}
</div>`;
    }
    const data = (changed) => ({ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebPage', '@id': url, url, name: c.name, description, dateModified: changed, isPartOf: { '@type': 'WebSite', name: 'PopCamps', url: `${SITE}/` } }, crumbData(trail, url)] });
    made.push({ file: `camps/${slugs.get(id)}/index.html`, url, kind: 'camps', key: String(id), title, description, body, data, noindex: c.bare, name: c.name });
  }

  // City pages
  for (const s of [...cityOn].sort()) {
    const ci = cityBySlug.get(s), url = SITE + cityUrl(s), list = ci.ids.map((id) => byId.get(id)), dated = list.filter((c) => c.status === 'dates'), off = list.filter((c) => c.status === 'not_running'), rest = list.filter((c) => c.status !== 'dates' && c.status !== 'not_running');
    const group = (h, l, test) => (l.length ? `<h2 class="undated-head" data-test="${test}">${h} (${l.length})</h2>${l.map((c) => cardLinks(c.card)).join('')}` : '');
    const near = ci.nearby.map(citySlug).filter((x) => cityOn.has(x) && x !== s), trail = [['PopCamps', '/'], ['Summer camps by city', '/summer-camps/'], [ci.city, '']];
    const description = fit([`${plural(list.length, 'summer camp')} for kids in ${ci.place} on PopCamps${dated.length ? `, ${dated.length} with ${E.year} dates` : ''}. Compare ages, hours and sessions.`]);
    const body = `<div class="wrap">
${crumbs(trail)}
<h1 class="h1" data-test="city-name" style="margin:4px 4px 0">Summer camps in ${esc(ci.place)}</h1>
<p class="count" data-test="city-count"><b>${plural(list.length, 'camp')}</b>${dated.length ? ` · ${dated.length} with ${E.year} dates` : ''}</p>
<div class="camps-grid" data-test="city-camps">${group(`${E.year} dates posted`, dated, 'dated-head')}${group(`${E.year} dates not yet on PopCamps`, rest, 'undated-head')}${group(`Not running in ${E.year}`, off, 'off-head')}</div>
${near.length ? `<h2 class="block-h">Nearby cities</h2><div class="chips" data-test="nearby">${near.map((x) => `<a class="chip tagchip" href="${cityUrl(x)}">${esc(cityBySlug.get(x).city)}</a>`).join('')}</div>` : ''}
<p style="margin:14px 4px 0"><a class="link" data-test="city-search" href="/#search?city=${encodeURIComponent(ci.city)}">Search these camps by age and dates</a></p>
${P.disclaimer}
${updatedLine}
</div>`;
    const data = (changed) => ({ '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', '@id': url, url, name: `Summer camps in ${ci.place}`, description, dateModified: changed, isPartOf: { '@type': 'WebSite', name: 'PopCamps', url: `${SITE}/` } }, crumbData(trail, url),
      { '@type': 'ItemList', numberOfItems: list.length, itemListElement: [...dated, ...rest, ...off].filter((c) => on.has(c.id)).map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, url: SITE + campUrl(c.id) })) }] });
    made.push({ file: `summer-camps/${s}/index.html`, url, kind: 'cities', key: s, place: ci.place, title: `Summer camps in ${ci.place} · PopCamps`, description, body, data, name: ci.place });
  }

  // All cities: every camp with a page can be reached from here, through its city or by name
  if (cityOn.size) {
    const url = `${SITE}/summer-camps/`, trail = [['PopCamps', '/'], ['Summer camps by city', '']], towns = [...cityOn].map((s) => cityBySlug.get(s)).sort((a, b) => (a.city < b.city ? -1 : 1));
    const camps = (l) => l.map((c) => `<a href="${campUrl(c.id)}">${esc(c.name)}</a>`).join(' · '), left = [...on].map((id) => byId.get(id)).filter((c) => !cityOf(c)), others = new Map();
    for (const c of left.filter((x) => x.oneCity).sort((a, b) => (a.city + a.name < b.city + b.name ? -1 : 1))) others.set(c.city, [...(others.get(c.city) || []), c]);
    const several = left.filter((x) => !x.oneCity), first = towns.slice().sort((a, b) => b.ids.length - a.ids.length).slice(0, 3).map((t) => t.city);
    const description = `Find summer camps for kids in ${first.length > 2 ? `${first.join(', ')} and more Washington cities` : `${first.join(' and ')}, Washington,`} on PopCamps.`;
    const body = `<div class="wrap">
${crumbs(trail)}
<h1 class="h1" data-test="cities-name" style="margin:4px 4px 14px">Summer camps by city</h1>
<div class="chips" data-test="cities">${towns.map((t) => `<a class="chip tagchip" href="${cityUrl(t.slug)}">${esc(t.city)} · ${plural(t.ids.length, 'camp')}</a>`).join('')}</div>
${others.size ? `<section class="places" data-test="other-places"><h2 class="block-h">Other places in Washington</h2>${[...others].map(([n, l]) => `<p><b>${esc(n)}:</b> ${camps(l)}</p>`).join('')}</section>` : ''}
${several.length ? `<section class="places"><h2 class="block-h">Several locations</h2><p>${camps(several)}</p></section>` : ''}
${P.disclaimer}
${updatedLine}
</div>`;
    const data = (changed) => ({ '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', '@id': url, url, name: 'Summer camps by city', description, dateModified: changed, isPartOf: { '@type': 'WebSite', name: 'PopCamps', url: `${SITE}/` } }, crumbData(trail, url)] });
    made.push({ file: 'summer-camps/index.html', url, kind: 'hub', key: 'hub', title: 'Summer camps by city in Washington · PopCamps', description, body, data, name: 'all cities' });
  }

  // Camps that left the database. Their page stays as it is until P's yes (gone); then it says so, in the app's own words
  const lost = Object.keys(known.camps).filter((id) => !byId.has(Number(id)) && !known.camps[id].gone && !gone.includes(Number(id)));
  for (const id of gone) if (byId.has(id) || !known.camps[id]) throw new Error(`--gone ${id}: ${byId.has(id) ? 'this camp is still listed' : 'there is no page for it'}. Nothing written.`);
  const goneIds = Object.keys(known.camps).filter((id) => !byId.has(Number(id)) && (known.camps[id].gone || gone.includes(Number(id))));
  if (goneIds.length) {
    const words = piece(html, /data-test="camp-gone"><h1[^>]*>([^<]*)<\/h1><p>/, 'the "isn’t listed anymore" screen'), text = piece(html, /data-test="camp-gone"><h1[^>]*>[^<]*<\/h1><p>([^<]*)<\/p>/, 'the "isn’t listed anymore" text');
    for (const id of goneIds) made.push({ file: `camps/${known.camps[id].slug}/index.html`, url: `${SITE}/camps/${known.camps[id].slug}/`, kind: 'camps', key: id, gone: true, noindex: true, title: 'Camp not listed · PopCamps', description: words + '.', name: id, data: null,
      body: `<div class="wrap" style="max-width:640px;padding-top:24px;padding-bottom:40px"><div class="state" data-test="camp-gone"><h1 class="h1" style="font-size:24px;margin:0 0 8px">${words}</h1><p>${text}</p><a class="btn" href="/summer-camps/">Search camps by city</a></div></div>` });
  }

  // Fingerprints: a page's date moves only when its own words change (not for the header, the footer or the styles)
  const next = { note: 'Kept by site-pages/generate.mjs. An address (slug) here never changes. Never edit by hand.', total: rows.camps.length, camps: {}, cities: {} }, files = new Map(), changed = [], fresh = [];
  const old = (m) => (m.kind === 'hub' ? known.hub : known[m.kind][m.key]);
  for (const m of made) {
    const print = crypto.createHash('sha256').update([m.title, m.description, m.body, m.noindex ? 'noindex' : ''].join('\n')).digest('hex').slice(0, 16), before = old(m), day = before && before.print === print ? before.changed : today;
    if (!before) fresh.push(m); else if (before.print !== print) changed.push(m);
    files.set(m.file, frame(P, { ...m, body: m.body.replaceAll(UPDATED, longDate(day)), data: m.data && m.data(day), year: today.slice(0, 4) }));
    const entry = m.kind === 'camps' ? { slug: m.gone ? known.camps[m.key].slug : slugs.get(Number(m.key)), print, changed: day, ...(m.gone ? { gone: true } : {}), ...(m.noindex ? { noindex: true } : {}) } : { ...(m.place ? { place: m.place } : {}), print, changed: day };
    if (m.kind === 'hub') next.hub = entry; else next[m.kind][m.key] = entry;
  }
  for (const id of lost) next.camps[id] = known.camps[id];
  for (const s of Object.keys(known.cities)) if (!next.cities[s]) next.cities[s] = known.cities[s];

  // Shared files, sitemap, and the list itself
  files.set('static/pages.css', pagesCss(html)); files.set('static/pages.js', PAGES_JS); files.set('static/footer-trees.svg', drawing(E.footer));
  for (const [k, svg] of Object.entries(E.headers)) files.set(`static/art-${k.toLowerCase()}.svg`, drawing(svg));
  const line = (loc, day) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${day}</lastmod>\n  </url>`;
  const inMap = [...(next.hub ? [[`${SITE}/summer-camps/`, next.hub.changed]] : []), ...Object.keys(next.cities).sort().map((s) => [SITE + cityUrl(s), next.cities[s].changed]),
    ...Object.values(next.camps).filter((e) => !e.noindex).sort((a, b) => (a.slug < b.slug ? -1 : 1)).map((e) => [`${SITE}/camps/${e.slug}/`, e.changed])];
  files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${home}\n${inMap.map((x) => line(...x)).join('\n')}\n</urlset>\n`);
  files.set('site-pages/pages.json', JSON.stringify(next, null, 1) + '\n');

  // Last look before anything is written
  const bad = [];
  for (const [f, text] of files) if (f.endsWith('.html')) {
    const main = text.slice(text.indexOf('<main'), text.indexOf('</main>')), words = main.replace(/<[^>]+>/g, ' ');
    if (/<button|openCampById|toggleWeek|openRegFlow|onclick="(?!track\('visit_camp_website')/.test(main)) bad.push(`${f}: a button of the app is left on the page`);
    if (/\b(undefined|NaN|null)\b|\[object |@@/.test(words) || /<title>\s*·|undefined/.test(text.slice(0, text.indexOf('</head>')).replace(/<script[\s\S]*?<\/script>/g, ''))) bad.push(`${f}: "undefined", "null" or "NaN" on the page`);
    if ((text.match(/<h1/g) || []).length !== 1) bad.push(`${f}: not exactly one h1`);
  }
  if (bad.length) throw new Error(`Nothing written:\n  ${bad.slice(0, 20).join('\n  ')}`);
  return { files, next, notes, lost: lost.map((id) => ({ id: Number(id), slug: known.camps[id].slug })), fresh: fresh.map((m) => `${m.name} (${m.url.replace(SITE, '')})`), changed: changed.map((m) => `${m.name} (${m.url.replace(SITE, '')})`), noindex: made.filter((m) => m.noindex && !m.gone).map((m) => m.name), engine: E };
}
