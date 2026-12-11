/* Accueil : « Ce soir, vous avez envie de… », rail des décors, « La chambre vous obéit ». */
(function () {
  'use strict';
  var PJA = window.PJA;
  var ROOMS = window.PJA_ROOMS || [];
  if (!PJA) return;
  var t = PJA.t;

  /* ---------- Le jeu des envies ---------- */
  var wantsBox = document.getElementById('wants');
  var result = document.getElementById('envies-result');
  var section = document.getElementById('envies');
  var wants = [];

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function label(key) {
    var b = wantsBox.querySelector('[data-want="' + key + '"]');
    var x = b ? b.textContent.trim() : key;
    return x.charAt(0).toLowerCase() + x.slice(1);
  }
  function choice(name) {
    var c = section.querySelector('input[name="' + name + '"]:checked');
    return c ? c.value : '';
  }
  function recommend() {
    var light = choice('light'), space = choice('space');
    if (!wants.length && !light && !space) return null;
    var scored = ROOMS.map(function (r, i) {
      var hit = wants.filter(function (w) { return r.feats.indexOf(w) !== -1; });
      var score = hit.length * 3 + (light && r.light === light ? 2 : 0) + (space && r.space === space ? 1 : 0);
      return { r: r, hit: hit, score: score, i: i };
    });
    scored.sort(function (a, b) { return b.score - a.score || a.i - b.i; });
    return { best: scored[0], alt: scored[1], light: light, space: space };
  }
  function render() {
    var rec = recommend();
    var lang = PJA.lang;
    if (!rec) {
      result.innerHTML = '<p class="result__empty">' + esc(t('envies.empty')) + '</p>';
      delete document.body.dataset.decor;
      return;
    }
    var r = rec.best.r;
    var why = rec.best.hit.map(label);
    if (rec.light && r.light === rec.light) why.push(t('envies.light.' + rec.light));
    if (rec.space && r.space === rec.space) why.push(t('envies.space.' + rec.space));
    var missing = rec.best.hit.length < wants.length;
    var altR = rec.alt && rec.alt.score > 0 ? rec.alt.r : null;
    result.innerHTML =
      '<img class="result__img" src="' + r.img.src + '" srcset="' + r.img.srcset + '" sizes="(min-width: 1000px) 45vw, 100vw" width="' + r.img.w + '" height="' + r.img.h + '" alt="' + esc(r.img.alt) + '">' +
      '<div class="result__body">' +
      '<p class="eyebrow">' + esc(t('envies.yours')) + '</p>' +
      '<h3 class="result__name">' + esc(r.name) + '</h3>' +
      '<p class="dcard__hook" style="color:var(--tint-ink)">' + esc(r.hook) + ' · ' + esc(r.surface) + '</p>' +
      (why.length ? '<p class="result__why">' + esc(t('envies.for')) + (lang === 'fr' ? ' : ' : ': ') + esc(why.join(', ')) + '</p>' : '') +
      (missing ? '<p class="result__why">' + esc(t('envies.nomatch')) + '</p>' : '') +
      '<div class="btn-row"><a class="btn btn--gold" href="' + r.href + '">' + esc(t('envies.discover')) + ' ' + esc(r.name) + '</a>' +
      '<button type="button" class="btn" data-book>' + esc(t('envies.book')) + '</button></div>' +
      (altR ? '<p class="result__alt">' + esc(t('envies.alt')) + ' <a href="' + altR.href + '">' + esc(altR.name) + '</a></p>' : '') +
      '</div>';
    document.body.dataset.decor = r.slug;
    section.dataset.decor = r.slug;
  }
  if (wantsBox && result) {
    wantsBox.addEventListener('click', function (e) {
      var b = e.target.closest('[data-want]');
      if (!b) return;
      var on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on));
      var k = b.getAttribute('data-want');
      wants = wants.filter(function (w) { return w !== k; });
      if (on) wants.push(k);
      render();
    });
    section.addEventListener('change', function (e) { if (e.target.matches('input[type="radio"]')) render(); });
  }

  /* ---------- Rail : la section prend la teinte du décor survolé ---------- */
  var rail = document.getElementById('decors');
  if (rail) {
    var pick = function (e) {
      var c = e.target.closest('.dcard');
      if (c) rail.dataset.decor = c.dataset.decor;
    };
    rail.addEventListener('pointerover', pick);
    rail.addEventListener('focusin', pick);
  }

  /* ---------- La chambre vous obéit ---------- */
  var domo = document.getElementById('domotique');
  if (!domo) return;
  var live = document.getElementById('domo-live');
  var lum = document.getElementById('domo-lum');
  var curtainsBtn = document.getElementById('domo-curtains');
  var bathBtn = document.getElementById('domo-bath');
  var doorBtn = document.getElementById('domo-door');
  var water = document.getElementById('tub-water');
  var SCENES = {
    romance: { c: '#b3123d', lum: 32, curtains: 'closed' },
    roomservice: { c: '#e39a3b', lum: 70, curtains: null },
    reveil: { c: '#f6c79a', lum: 96, curtains: 'open' }
  };
  var state = { scene: '', bath: 0, filling: false, lastMsg: 'domo.idle' };

  function say(key) { state.lastMsg = key; live.textContent = t(key); }
  function setLum(v) { domo.style.setProperty('--lum', (v / 100).toFixed(2)); lum.value = v; }
  function setCurtains(c) {
    domo.dataset.curtains = c;
    curtainsBtn.setAttribute('aria-pressed', String(c === 'closed'));
    curtainsBtn.textContent = t(c === 'closed' ? 'domo.curtains.btn.open' : 'domo.curtains.btn.close');
  }
  function labels() {
    setCurtains(domo.dataset.curtains || 'open');
    bathBtn.textContent = t(state.bath >= 100 ? 'domo.bath.btn.again' : 'domo.bath.btn');
    if (state.lastMsg && live.textContent) live.textContent = t(state.lastMsg);
  }
  domo.addEventListener('click', function (e) {
    var b = e.target.closest('[data-scene]');
    if (!b) return;
    var k = b.getAttribute('data-scene');
    var s = SCENES[k];
    domo.querySelectorAll('[data-scene]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    domo.style.setProperty('--scene', s.c);
    setLum(s.lum);
    if (s.curtains) setCurtains(s.curtains);
    say('domo.' + k);
  });
  lum.addEventListener('input', function () { setLum(Number(lum.value)); });
  curtainsBtn.addEventListener('click', function () {
    var next = domo.dataset.curtains === 'closed' ? 'open' : 'closed';
    setCurtains(next);
    say(next === 'closed' ? 'domo.curtains.closed' : 'domo.curtains.open');
  });
  doorBtn.addEventListener('click', function () { say('domo.door'); });
  bathBtn.addEventListener('click', function () {
    if (state.filling) return;
    if (state.bath >= 100) { state.bath = 0; water.style.setProperty('--fill', 0); labels(); return; }
    state.filling = true;
    say('domo.bath.filling');
    var start = performance.now(), dur = PJA.reduce.matches ? 0 : 5200;
    (function step(now) {
      var p = dur ? Math.min(1, (now - start) / dur) : 1;
      state.bath = Math.round(p * 100);
      water.style.setProperty('--fill', state.bath);
      if (p < 1) { requestAnimationFrame(step); return; }
      state.filling = false;
      say('domo.bath.ready');
      labels();
    })(performance.now());
  });
  labels();
})();
