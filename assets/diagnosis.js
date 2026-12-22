/* LYVON free 15-minute oral diagnosis: record the answers in the browser (one per question card) and submit them with the student's details.
   Posts to /api/diagnosis, which forwards to the LYVON diagnosis Apps Script (Drive folder + sheet + email). */
(function () {
  var C = window.LV_DIAG || {}, root = document.getElementById('diag');
  if (!root) return;
  var form = root.querySelector('.dg-form'), msg = root.querySelector('.dg-msg'), submit = root.querySelector('.dg-submit');
  var MAX = 90, takes = {}, stream = null, cur = null, N = root.querySelectorAll('.dg-q').length;
  var mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].filter(function (m) {
    return window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m);
  })[0] || '';
  function fmt(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function say(t) { msg.textContent = t || ''; msg.hidden = !t; }
  function card(n) { return root.querySelector('.dg-q[data-q="' + n + '"]'); }
  function label(n, t) { card(n).querySelector('.dg-bl').textContent = t; }
  function getMic() {
    if (stream) return Promise.resolve(stream);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) return Promise.reject(new Error('nomic'));
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (s) { stream = s; return s; });
  }
  function stop() { if (cur && cur.rec.state !== 'inactive') cur.rec.stop(); }
  function start(n) {
    say('');
    getMic().then(function (s) {
      var opts = { audioBitsPerSecond: 48000 }; if (mime) opts.mimeType = mime;
      var rec = new MediaRecorder(s, opts), chunks = [], t0 = Date.now(), el = card(n), timeEl = el.querySelector('.dg-time');
      cur = { n: n, rec: rec };
      el.classList.add('is-rec'); label(n, C.stop);
      var tick = setInterval(function () {
        var sec = (Date.now() - t0) / 1000; timeEl.textContent = fmt(sec) + ' / ' + fmt(MAX);
        if (sec >= MAX) stop();
      }, 250);
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        clearInterval(tick); el.classList.remove('is-rec'); cur = null;
        var type = (rec.mimeType || mime || 'audio/webm').split(';')[0];
        var blob = new Blob(chunks, { type: type }), dur = Math.round((Date.now() - t0) / 1000);
        if (blob.size < 2000) { label(n, C.rec); return; }
        takes[n] = { blob: blob, mime: type, sec: Math.min(dur, MAX) };
        var a = el.querySelector('.dg-play'); if (a.src) URL.revokeObjectURL(a.src); a.src = URL.createObjectURL(blob); a.hidden = false;
        el.querySelector('.dg-state').hidden = false; label(n, C.again);
        try { if (window.gtag) gtag('event', 'diagnosis_record', { q: n }); } catch (x) {}
      };
      rec.start(1000);
    }).catch(function () { say(C.mic); });
  }
  // Questions read aloud in the LYVON examiner voice (same voice as the app's AI coach).
  var voice = null, voiceBtn = null;
  function quiet() {
    if (voice) { voice.pause(); voice = null; }
    if (voiceBtn) { voiceBtn.querySelector('.dg-ll').textContent = C.listen; voiceBtn.removeAttribute('aria-pressed'); voiceBtn = null; }
  }
  root.addEventListener('click', function (e) {
    var l = e.target.closest('[data-listen]'); if (!l) return;
    var was = voiceBtn; quiet(); if (was === l) return;
    if (cur) stop();
    voice = new Audio('/assets/audio/diagnosis/q' + l.getAttribute('data-listen') + '.mp3'); voiceBtn = l;
    l.querySelector('.dg-ll').textContent = C.playing; l.setAttribute('aria-pressed', 'true');
    voice.onended = voice.onerror = quiet;
    voice.play().catch(quiet);
    try { if (window.gtag) gtag('event', 'diagnosis_listen', { q: +l.getAttribute('data-listen') }); } catch (x) {}
  });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-rec]'); if (!b) return;
    quiet();
    var n = +b.getAttribute('data-rec');
    if (cur) { var was = cur.n; stop(); if (was === n) return; setTimeout(function () { start(n); }, 300); return; }
    start(n);
  });
  function b64(blob) {
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1] || ''); }; r.onerror = no; r.readAsDataURL(blob); });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault(); stop();
    var f = form.elements, need = ['name', 'grade', 'exam', 'email'];
    var bad = need.filter(function (k) { return !String(f[k].value || '').trim(); });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(f.email.value).trim())) bad.push('email');
    if (!f.consent.checked) bad.push('consent');
    for (var i = 1; i <= N; i++) if (!takes[i]) bad.push('q' + i);
    need.concat(['consent']).forEach(function (k) { f[k].setAttribute('aria-invalid', bad.indexOf(k) > -1 ? 'true' : 'false'); });
    if (bad.length) { say(C.need); var first = form.querySelector('[aria-invalid="true"]') || card(+String(bad.filter(function (x) { return x[0] === 'q'; })[0] || 'q1').slice(1)); if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    say(''); submit.disabled = true; submit.textContent = C.sending;
    var data = { name: f.name.value, grade: f.grade.value, school: f.school.value, exam: f.exam.value, email: f.email.value, messenger: f.messenger.value, consent: true, siteLang: form.getAttribute('data-lang'), page: location.pathname };
    Promise.all(Array.apply(null, Array(N)).map(function (_, i) { return i + 1; }).map(function (n) { return b64(takes[n].blob).then(function (s) { return { q: n, mime: takes[n].mime, sec: takes[n].sec, b64: s }; }); }))
      .then(function (audio) { return (window.lvTS ? window.lvTS(form) : Promise.resolve('')).then(function (tok) { return { cf: tok, company: f.company.value, data: data, audio: audio }; }); })
      .then(function (payload) { return fetch('/api/diagnosis', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw new Error(j.error || r.status); }); })
      .then(function () {
        form.hidden = true; var ok = root.querySelector('.dg-ok'); ok.hidden = false; ok.scrollIntoView({ block: 'center', behavior: 'smooth' });
        if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
        try { if (window.gtag) gtag('event', 'diagnosis_submit', { lang: data.siteLang }); } catch (x) {}
      })
      .catch(function () { say(C.err); submit.disabled = false; submit.textContent = C.submit; });
  });
})();
