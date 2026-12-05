/* Page Chambres : filtres par équipement et comparateur de deux ou trois décors. */
(function () {
  'use strict';
  var PJA = window.PJA;
  var ROOMS = window.PJA_ROOMS || [];
  if (!PJA) return;
  var t = PJA.t;
  var bySlug = {};
  ROOMS.forEach(function (r) { bySlug[r.slug] = r; });

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  /* ---------- Filtres ---------- */
  var filters = document.getElementById('filters');
  var cards = Array.prototype.slice.call(document.querySelectorAll('.rcard'));
  var count = document.getElementById('rooms-count');
  var active = [];

  function applyFilters() {
    var n = 0;
    cards.forEach(function (c) {
      var feats = c.getAttribute('data-feats').split(' ');
      var ok = active.every(function (f) { return feats.indexOf(f) !== -1; });
      c.hidden = !ok;
      if (ok) n++;
    });
    var msg = !active.length ? t('rooms.count.all') : n === 0 ? t('rooms.count.0') : n === 1 ? t('rooms.count.1') : t('rooms.count.n', { n: n });
    count.textContent = msg;
  }
  if (filters) {
    filters.addEventListener('click', function (e) {
      var b = e.target.closest('[data-feat]');
      if (b) {
        var on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', String(on));
        var f = b.getAttribute('data-feat');
        active = active.filter(function (x) { return x !== f; });
        if (on) active.push(f);
        applyFilters();
      }
      if (e.target.closest('#filters-reset')) {
        active = [];
        filters.querySelectorAll('[data-feat]').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        applyFilters();
      }
    });
  }

  /* ---------- Comparateur ---------- */
  var tray = document.getElementById('tray');
  var trayText = document.getElementById('tray-text');
  var dialog = document.getElementById('compare');
  var body = document.getElementById('compare-body');
  var boxes = Array.prototype.slice.call(document.querySelectorAll('.cmp input'));
  var MAX = 3;

  function selected() { return boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; }); }
  function updateTray() {
    var sel = selected();
    tray.hidden = sel.length === 0;
    trayText.textContent = t('cmp.selected', { n: sel.length });
    boxes.forEach(function (b) { b.disabled = !b.checked && sel.length >= MAX; });
    document.getElementById('tray-go').disabled = sel.length < 2;
  }
  function has(r, f) { return r.feats.indexOf(f) !== -1; }
  function cell(r, row, lang) {
    switch (row) {
      case 'surface': return esc(r.surface[lang]);
      case 'bed': return esc(r.bed[lang]);
      case 'jacuzzi': return esc(has(r, 'deuxjacuzzis') ? t('cmp.two') : has(r, 'jacuzzi') ? t('cmp.yes') : t('cmp.no'));
      case 'swing': return has(r, 'balancoire') ? esc(t('cmp.yes')) : '—';
      case 'outdoor': return esc(r.slug === 'extravagante' ? t('cmp.outdoor.balcon') : r.slug === 'bain-de-minuit' ? t('cmp.outdoor.terrasse') : '—');
      case 'shower': return has(r, 'douche') ? esc(t('cmp.yes')) : '—';
      case 'view': return esc(r.slug === 'sublime' ? t('cmp.view.pano') : has(r, 'vue') ? t('cmp.view.yes') : '—');
      case 'equip': return '<ul style="margin:0;padding-left:1rem">' + r.equip[lang].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    }
    return '';
  }
  function renderTable() {
    var lang = PJA.lang;
    var rs = selected().map(function (s) { return bySlug[s]; });
    var rows = ['surface', 'bed', 'jacuzzi', 'swing', 'outdoor', 'shower', 'view', 'equip'];
    var labels = { surface: 'cmp.surface', bed: 'cmp.bed', jacuzzi: 'cmp.jacuzzi', swing: 'cmp.swing', outdoor: 'cmp.outdoor', shower: 'cmp.shower', view: 'cmp.view', equip: 'cmp.equip' };
    var head = '<thead><tr><td></td>' + rs.map(function (r) {
      return '<th scope="col" data-decor="' + r.slug + '"><img src="' + r.img.src + '" width="' + r.img.w + '" height="' + r.img.h + '" alt="" loading="lazy">' + esc(r.name) +
        '<span style="display:block;font-family:var(--serif);font-style:italic;font-size:1rem;color:var(--tint-ink)">' + esc(r.hook[lang]) + '</span></th>';
    }).join('') + '</tr></thead>';
    var bodyRows = rows.map(function (row) {
      return '<tr><th scope="row">' + esc(t(labels[row])) + '</th>' + rs.map(function (r) { return '<td>' + cell(r, row, lang) + '</td>'; }).join('') + '</tr>';
    }).join('');
    var foot = '<tr><td></td>' + rs.map(function (r) { return '<td><a class="link-arrow" href="' + r.href + '">' + esc(t('cmp.see')) + '<span class="visually-hidden"> ' + esc(r.name) + '</span></a></td>'; }).join('') + '</tr>';
    body.innerHTML = '<div style="overflow-x:auto"><table class="cmp-table" style="min-width:' + (12 + rs.length * 13) + 'rem">' + head + '<tbody>' + bodyRows + foot + '</tbody></table></div><p class="note">' + esc(t('cmp.dash')) + '</p>';
  }
  if (tray && dialog) {
    boxes.forEach(function (b) { b.addEventListener('change', updateTray); });
    document.getElementById('tray-clear').addEventListener('click', function () {
      boxes.forEach(function (b) { b.checked = false; });
      updateTray();
    });
    document.getElementById('tray-go').addEventListener('click', function () {
      renderTable();
      if (typeof dialog.showModal === 'function') dialog.showModal();
    });
    dialog.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]') || e.target === dialog) dialog.close();
    });
    updateTray();
  }

  document.addEventListener('pja:lang', function () {
    applyFilters();
    if (tray) updateTray();
    if (dialog && dialog.open) renderTable();
  });
  applyFilters();
})();
