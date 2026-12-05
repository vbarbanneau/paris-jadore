/* Fiche décor : galerie plein écran (clavier, doigt, souris). */
(function () {
  'use strict';
  var PJA = window.PJA;
  var dlg = document.getElementById('lightbox');
  var btns = Array.prototype.slice.call(document.querySelectorAll('.gal-btn'));
  if (!dlg || !btns.length || typeof dlg.showModal !== 'function') return;
  var img = document.getElementById('lb-img');
  var cap = document.getElementById('lb-cap');
  var countEl = document.getElementById('lb-count');
  var stage = document.getElementById('lb-stage');
  var index = 0, opener = null;

  function show(i) {
    index = (i + btns.length) % btns.length;
    var b = btns[index];
    var thumb = b.querySelector('img');
    var swap = function () {
      img.srcset = b.getAttribute('data-srcset');
      img.sizes = '100vw';
      img.src = b.getAttribute('data-src');
      img.alt = thumb.alt;
      cap.textContent = thumb.alt;
      countEl.textContent = (index + 1) + ' / ' + btns.length;
      img.style.opacity = '1';
    };
    if (PJA && !PJA.reduce.matches && dlg.open) { img.style.opacity = '0'; setTimeout(swap, 180); }
    else swap();
  }
  btns.forEach(function (b, i) {
    b.addEventListener('click', function () {
      opener = b;
      show(i);
      dlg.showModal();
    });
  });
  document.getElementById('lb-prev').addEventListener('click', function () { show(index - 1); });
  document.getElementById('lb-next').addEventListener('click', function () { show(index + 1); });
  dlg.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) dlg.close(); });
  dlg.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1); }
  });
  dlg.addEventListener('close', function () { if (opener) opener.focus(); });

  var x0 = null, y0 = null;
  stage.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; });
  stage.addEventListener('pointerup', function (e) {
    if (x0 === null) return;
    var dx = e.clientX - x0, dy = e.clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
  });
  stage.addEventListener('pointercancel', function () { x0 = null; });
  document.addEventListener('pja:lang', function () { if (dlg.open) { var t = btns[index].querySelector('img').alt; img.alt = t; cap.textContent = t; } });
})();
