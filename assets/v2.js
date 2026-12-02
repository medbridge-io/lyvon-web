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

/* forms that open the visitor's mail app (LYVON Global partnership inquiry) */
(function () {
  var forms = document.querySelectorAll('form[data-mailto]');
  var L = (document.documentElement.lang || 'en').slice(0, 2);
  var M = { en: 'Please fill in every field and tick the consent box.', ko: '모든 항목을 입력하고 동의에 체크해 주세요.', ja: 'すべての項目を入力し、同意にチェックしてください。', zh: '請填寫所有欄位並勾選同意。' };
  forms.forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var g = function (n) { var el = f.querySelector('[name="' + n + '"]'); return el ? el.value.trim() : ''; };
      var c = f.querySelector('[name="consent"]');
      var msg = f.querySelector('.lv-mmsg');
      if (!g('company') || !g('name') || !g('email') || !g('message') || (c && !c.checked)) { if (msg) msg.textContent = M[L] || M.en; return; }
      if (msg) msg.textContent = '';
      var body = 'Company: ' + g('company') + '\nName: ' + g('name') + '\nEmail: ' + g('email') + '\n\n' + g('message');
      location.href = 'mailto:' + f.getAttribute('data-mailto') + '?subject=' + encodeURIComponent('LYVON Global — ' + g('company')) + '&body=' + encodeURIComponent(body);
      try { if (window.gtag) gtag('event', 'global_inquiry_mailto'); } catch (x) {}
    });
  });
})();
