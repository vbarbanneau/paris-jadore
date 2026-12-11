/* « Composer votre nuit » : rédige un message prêt à envoyer. Rien n'est collecté ni envoyé par le site. */
(function () {
  'use strict';
  var PJA = window.PJA;
  var form = document.getElementById('compose');
  if (!PJA || !form) return;
  var t = PJA.t;
  var MAIL = 'emotions@hotelparisjadore.com';
  var WA = 'https://wa.me/33188610303';
  var start = document.getElementById('c-start');
  var end = document.getElementById('c-end');
  var occ = document.getElementById('c-occ');
  var decor = document.getElementById('c-decor');
  var note = document.getElementById('c-note');
  var out = document.getElementById('letter-text');
  var mail = document.getElementById('send-mail');
  var wa = document.getElementById('send-wa');
  var copyBtn = document.getElementById('copy-msg');
  var status = document.getElementById('copy-status');
  var today = PJA.iso(new Date());
  start.min = today;
  end.min = PJA.addDays(today, 1);

  function fmt(isoStr) {
    return PJA.fromIso(isoStr).toLocaleDateString(PJA.lang === 'en' ? 'en-GB' : PJA.lang, { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function colon() { return PJA.lang === 'fr' ? ' : ' : ': '; }
  function text() {
    var lines = [t('compose.hello'), '', t('compose.intro'), ''];
    var dates = start.value && end.value && end.value > start.value ? t('compose.dates.from', { a: fmt(start.value), b: fmt(end.value) }) : t('compose.dates.tbd');
    lines.push('· ' + t('compose.dates') + colon() + dates);
    if (occ.value) lines.push('· ' + t('compose.occasion') + colon() + t('occ.' + occ.value));
    var d = decor.options[decor.selectedIndex];
    lines.push('· ' + t('compose.decor') + colon() + (decor.value ? d.textContent : t('compose.decor.none')));
    var atts = Array.prototype.slice.call(form.querySelectorAll('input[name="att"]:checked')).map(function (c) { return t('att.' + c.value); });
    lines.push('· ' + t('compose.att') + colon() + (atts.length ? '' : t('compose.att.none')));
    atts.forEach(function (a) { lines.push('   – ' + a); });
    if (note.value.trim()) { lines.push('', t('compose.note') + colon() + note.value.trim()); }
    lines.push('', t('compose.ask'), '', t('compose.bye'));
    return lines.join('\n');
  }
  function render() {
    var msg = text();
    out.textContent = msg;
    mail.href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent(t('compose.subject')) + '&body=' + encodeURIComponent(msg);
    wa.href = WA + '?text=' + encodeURIComponent(msg);
  }
  function syncDates() {
    var d = PJA.dates();
    if (d.start && !start.value) start.value = d.start;
    if (d.end && !end.value) end.value = d.end;
  }
  form.addEventListener('input', render);
  form.addEventListener('change', function (e) {
    if (e.target === start && start.value) {
      end.min = PJA.addDays(start.value, 1);
      if (!end.value || end.value <= start.value) end.value = PJA.addDays(start.value, 1);
    }
    if (e.target === end && start.value && end.value <= start.value) end.value = PJA.addDays(start.value, 1);
    if ((e.target === start || e.target === end) && PJA.setDates) PJA.setDates(start.value, end.value);
    render();
  });
  copyBtn.addEventListener('click', function () {
    var msg = text();
    var ok = function () { status.textContent = t('compose.copied'); };
    var fail = function () {
      var r = document.createRange();
      r.selectNodeContents(out);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      status.textContent = t('compose.copyfail');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(msg).then(ok, fail);
    else fail();
  });
  document.addEventListener('pja:dates', function () { syncDates(); render(); });
  syncDates();
  render();
})();
