/* Paris j'Adore, concept : langue, en-tête, menu, réservation, bandeau, révélations, lueur du hero. */
(function () {
  'use strict';

  var EN = window.PJA_EN || {};
  var STR = window.PJA_STR || { fr: {}, en: {} };
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } }
  };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var params = new URLSearchParams(window.location.search);
  var lang = params.get('lang') === 'en' || params.get('lang') === 'fr' ? params.get('lang') : (store.get('pja-lang') === 'en' ? 'en' : 'fr');
  var frText = new WeakMap();
  var frAttr = new WeakMap();

  function t(key, vars) {
    var s = (STR[lang] && STR[lang][key] != null) ? STR[lang][key] : (STR.fr[key] != null ? STR.fr[key] : key);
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
    get lang() { return lang; },
    t: t, store: store, reduce: reduce, iso: iso, addDays: addDays, fromIso: fromIso,
    dates: function () { return { start: '', end: '' }; },
    openBooking: function () {}
  };

  /* ---------- Langue ---------- */
  function applyLang(next) {
    lang = next;
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (!frText.has(el)) frText.set(el, el.innerHTML);
      var html = lang === 'en' ? EN[key] : frText.get(el);
      if (html != null && el.innerHTML !== html) {
        el.innerHTML = html;
        el.querySelectorAll('.reveal').forEach(function (n) { n.classList.add('is-in'); });
      }
    });
    document.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      var spec = el.getAttribute('data-i18n-attr').split('|');
      if (!frAttr.has(el)) {
        var o = {};
        spec.forEach(function (p) { var a = p.slice(0, p.indexOf(':')); o[a] = el.getAttribute(a); });
        frAttr.set(el, o);
      }
      var fr = frAttr.get(el);
      spec.forEach(function (p) {
        var i = p.indexOf(':');
        var a = p.slice(0, i), key = p.slice(i + 1);
        var v = lang === 'en' ? EN[key] : fr[a];
        if (v != null) el.setAttribute(a, v);
      });
    });
    var btn = document.getElementById('lang');
    if (btn) {
      btn.textContent = t('lang.label');
      btn.setAttribute('aria-label', t('lang.switch'));
      btn.setAttribute('lang', lang === 'fr' ? 'en' : 'fr');
    }
    var mewsLang = document.querySelector('#book input[name="language"]');
    if (mewsLang) mewsLang.value = lang === 'en' ? 'en-US' : 'fr-FR';
    store.set('pja-lang', lang);
    document.dispatchEvent(new CustomEvent('pja:lang', { detail: { lang: lang } }));
  }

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
      u.searchParams.set('language', lang === 'en' ? 'en-US' : 'fr-FR');
      u.searchParams.set('currency', 'EUR');
      u.searchParams.set('mewsAdultCount', '2');
      if (s.value && e.value && e.value > s.value) {
        u.searchParams.set('mewsStart', s.value);
        u.searchParams.set('mewsEnd', e.value);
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

  /* ---------- Lueur qui suit le geste sur le hero ---------- */
  function initGlow() {
    var hero = document.getElementById('hero');
    var lit = hero && hero.querySelector('.hero__lit');
    if (!lit) return;
    var x = 38, y = 62, tx = 38, ty = 62, visible = true, raf = 0, t0 = performance.now();
    function frame(now) {
      raf = 0;
      x += (tx - x) * 0.08;
      y += (ty - y) * 0.08;
      var flicker = reduce.matches ? 0 : Math.sin(now / 420) * 0.6 + Math.sin(now / 157 + 1.3) * 0.35;
      lit.style.setProperty('--x', x.toFixed(2) + '%');
      lit.style.setProperty('--y', y.toFixed(2) + '%');
      lit.style.setProperty('--r', (34 + flicker).toFixed(2) + 'vmax');
      if (visible && !reduce.matches) raf = requestAnimationFrame(frame);
    }
    function move(ev) {
      var r = hero.getBoundingClientRect();
      tx = ((ev.clientX - r.left) / r.width) * 100;
      ty = ((ev.clientY - r.top) / r.height) * 100;
      if (reduce.matches) { x = tx; y = ty; frame(t0); }
      else if (!raf) raf = requestAnimationFrame(frame);
    }
    hero.addEventListener('pointermove', move, { passive: true });
    hero.addEventListener('pointerdown', move, { passive: true });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        visible = en[0].isIntersecting;
        if (visible && !raf && !reduce.matches) raf = requestAnimationFrame(frame);
      }).observe(hero);
    }
    frame(t0);
  }

  function init() {
    document.getElementById('lang') && document.getElementById('lang').addEventListener('click', function () {
      applyLang(lang === 'fr' ? 'en' : 'fr');
    });
    initHeader();
    initMenu();
    initConcept();
    initBooking();
    initReveal();
    initGlow();
    applyLang(lang);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
