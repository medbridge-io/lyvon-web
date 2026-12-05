/* LYVON 2026-12 integrated design: hero slideshow (home) */
(function () {
  var slides = document.querySelectorAll('.lv-v2 .lv-slide');
  if (slides.length < 2) return;
  var cities = document.querySelectorAll('.lv-v2 .lv-city');
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var i = 0;
  setInterval(function () {
    i = (i + 1) % slides.length;
    for (var k = 0; k < slides.length; k++) {
      slides[k].style.opacity = k === i ? '1' : '0';
      if (cities[k]) cities[k].style.color = k === i ? '#F7F7F4' : '#8C98A6';
    }
  }, 6000);
})();

/* LYVON Global partnership inquiry: saved like the lesson form (POST /api/partnership → lead sheet) */
(function () {
  var f = document.querySelector('form.lv-gform');
  if (!f) return;
  var L = (document.documentElement.lang || 'en').slice(0, 2);
  var T = {
    en: ['Please fill in every field and tick the consent box.', 'Sending…', 'Thank you. We will reply within 24 hours on business days.', 'Something went wrong. Please email partnerships@lyvon.io.'],
    ko: ['모든 항목을 입력하고 동의에 체크해 주세요.', '보내는 중…', '감사합니다. 영업일 24시간 안에 답변 드리겠습니다.', '전송하지 못했습니다. partnerships@lyvon.io로 메일을 보내 주세요.'],
    ja: ['すべての項目を入力し、同意にチェックしてください。', '送信中…', 'ありがとうございます。営業日24時間以内にご返信します。', '送信できませんでした。partnerships@lyvon.io までメールでご連絡ください。'],
    zh: ['請填寫所有欄位並勾選同意。', '傳送中…', '謝謝，我們將於工作日24小時內回覆。', '傳送失敗，請來信 partnerships@lyvon.io。']
  }[L] || null;
  T = T || ['Please fill in every field and tick the consent box.', 'Sending…', 'Thank you. We will reply within 24 hours on business days.', 'Something went wrong. Please email partnerships@lyvon.io.'];
  var msg = f.querySelector('.lv-mmsg');
  var say = function (t, err) { if (msg) { msg.textContent = t; msg.style.color = err ? '#8E1F4B' : '#20344A'; } };
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = function (n) { var el = f.querySelector('[name="' + n + '"]'); return el ? (el.value || '').trim() : ''; };
    var c = f.querySelector('[name="consent"]');
    if (!v('org') || !v('name') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email')) || !v('message') || (c && !c.checked)) { say(T[0], true); return; }
    var btn = f.querySelector('button[type="submit"]'); btn.disabled = true; say(T[1]);
    var data = { org: v('org'), name: v('name'), email: v('email'), message: v('message'), consent: true, siteLang: L, page: location.pathname + (window.lvVia ? ' · ' + window.lvVia : '') };
    var tok = window.lvTS ? window.lvTS(f) : Promise.resolve('');
    Promise.resolve(tok).then(function (t) { return fetch('/api/partnership', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hp: v('hp'), cf: t, data: data }) }); })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.ok === false) throw 0; }); })
      .then(function () { say(T[2]); f.reset(); btn.disabled = false; try { if (window.lvTrack) window.lvTrack('partnership_inquiry', { page: location.pathname }); } catch (x) {} })
      .catch(function () { say(T[3], true); btn.disabled = false; });
  });
})();

/* home hero on phones: show the three city photos one at a time
   (ko/en start with Seoul, ja/zh-Hant with Tokyo — the first one is marked .on in the HTML) */
(function () {
  var tri = document.querySelector('.lv-v2 .lv-v2tri');
  if (!tri || !window.matchMedia) return;
  var ps = Array.prototype.slice.call(tri.querySelectorAll('picture'));
  if (ps.length < 2) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var mq = window.matchMedia('(max-width: 700px)');
  var start = 0;
  ps.forEach(function (p, i) { if (p.classList.contains('on')) start = i; });
  var order = [start].concat(ps.map(function (_, i) { return i; }).filter(function (i) { return i !== start; }));
  var cities = Array.prototype.slice.call(document.querySelectorAll('.lv-v2 .lv-city'));
  var show = function (n) {
    ps.forEach(function (p, i) { p.classList.toggle('on', i === n); });
    cities.forEach(function (c, i) { c.classList.toggle('on', i === n); });  /* SEOUL · TOKYO · MANILA, same order as the photos */
  };
  show(start);
  var k = 0;
  setInterval(function () {
    if (!mq.matches || document.hidden) return;
    k = (k + 1) % order.length;
    show(order[k]);
  }, 5000);
})();

/* card grids: cards appear one after another (stagger, 0.05s apart) when they scroll into view */
(function () {
  if (!('IntersectionObserver' in window) || !window.matchMedia) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var grids = document.querySelectorAll('main section [style*="repeat(auto-fit"]');
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      Array.prototype.forEach.call(e.target.children, function (c) { c.classList.add('lv-on'); setTimeout(function () { c.style.transitionDelay = ''; }, 1000); });
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  Array.prototype.forEach.call(grids, function (g) {
    if (g.closest('form') || g.closest('main > section:first-child')) return;
    var r = g.getBoundingClientRect();
    if (r.top < window.innerHeight) return; /* already on screen at load: leave as is */
    Array.prototype.forEach.call(g.children, function (c, i) { c.classList.add('lv-stg'); c.style.transitionDelay = Math.min(i, 8) * 80 + 'ms'; });
    io.observe(g);
  });
})();

/* old compact sticky bar from site.js: the redesigned header is already sticky, so remove it */
(function () {
  if (!document.querySelector('.lv-v2')) return;
  var kill = function () { Array.prototype.forEach.call(document.querySelectorAll('.lv-stick'), function (e) { e.remove(); }); };
  kill(); document.addEventListener('DOMContentLoaded', kill); window.addEventListener('load', kill);
})();
