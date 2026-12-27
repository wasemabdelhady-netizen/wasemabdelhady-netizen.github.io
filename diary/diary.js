(function () {
  var $ = function (id) { return document.getElementById(id); }, SONG = window.DIARY_SONG, HOME = '/diary/';
  var LINK = 'https://' + SONG.address, IDEAS = [
    'لسه بعمل كوبايتين شاي كل يوم الصبح', 'رقمك لسه أول رقم حافظه', 'كرسيك لسه مكانه، محدش بيقعد عليه', 'نفسي أحكيلك يومي كان عامل إزاي',
    'عديت من شارعكم النهارده وبصيت على الشباك', 'فيه نكتة محدش هيضحك عليها غيرك', 'لسه بحوّشلك الحكايات لحد ما نتقابل', 'البيت هادي زيادة عن اللزوم من غيرك',
    'سمعت صوتك في حد غريب ولفّيت', 'آخر رسالة منك لسه متثبتة فوق'
  ];
  var line = $('line'), to = $('to'), num = $('num'), unit = $('unit'), cv = $('cv'), still = $('still');
  var state = null, story = null, clip = null, job = 0, raf = 0, recording = null;

  // ---- a finished page can travel inside its own address (after #, which browsers never send to the server) ----
  function pack(o) { return btoa(unescape(encodeURIComponent(JSON.stringify([o.line, o.to, o.days, o.dark ? 1 : 0, o.hand ? 1 : 0, o.date])))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unpack(s) {
    try {
      var a = JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
      var l = String(a[0] || '').slice(0, 120).trim(); if (!l) return null;
      return { line: l, to: String(a[1] || '').slice(0, 24), days: Math.min(99999, Math.max(0, a[2] | 0)), dark: !!a[3], hand: !!a[4], date: /^\d{1,2} [A-Z]{3} \d{4}$/.test(a[5]) ? a[5] : today() };
    } catch (e) { return null; }
  }
  function today() { var d = new Date(); return d.getDate() + ' ' + ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getMonth()] + ' ' + d.getFullYear(); }
  var carried = /^#d=([\w-]+)$/.exec(location.hash); carried = carried && unpack(carried[1]);
  if (location.hash && !(carried && StoryShare.env.inApp)) history.replaceState(null, '', HOME);
  if (!location.hash && !carried) {
    var s = document.createElement('script'); s.defer = true; s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    s.setAttribute('data-cf-beacon', '{"token": "b26b5bf0eb62472c987c27890a42bb25"}'); document.body.appendChild(s);
  }

  // ---- writing ----
  function days() {
    var n = num.value.replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 0x660; }).replace(/[۰-۹]/g, function (d) { return d.charCodeAt(0) - 0x6f0; }).replace(/\D/g, '');
    return Math.min(99999, (+n || 0) * +unit.value);
  }
  function showDay() { var d = days(); $('day').textContent = d ? 'DAY ' + d : ''; }
  function size() {
    line.classList.toggle('long', line.value.length > 48);
    line.style.height = 'auto'; line.style.height = Math.min(230, line.scrollHeight) + 'px';
    var r = 120 - line.value.length; $('left').textContent = r <= 30 ? 'فاضل ' + r + ' حرف' : '';
    if (line.value.trim()) $('err').textContent = '';
  }
  var idea = Math.random() * IDEAS.length | 0;
  line.placeholder = IDEAS[idea];
  line.addEventListener('input', size); num.addEventListener('input', showDay); unit.addEventListener('change', showDay);
  $('idea').addEventListener('click', function () { line.value = IDEAS[idea]; idea = (idea + 1) % IDEAS.length; size(); });

  $('form').addEventListener('submit', function (e) {
    e.preventDefault();
    var t = line.value.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
    if (!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(t)) { $('err').textContent = 'اكتب السطر الأول، ولو كلمة واحدة.'; line.focus(); return; }
    var old = state || { dark: true, hand: false };
    state = { line: t, to: to.value.replace(/\s+/g, ' ').trim(), days: days(), date: today(), dark: old.dark, hand: old.hand };
    if (document.activeElement) document.activeElement.blur();
    open(true);
  });

  // ---- finished page ----
  function open(push) {
    $('go').disabled = true; $('go').textContent = 'ثانية واحدة…';
    DiaryPage.load().then(function () {
      if (push) try { history.pushState({ page: 1 }, '', HOME + 'page/'); } catch (e) {}
      $('write').hidden = true; $('result').hidden = false; scrollTo(0, 0); $('done').focus({ preventScroll: true });
      make(true);
    }).catch(function () { $('err').textContent = 'الصفحة محمّلتش كاملة. راجع النت ودوس تاني.'; })
      .then(function () { $('go').disabled = false; $('go').textContent = 'اكتبها بالحبر'; });
  }
  function reopen() { return location.origin + HOME + '?p=1#d=' + pack(state); }

  function make(animate) {
    var id = ++job, page = DiaryPage.create(state), c = document.createElement('canvas'); c.width = page.W; c.height = page.H;
    stopVideo(); story = null; $('save').disabled = true; $('msg').textContent = '';
    page.draw(c.getContext('2d'), page.total);
    cv.setAttribute('aria-label', (state.to ? 'إلى ' + state.to + ': ' : '') + state.line);
    still.hidden = true;
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) play(id); else { cancelAnimationFrame(raf); cv.getContext('2d').drawImage(c, 0, 0); }
    StoryShare.prepare(c, 'diary-page.jpg', { reopen: reopen() }).then(function (s) {
      if (id !== job) return;
      story = s; still.src = s.dataUrl; still.alt = cv.getAttribute('aria-label'); $('save').disabled = false;
      if (!raf) still.hidden = false;                      // a real image, so press-and-hold works on it too
    }).catch(function () { $('msg').textContent = 'الصورة متجهزتش. خد سكرين شوت للصفحة، أو جرّب من متصفح تاني.'; });
    DiaryVideo.supported().then(function (ok) { $('video').hidden = !ok; });
  }
  function play(id) {
    cancelAnimationFrame(raf); still.hidden = true;
    var page = DiaryPage.create(state), x = cv.getContext('2d'), t0 = 0;
    (function tick(now) {
      if (id !== job) return;
      if (now) { t0 = t0 || now; var t = (now - t0) / 1000; page.draw(x, Math.min(t, page.end + .3)); if (t > page.end + .3) { raf = 0; if (story) still.hidden = false; return; } }
      raf = requestAnimationFrame(tick);
    })(0);
  }

  $('save').addEventListener('click', function () { if (story) story.save(); });
  $('again').addEventListener('click', function () { scrollTo({ top: 0, behavior: 'smooth' }); play(job); });
  $('edit').addEventListener('click', function () { history.state && history.state.page ? history.back() : back(); });
  function back() {
    job++; raf = 0; stopVideo(); $('result').hidden = true; $('write').hidden = false;
    if (state) { line.value = state.line; to.value = state.to; if (!days() && state.days) { num.value = state.days; unit.value = '1'; } showDay(); size(); }
    scrollTo(0, 0); $('write').querySelector('h1').focus({ preventScroll: true });
  }
  addEventListener('popstate', function (e) { if (e.state && e.state.page && state) { $('write').hidden = true; $('result').hidden = false; make(false); } else if (!$('result').hidden) back(); });
  [].forEach.call(document.querySelectorAll('.opts input'), function (r) {
    r.addEventListener('change', function () {
      state.dark = document.querySelector('[name=bg]:checked').value === 'dark'; state.hand = !!document.querySelector('[name=hand]:checked').value;
      raf = 0; make(r.name === 'hand');
    });
  });

  // ---- video, made on the phone itself ----
  var VLABEL = $('video').textContent;
  function stopVideo() { if (recording) recording.cancelled = true; recording = null; clip = null; $('video').textContent = VLABEL; $('video').disabled = false; }
  $('video').addEventListener('click', function () {
    if (clip) return clip.save();
    if (StoryShare.env.inApp && !(story && story.canShare)) return StoryShare.prepare(new Blob([], { type: 'video/mp4' }), 'diary-page.mp4', { reopen: reopen() }).then(function (s) { s.hold(); });
    var sig = recording = {}; $('video').disabled = true; $('msg').textContent = 'سيب الصفحة مفتوحة لحد ما يخلص.';
    DiaryVideo.record(DiaryPage.create(state), function (p) { if (recording === sig) $('video').textContent = 'بيتجهز ' + Math.round(p * 100) + '%'; }, sig)
      .then(function (blob) { return StoryShare.prepare(blob, 'diary-page.mp4', { reopen: reopen() }); })
      .then(function (s) { if (recording !== sig) return; recording = null; clip = s; $('video').disabled = false; $('video').textContent = 'الفيديو جاهز، احفظه'; $('msg').textContent = ''; })
      .catch(function () { if (recording !== sig) return; stopVideo(); $('video').hidden = true; $('msg').textContent = 'موبايلك مقدرش يعمل الفيديو. الصورة شغالة عادي.'; });
  });

  $('copy').addEventListener('click', function () {
    var b = this;
    function ok() { b.textContent = 'اتنسخ'; setTimeout(function () { b.textContent = 'انسخ اللينك'; }, 2200); }
    function old() {
      var i = document.createElement('input'); i.value = LINK; i.readOnly = true; i.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px'; document.body.appendChild(i); i.select(); i.setSelectionRange(0, 99);
      var done = false; try { done = document.execCommand('copy'); } catch (e) {} i.remove(); if (done) ok(); else b.textContent = SONG.address;
    }
    navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(LINK).then(ok, old) : old();
  });

  // ---- the song ----
  var p = document.querySelector('.song'), b = document.createElement('b'), a = $('cta'); b.textContent = SONG.title;
  p.append(SONG.released ? 'الدفتر ده من عالم أغنية ' : 'الدفتر ده من عالم ', b, SONG.released ? ' لوسيم عبد الهادي' : '، أغنية وسيم عبد الهادي الجاية');
  if (SONG.link) { a.href = SONG.link; a.textContent = SONG.released ? 'اسمع الأغنية' : 'خليها توصلك أول ما تنزل'; }
  else { a.href = 'https://www.instagram.com/wasem_abdelhady/'; a.textContent = 'تابع وسيم عشان تسمعها أول ما تنزل'; }

  if (carried) {
    state = carried; document.querySelector('[name=bg][value=' + (state.dark ? 'dark' : 'paper') + ']').checked = true; document.querySelector('[name=hand][value="' + (state.hand ? '1' : '') + '"]').checked = true;
    open(false); if (StoryShare.env.inApp) StoryShare.steps();
  } else DiaryPage.load().catch(function () {});
})();
