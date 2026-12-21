// Made by site-pages/generate.mjs. The phone menu of the generated pages; everything else on them works without a script.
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
