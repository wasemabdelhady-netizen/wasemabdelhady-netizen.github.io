// «إنت أنهي أغنية؟»: content comes from the JSON block written by tools/mkquiz.py
(function () {
  var D = JSON.parse(document.getElementById('quiz-data').textContent), Q = D.questions, S = D.songs;
  var body = document.body, $ = function (s) { return document.querySelector(s); };
  var intro = $('.intro'), ask = $('.ask'), res = $('.result'), strips = $('.strips'), note = $('.note');
  var calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var picks = [], busy = false, song = null, story = null, audio = new Audio(), timers = [];

  // answers in a new order for every visitor, so no song gains from always being first
  Q.forEach(function (q) { for (var i = q.a.length - 1; i > 0; i--) { var j = Math.random() * (i + 1) | 0, t = q.a[i]; q.a[i] = q.a[j]; q.a[j] = t; } });

  var SCENES = {
    typing: '<b class="bub bub--dots"><i></i><i></i><i></i></b><b class="bub bub--late">تمام</b>',
    battery: '<b class="bat"><i></i></b><b class="bat__n">2%</b>',
    friends: '<b class="bub">بلاش</b><b class="bub">بلاش</b><b class="bub">قلت بلاش</b>',
    cafe: '<svg viewBox="0 0 200 110"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M22 52h44v20a18 18 0 0 1-18 18h-8a18 18 0 0 1-18-18zM66 58h6a9 9 0 0 1 0 18h-7M14 98h60"/><path class="steam" d="M36 42c-5-7 5-10 0-18M52 42c-5-7 5-10 0-18"/><path d="M134 52h44v20a18 18 0 0 1-18 18h-8a18 18 0 0 1-18-18zM134 58h-6a9 9 0 0 0 0 18h7M126 98h60"/></g></svg>',
    lock: '<b class="clock">2:07</b><b class="notif"><i></i><span>رسالة جديدة</span><em>نمت؟</em></b>',
    changed: '<b class="bub">أنا اتغيّرت</b><b class="edited">تم التعديل</b>'
  };

  function screen(name) {
    body.dataset.screen = name;
    intro.hidden = name !== 'intro'; ask.hidden = name !== 'ask'; res.hidden = name !== 'result';
    strips.hidden = name === 'ask' || name === 'result';
    scrollTo(0, 0);
  }
  function stopTimers() { timers.forEach(clearTimeout); timers = []; busy = false; }

  function show(i) {
    stopTimers(); picks.length = i; pause();
    var q = Q[i], box = $('.answers'), t = $('.ticks');
    screen('ask');
    ask.classList.remove('in'); void ask.offsetWidth; ask.classList.add('in');
    t.setAttribute('aria-label', 'سؤال ' + (i + 1) + ' من ' + Q.length);
    t.innerHTML = Q.map(function (_, k) { return '<li' + (k <= i ? ' class="on"' : '') + '></li>'; }).join('');
    $('.scene').className = 'scene scene--' + q.scene; $('.scene').innerHTML = SCENES[q.scene] || '';
    ask.querySelector('h2').textContent = q.q;
    box.innerHTML = '';
    q.a.forEach(function (a) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = a[1];
      b.addEventListener('click', function () {
        if (busy) return; busy = true;
        picks[i] = a[0]; b.classList.add('picked');
        timers.push(setTimeout(function () {
          busy = false;
          if (i + 1 < Q.length) { history.pushState({ i: i + 1 }, ''); show(i + 1); } else finish();
        }, calm ? 60 : 320));
      });
      box.appendChild(b);
    });
    ask.querySelector('h2').focus({ preventScroll: true });
  }

  // most answers wins; a tie goes to the song picked latest (same rule is checked in mkquiz.py)
  function rank() {
    var n = {}, last = {};
    picks.forEach(function (p, i) { n[p] = (n[p] || 0) + 1; last[p] = i; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a] || last[b] - last[a]; });
  }

  function finish() {
    var r = rank(), win = r[0];
    // the address now carries the result: reopening it in a real browser, or refreshing, brings it back
    history.pushState({ r: win, b: r[1] }, '', '/quiz/' + win + '/?me');
    if (window.fbq) fbq('trackCustom', 'QuizResult', { content_name: S[win].en });
    if (window.ttq) ttq.track('ViewContent', { content_name: 'Quiz - ' + S[win].en, content_type: 'product' });
    prepare(win);
    if (calm) return result(win, r[1]);
    // reveal: the four versions of him, three go dark, one opens
    screen('reveal'); busy = true;
    var el = {}; [].forEach.call(strips.children, function (c) { c.className = ''; el[c.dataset.s] = c; });
    Object.keys(S).filter(function (k) { return k !== win; }).forEach(function (k, i) {
      timers.push(setTimeout(function () { el[k].className = 'off'; }, 450 + i * 380));
    });
    timers.push(setTimeout(function () { strips.classList.add('open'); el[win].className = 'win'; }, 1750));
    timers.push(setTimeout(function () { busy = false; result(win, r[1]); }, 2500));
  }

  function result(slug, second) {
    stopTimers(); song = slug; var s = S[slug];
    [].forEach.call(strips.children, function (c) { c.className = ''; }); strips.classList.remove('open');
    if (!story || story.slug !== slug) prepare(slug);
    body.dataset.song = slug;
    body.style.setProperty('--acc', s.acc); body.style.setProperty('--amb', s.amb); body.style.setProperty('--world', s.bg);
    var im = $('.result__cover img'); im.src = '/covers/' + slug + '.webp'; im.alt = 'غلاف ' + s.ar + '، وسيم عبد الهادي';
    res.querySelector('h2').textContent = '«' + s.ar + '»';
    $('.result__line').textContent = s.line.replace('. ', '.\n'); $('.result__more').textContent = s.more;
    $('.links').innerHTML = s.links.map(function (l) {
      return '<a href="' + l[2] + '" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#i-' + l[0] + '"/></svg>' + l[1] + '</a>';
    }).join('');
    $('.links').dataset.n = s.links.length;
    var sec = $('.result__second'); sec.textContent = '';
    if (second && S[second]) {
      sec.append('وفيّا شوية من ');
      var a = document.createElement('a'); a.href = '/' + second + '/'; a.textContent = '«' + S[second].ar + '»'; sec.append(a);
    }
    note.textContent = '';
    audio.src = '/audio/' + slug + '.mp3'; audio.preload = 'auto'; playing(false);
    screen('result');
    res.querySelector('h2').focus({ preventScroll: true });
  }

  // --- preview ---
  function playing(on) { $('#play').classList.toggle('on', on); $('#play span').textContent = on ? 'وقّف' : 'اسمع أغنيتك'; }
  function pause() { audio.pause(); playing(false); }
  audio.addEventListener('ended', function () { playing(false); });
  audio.addEventListener('timeupdate', function () { $('#play').style.setProperty('--p', audio.duration ? audio.currentTime / audio.duration : 0); });
  $('#play').addEventListener('click', function () {
    if (audio.paused) audio.play().then(function () { playing(true); }).catch(function () { playing(false); }); else pause();
  });

  // --- story card: a ready-made picture per song, handed to the shared helper ---
  function prepare(slug) {
    story = { slug: slug, src: '/quiz/cards/' + slug + '.jpg', ready: null };
    var mine = story;
    fetch(mine.src).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
      return StoryShare.prepare(b, 'wasem-' + slug + '.jpg', { reopen: location.origin + '/quiz/' + slug + '/?me&out' });
    }).then(function (r) { mine.ready = r; }).catch(function () {});
  }
  $('#card').addEventListener('click', function () {
    if (story && story.ready) story.ready.save(); else location.href = story.src;   // slow network: the picture itself, still saveable
  });

  $('#send').addEventListener('click', function () {
    var url = location.origin + '/quiz/' + song + '/', text = 'طلعت «' + S[song].ar + '». إنت أنهي أغنية؟';
    if (navigator.share && matchMedia('(pointer:coarse)').matches) return void navigator.share({ text: text, url: url }).catch(function (e) { if (e && e.name !== 'AbortError') copy(url); });
    copy(url);
  });
  function copy(url) {
    function by() { note.innerHTML = ''; var i = document.createElement('input'); i.readOnly = true; i.value = url; i.dir = 'ltr'; i.setAttribute('aria-label', 'لينك الاختبار'); note.append('انسخ اللينك:', i); i.focus(); i.select(); }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { note.textContent = 'اللينك اتنسخ. ابعته للي عليه الدور.'; }, by); else by();
  }

  function begin() { delete body.dataset.song; history.pushState({ i: 0 }, '', '/quiz/'); show(0); }
  $('#start').addEventListener('click', begin);
  $('#again').addEventListener('click', begin);
  $('.back').addEventListener('click', function () { history.back(); });

  // the phone's own back button walks the questions instead of leaving the page
  addEventListener('popstate', function (e) {
    var st = e.state || {};
    stopTimers(); pause(); strips.classList.remove('open');
    if (st.r && S[st.r]) result(st.r, st.b);
    else if (st.i > 0 && picks.length < st.i) { history.replaceState({ i: 0 }, '', '/quiz/'); show(0); }
    else if (st.i >= 0) { delete body.dataset.song; show(st.i); }
    else { delete body.dataset.song; [].forEach.call(strips.children, function (c) { c.className = ''; }); screen('intro'); }
  });

  // opened with a result in the address
  var from = body.dataset.from;
  if (from && /[?&]me\b/.test(location.search)) {
    var out = /[?&]out\b/.test(location.search);   // came from «افتح في المتصفح»
    history.replaceState({ r: from }, '', location.pathname + '?me'); result(from);
    if (out && StoryShare.env.inApp) StoryShare.steps();
  }
})();
