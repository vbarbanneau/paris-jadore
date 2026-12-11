/* Paris j'Adore, concept : en-tête, menu, réservation, bandeau, révélations. La langue vient de <html lang> ; les textes produits ici viennent du dictionnaire PJA_T (assets/js/textes.<langue>.js, généré par scripts/construire.mjs). */
(function () {
  'use strict';

  var T = window.PJA_T || {};
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } }
  };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var lang = document.documentElement.lang || 'fr';

  function t(key, vars) {
    var s = T[key] != null ? T[key] : key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }

  /* ---------- Dates (format ISO local, AAAA-MM-JJ) ---------- */
  function iso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function addDays(isoStr, n) {
    var p = isoStr.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2] + n);
    return iso(d);
  }
  function fromIso(isoStr) {
    var p = isoStr.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }

  var PJA = window.PJA = {
    lang: lang,
    t: t, store: store, reduce: reduce, iso: iso, addDays: addDays, fromIso: fromIso,
    dates: function () { return { start: '', end: '' }; },
    openBooking: function () {}
  };

  /* ---------- En-tête ---------- */
  function initHeader() {
    var hd = document.getElementById('hd');
    if (!hd) return;
    var ticking = false;
    function update() { hd.classList.toggle('hd--solid', window.scrollY > 40); ticking = false; }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* ---------- Menu plein écran ---------- */
  function initMenu() {
    var menu = document.getElementById('menu');
    var btn = document.querySelector('.hd__menu');
    if (!menu || !btn || typeof menu.showModal !== 'function') return;
    btn.addEventListener('click', function () { menu.showModal(); btn.setAttribute('aria-expanded', 'true'); });
    menu.addEventListener('close', function () { btn.setAttribute('aria-expanded', 'false'); btn.focus(); });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]') || e.target.closest('a')) menu.close();
    });
  }

  /* ---------- Bandeau « concept » ---------- */
  function initConcept() {
    var c = document.getElementById('concept');
    if (!c) return;
    if (store.get('pja-concept') === 'ok') c.hidden = true;
    // --band : hauteur de la bande, retranchée du premier écran (0 une fois fermée).
    function measure() { document.documentElement.style.setProperty('--band', c.offsetHeight + 'px'); }
    measure();
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(c);
    c.querySelector('button').addEventListener('click', function () { c.hidden = true; store.set('pja-concept', 'ok'); measure(); });
  }

  /* ---------- Barre de réservation (lien profond Mews) ---------- */
  function initBooking() {
    var form = document.getElementById('book');
    if (!form) return;
    var s = form.querySelector('[name="mewsStart"]');
    var e = form.querySelector('[name="mewsEnd"]');
    var msg = document.getElementById('book-msg');
    var today = iso(new Date());
    var timer;
    function say(text) {
      msg.textContent = text;
      clearTimeout(timer);
      timer = setTimeout(function () { msg.textContent = ''; }, 5000);
    }
    s.min = today;
    e.min = addDays(today, 1);
    try {
      var saved = JSON.parse(store.get('pja-dates') || '{}');
      if (saved.start && saved.start >= today) { s.value = saved.start; }
      if (saved.end && s.value && saved.end > s.value) { e.value = saved.end; }
    } catch (err) { /* ignore */ }
    if (s.value) e.min = addDays(s.value, 1);

    function save() {
      store.set('pja-dates', JSON.stringify({ start: s.value, end: e.value }));
      document.dispatchEvent(new CustomEvent('pja:dates'));
    }
    s.addEventListener('change', function () {
      if (s.value && s.value < today) { s.value = today; say(t('book.err.past')); }
      if (s.value) {
        e.min = addDays(s.value, 1);
        if (!e.value || e.value <= s.value) {
          if (e.value) say(t('book.err.order'));
          e.value = addDays(s.value, 1);
        }
      }
      save();
    });
    e.addEventListener('change', function () {
      if (s.value && e.value && e.value <= s.value) { e.value = addDays(s.value, 1); say(t('book.err.order')); }
      save();
    });

    function url() {
      var u = new URL(form.action);
      var l = form.querySelector('[name="language"]');
      u.searchParams.set('language', l ? l.value : 'fr-FR');
      u.searchParams.set('currency', 'EUR');
      u.searchParams.set('mewsAdultCount', '2');
      if (s.value && e.value && e.value > s.value) {
        u.searchParams.set('mewsStart', s.value);
        u.searchParams.set('mewsEnd', e.value);
        u.searchParams.set('mewsRoute', 'rooms'); // avec les dates : le moteur affiche directement les chambres
      }
      return u.toString();
    }
    function open() {
      var a = document.createElement('a');
      a.href = url();
      a.target = '_blank';
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      say(t('book.opening'));
    }
    form.addEventListener('submit', function (ev) { ev.preventDefault(); open(); });
    PJA.openBooking = open;
    PJA.dates = function () { return { start: s.value, end: e.value }; };
    PJA.setDates = function (a, b) {
      if (a) { s.value = a; e.min = addDays(a, 1); }
      if (b) e.value = b;
      save();
    };
    document.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-book]')) { ev.preventDefault(); open(); }
    });
  }

  /* ---------- Révélations au scroll (repli sans animation-timeline) ---------- */
  function initReveal() {
    var items = document.querySelectorAll('.reveal');
    var native = window.CSS && CSS.supports && CSS.supports('animation-timeline: view()');
    if (native) return;
    if (reduce.matches || !('IntersectionObserver' in window)) {
      items.forEach(function (n) { n.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (n) { io.observe(n); });
  }

  function init() {
    initHeader();
    initMenu();
    initConcept();
    initBooking();
    initReveal();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
