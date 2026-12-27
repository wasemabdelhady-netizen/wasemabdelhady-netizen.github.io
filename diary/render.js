// «دفتر الأيام»: draws one diary page (1080×1920) as a function of time, in the ink look of the «امتى ترجعلي» clip.
// DiaryPage.load() → DiaryPage.create({to, line, days, date, dark, hand}) → page.draw(ctx, t) for t in 0…page.end
(function () {
  var W = 1080, H = 1920, L = 84, R = 996;                 // side margins
  var TOP = 290, BOTTOM = 935;                             // the visitor's words stay inside this band, clear of the apps' own buttons
  var PAPER = [234, 231, 224], INK = [15, 15, 15], BLACK = [14, 14, 14], WHITE = [238, 236, 230];
  var KUFI = '"Diary Kufi"', HAND = '"Diary Hand"', TYPE = '"Diary Type"';
  var SONG = window.DIARY_SONG;
  var img = {}, bgs = {}, nz = null;

  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(x) { x = cl(x); return x * x * (3 - 2 * x); }
  function out(x) { x = cl(x); return 1 - Math.pow(1 - x, 3); }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function rng(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- ink noise (same three layers as the clip): rough edge, brush streaks, fine grain ----------
  var N = 512;
  function blur(a, r, dx, dy) {                            // wrapped box blur along one axis
    var o = new Float32Array(N * N), k = 2 * r + 1, st = dx ? 1 : N, ln = dx ? N : 1;
    for (var j = 0; j < N; j++) {
      var s = 0, b = j * ln, i;
      for (i = -r; i <= r; i++) s += a[b + ((i + N) % N) * st];
      for (i = 0; i < N; i++) { o[b + i * st] = s / k; s += a[b + ((i + r + 1) % N) * st] - a[b + ((i - r + N) % N) * st]; }
    }
    return o;
  }
  function layer(seed, rx, ry) {
    var r = rng(seed), a = new Float32Array(N * N), i;
    for (i = 0; i < a.length; i++) a[i] = r();
    for (i = 0; i < 2; i++) { if (rx) a = blur(a, rx, 1, 0); if (ry) a = blur(a, ry, 0, 1); }
    var lo = 9, hi = -9; for (i = 0; i < a.length; i++) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; }
    var B = 2048, hist = new Float32Array(B + 1), sc = (B - 1) / (hi - lo || 1);        // equalise to 0…1
    for (i = 0; i < a.length; i++) hist[((a[i] - lo) * sc | 0) + 1]++;
    for (i = 1; i <= B; i++) hist[i] += hist[i - 1];
    for (i = 0; i < a.length; i++) a[i] = hist[(a[i] - lo) * sc | 0] / a.length;
    return a;
  }
  function noise() {
    if (nz) return nz;
    var a = layer(1, 9, 9), b = layer(2, 2, 2), edge = new Float32Array(N * N);
    for (var i = 0; i < a.length; i++) edge[i] = a[i] * .55 + b[i] * .45;
    return nz = { edge: edge, streak: layer(3, 14, 1), fine: layer(5, 1, 1) };
  }

  function background(dark) {
    if (bgs[dark]) return bgs[dark];
    var c = canvas(W, H), x = c.getContext('2d'), d = x.createImageData(W, H), p = d.data, n = noise(), base = dark ? BLACK : PAPER, k = 0, r = rng(9);
    for (var j = 0; j < H; j++) {
      var vy = (j - H / 2) / (H / 2);
      for (var i = 0; i < W; i++, k += 4) {
        var q = (j & 511) * N + (i & 511), q2 = ((j >> 2) & 511) * N + ((i >> 2) & 511), vx = (i - W / 2) / (W / 2);
        var v = (n.edge[q2] - .5) * (dark ? 6 : 8) + (dark ? 0 : (n.streak[q] - .5) * 5) + (r() - .5) * (dark ? 4 : 5), g = 1 - (dark ? .22 : .07) * (vx * vx + vy * vy);
        p[k] = (base[0] + v) * g; p[k + 1] = (base[1] + v) * g; p[k + 2] = (base[2] + v) * g; p[k + 3] = 255;
      }
    }
    x.putImageData(d, 0, 0);
    if (dark) {                                            // the light that falls on the chair
      var gl = x.createRadialGradient(800, 1230, 0, 800, 1230, 520);
      gl.addColorStop(0, 'rgba(70,68,58,.42)'); gl.addColorStop(1, 'rgba(70,68,58,0)'); x.fillStyle = gl; x.fillRect(0, 0, W, H);
    }
    return bgs[dark] = c;
  }

  // ---------- words ----------
  var ARAB = /[\u0600-\u06ff]/, LATIN = /[A-Za-z\u00c0-\u024f]/;
  var EMOJI = /((?:\p{Regional_Indicator}{2})|(?:[#*0-9]\uFE0F?\u20E3)|(?:\p{Extended_Pictographic}(?:\uFE0F|[\u{1F3FB}-\u{1F3FF}])*(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|[\u{1F3FB}-\u{1F3FF}])*)*))/u;
  function tokens(text) {
    var o = [], prev = false;
    text.replace(/([^\d\s])\1{5,}/gu, '$1$1$1$1$1').split(/\s+/).filter(Boolean).forEach(function (w) {
      w.split(EMOJI).filter(Boolean).forEach(function (s, i) {
        var e = EMOJI.test(s) && !ARAB.test(s) && !LATIN.test(s), ltr = LATIN.test(s) && !ARAB.test(s) || (prev && !ARAB.test(s) && !e);
        o.push({ s: s, emoji: e, ltr: ltr, glue: i > 0 }); prev = ltr;
      });
    });
    return o;
  }
  var mctx = canvas(8, 8).getContext('2d');
  function measure(tok, face) {
    mctx.font = '100px ' + face + ',"Diary UI",sans-serif'; mctx.direction = tok.ltr ? 'ltr' : 'rtl'; mctx.textAlign = tok.ltr ? 'left' : 'right';
    var m = mctx.measureText(tok.s);
    tok.w = m.width / 100; tok.parts = [{ s: tok.s, x: 0 }];
    if (face === HAND && !tok.ltr && !tok.emoji) tighten(tok);
    tok.asc = m.actualBoundingBoxAscent / 100; tok.desc = Math.max(0, m.actualBoundingBoxDescent / 100);
  }
  // In ruqaa a letter such as و tucks under the word that follows it; the font leaves a hole there instead (و حشتني).
  // Split at the non-joining letters and close each hole to an even optical gap.
  var pc = canvas(700, 260), px = pc.getContext('2d', { willReadFrequently: true }), profiles = {};
  function profile(s) {                                    // per 8px band: distance of the ink from the right edge and from the left edge
    if (profiles[s]) return profiles[s];
    px.clearRect(0, 0, 700, 260); px.font = '100px ' + HAND; px.direction = 'rtl'; px.textAlign = 'right'; px.fillText(s, 640, 150);
    var w = px.measureText(s).width, d = px.getImageData(0, 0, 700, 260).data, a = [], b = [];
    for (var j = 0; j < 33; j++) { a.push(1e3); b.push(1e3); }
    for (var y = 0; y < 260; y += 2) for (var x = 0; x < 700; x++) if (d[(y * 700 + x) * 4 + 3] > 90) { var k = y >> 3; if (640 - x < a[k]) a[k] = 640 - x; if (x - (640 - w) < b[k]) b[k] = x - (640 - w); }
    return profiles[s] = { w: w, right: a, left: b };
  }
  function tighten(tok) {
    var bits = tok.s.match(/[^اأإآدذرزوؤةىء]*[اأإآدذرزوؤةىء][\u064b-\u065f\u0670]*|[^اأإآدذرزوؤةىء]+/g); if (!bits || bits.length < 2) return;
    var x = 0, prev = null; tok.parts = [];
    bits.forEach(function (s) {
      var p = profile(s);
      if (prev && !/^[^\u0620-\u064a]/.test(s)) {
        var gap = 1e3; for (var i = 0; i < 33; i++) for (var j = Math.max(0, i - 2); j <= Math.min(32, i + 2); j++) gap = Math.min(gap, prev.left[i] + p.right[j]);
        x -= Math.max(0, Math.min(30, gap - 9));
      }
      tok.parts.push({ s: s, x: x / 100 }); x += p.w; prev = p;
    });
    tok.w = x / 100;
  }
  function rowWidth(row, gap) { return row.reduce(function (s, t, i) { return s + t.w + (i && !t.glue ? gap : i ? gap * .4 : 0); }, 0); }
  function split(tk, n, gap) {                             // n rows, narrowest possible widest row
    var m = tk.length, best = [], cut = [], i, j, k;
    for (k = 0; k <= n; k++) { best.push([]); cut.push([]); for (i = 0; i <= m; i++) best[k][i] = 1e9; }
    best[0][0] = 0;
    for (k = 1; k <= n; k++) for (i = k; i <= m; i++) for (j = k - 1; j < i; j++) {
      var v = Math.max(best[k - 1][j], rowWidth(tk.slice(j, i), gap)); if (v < best[k][i]) { best[k][i] = v; cut[k][i] = j; }
    }
    var o = []; for (k = n, i = m; k > 0; k--) { j = cut[k][i]; o.unshift(tk.slice(j, i)); i = j; }
    return o;
  }
  function fit(rows, hand, maxW, maxH, gap) {
    var cap = hand ? 330 : 320, base = Math.min.apply(null, rows.map(function (r) { return maxW / rowWidth(r, gap); }).concat(cap));
    var o = rows.map(function (r) {
      var asc = Math.max.apply(null, r.map(function (t) { return t.emoji ? .7 : t.asc; })), desc = Math.max.apply(null, r.map(function (t) { return t.emoji ? .1 : t.desc; }));
      // the clip stacks its words like a poster: short rows grow towards the full width. Handwriting stays one size.
      var size = hand ? base : Math.min(maxW / rowWidth(r, gap), base * 1.55, cap);
      return { t: r, size: size, asc: hand ? Math.max(asc, .8) : Math.max(asc, .72), desc: hand ? Math.max(desc, .3) : Math.max(desc, .14) };
    });
    if (o.length > 3) { var A = Math.max.apply(null, o.map(function (r) { return r.asc; })), D = Math.max.apply(null, o.map(function (r) { return r.desc; })); o.forEach(function (r) { r.asc = A; r.desc = D; }); }   // long text: even line spacing
    var lead = hand ? .02 : .13;
    var h = o.reduce(function (s, r, i) { return s + r.size * (r.asc + r.desc + (i ? lead : 0)); }, 0), k = Math.min(1, maxH / h);
    o.forEach(function (r) { r.size *= k; });
    return { rows: o, h: h * k, lead: lead, min: Math.min.apply(null, o.map(function (r) { return r.size; })) };
  }
  function layout(text, hand, top) {
    var face = hand ? HAND : KUFI, gap = hand ? .3 : .25, maxW = R - L, maxH = BOTTOM - top, best = null;
    var lines = text.split('\n').map(tokens).filter(function (l) { return l.length; }), tk = [].concat.apply([], lines);
    tk.forEach(function (t) { measure(t, face); });
    if (lines.length > 1) best = fit(lines, hand, maxW, maxH, gap);                      // the visitor's own line breaks, if they fit well
    if (!best || best.min < 64) for (var n = 1; n <= Math.min(9, tk.length); n++) {
      var f = fit(split(tk, n, gap), hand, maxW, maxH, gap); if (!best || f.min > best.min * 1.04) best = f;
    }
    var base = (text.match(/[A-Za-z\u00c0-\u024f]/g) || []).length > (text.match(/[\u0620-\u064a]/g) || []).length ? 'ltr' : 'rtl';
    var y = top + (maxH - best.h) * .42, words = [];
    best.rows.forEach(function (r, i) {
      y += r.size * (r.asc + (i ? best.lead : 0));
      // runs that go against the row's own direction are flipped, so mixed Arabic and English reads in the right order
      var vis = [], run = [], against = function (t) { return base === 'rtl' ? t.ltr : ARAB.test(t.s); };
      r.t.forEach(function (t) { if (against(t)) run.unshift(t); else { vis = vis.concat(run); run = []; vis.push(t); } }); vis = vis.concat(run);
      var x = base === 'rtl' ? R : L;
      vis.forEach(function (t, j) {
        var g = j ? (t.glue ? gap * .4 : gap) * r.size : 0, w = t.w * r.size;
        if (base === 'rtl') { x -= g; t.x = x; x -= w; } else { x += g + w; t.x = x; }     // x = right edge
        t.y = y; t.size = r.size; t.face = face;
      });
      words = words.concat(r.t); y += r.size * r.desc;
    });
    return words;
  }

  // one word as an ink mask + the moment each pixel gets wet
  function ink(t, colour, dark, seed, tex) {
    var s = t.size, pad = s * .5, up = s * 1.35, w = Math.ceil(t.w * s + pad * 2), h = Math.ceil(s * 2.25), c = canvas(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.font = s + 'px ' + t.face + ',"Diary UI",sans-serif'; x.direction = t.ltr ? 'ltr' : 'rtl'; x.textAlign = 'right'; x.fillStyle = '#000'; t.parts.forEach(function (q) { x.fillText(q.s, w - pad - q.x * s, up); });
    var d = x.getImageData(0, 0, w, h), p = d.data, n = noise(), m = new Uint8ClampedArray(w * h), at = new Float32Array(w * h), k = 0;
    var sx = seed * 137, sy = seed * 71, ww = t.w * s;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++, k++) {
      var a = p[k * 4 + 3];
      if (a) {
        if (t.emoji) { var lum = (p[k * 4] * .3 + p[k * 4 + 1] * .59 + p[k * 4 + 2] * .11) / 255; a *= dark ? .25 + .75 * lum : 1 - .8 * lum; }   // emoji become ink too
        var q = (((j * 1.1 | 0) + sy) & 511) * N + (((i * 1.1 | 0) + sx) & 511), wet = cl((n.fine[q] * .55 + n.streak[q] * .45 - .10) / .24);
        a *= 1 - tex * (1 - wet); m[k] = a;
        var u = (w - pad - i) / ww; at[k] = (t.ltr ? 1 - u : u) + (n.edge[q] - .5) * .45;
      }
      p[k * 4] = colour[0]; p[k * 4 + 1] = colour[1]; p[k * 4 + 2] = colour[2]; p[k * 4 + 3] = 0;
    }
    return { c: c, x: x, d: d, m: m, at: at, dx: t.x - w + pad, dy: t.y - up };
  }
  function wet(k, p) {                                     // p: 0 dry … 1 written
    var P = -.25 + 1.75 * out(p), px = k.d.data, m = k.m, at = k.at;
    for (var i = 0; i < m.length; i++) if (m[i]) { var d = (P - at[i]) * 10; px[i * 4 + 3] = d <= 0 ? 0 : d >= 1 ? m[i] : m[i] * d * d * (3 - 2 * d); }
    k.x.putImageData(k.d, 0, 0);
  }

  function typed(x, s, px, py, size, colour, a, n) {       // typewriter: uneven strokes, one letter at a time
    if (n <= 0 || a <= 0) return;
    var r = rng(s.length * 977 + size); x.font = size + 'px ' + TYPE + ',monospace'; x.textAlign = 'left'; x.direction = 'ltr';
    var cw = x.measureText('m').width;
    for (var i = 0; i < s.length; i++) { var o = .76 + .24 * r(), dy = (r() - .5) * size * .03; if (i < n) { x.fillStyle = rgba(colour, a * o); x.fillText(s[i], px + i * cw, py + dy); } }
  }
  function label(x, s, px, py, size, colour, a, al, small) { x.font = small ? '600 ' + size + 'px "Diary UI"' : size + 'px ' + KUFI; x.direction = 'rtl'; x.textAlign = al || 'right'; x.fillStyle = rgba(colour, a); x.fillText(s, px, py); }

  function create(o) {
    var dark = o.dark ? 1 : 0, ink1 = dark ? WHITE : INK, face = o.hand ? HAND : KUFI, top = TOP, words = [], t = .9;
    var type = dark ? [222, 220, 212] : [38, 35, 30];
    if (o.to) {
      var to = tokens('إلى ' + o.to), g = o.hand ? .3 : .25; to.forEach(function (k) { measure(k, face); });
      var sz = Math.min(o.hand ? 78 : 62, (R - L) / rowWidth(to, g)), x = R, vis = [], run = [];
      to.forEach(function (k) { if (k.ltr) run.unshift(k); else { vis = vis.concat(run, k); run = []; } }); vis = vis.concat(run);
      vis.forEach(function (k, i) { if (i) x -= (k.glue ? g * .4 : g) * sz; k.x = x; k.y = TOP + 46; k.size = sz; k.face = face; x -= k.w * sz; });
      to.forEach(function (k) { k.t = t - .5; t += .22; k.soft = 1; }); words = to; top = TOP + (o.hand ? 105 : 100); t += .1;
    }
    var body = layout(o.line, o.hand, top), step = body.map(function (k) { return Math.min(.62, .2 + .05 * k.s.length); }), sum = step.reduce(function (a, b) { return a + b; }, 0), fast = Math.min(1, 5 / sum);
    body.forEach(function (k, i) { k.t = t; k.dur = Math.max(.34, step[i] * fast * 1.15); t += step[i] * fast; });
    words = words.concat(body);
    words.forEach(function (k, i) { k.dur = k.dur || .4; k.seed = i % 7; });

    var notes = [], y = 1060, T = t + .35;
    if (o.days) { notes.push(['DAY ' + o.days, 58, y, .92, T]); T += .5; y += 46; notes.push(['since you left', 30, y, .62, T]); T += .55; y += 56; }
    else { notes.push([o.date, 40, y, .85, T]); T += .55; y += 48; }
    if (o.days) { notes.push([o.date, 26, y, .55, T]); T += .4; y += 38; }
    notes.push(['I still keep your chair.', 26, y, .55, T]); T += .75;
    var end = T + .9, total = end + 2.4;

    var done = canvas(W, H), dx = done.getContext('2d'), baked = 0, last = -1, seed = rng(11), dust = [];
    for (var i = 0; i < 34; i++) dust.push([seed() * W, seed() * H, 8 + seed() * 18, .8 + seed() * 1.9, seed() * 6.28]);
    var ch = canvas(660, 600), cx = ch.getContext('2d');

    function chair(x, t) {
      var im = dark ? img.chair : img.chairInk, p = ease(t / 1.7);
      cx.globalCompositeOperation = 'source-over'; cx.clearRect(0, 0, 660, 600); cx.drawImage(im, 12, 6, 630, 592);
      cx.globalCompositeOperation = 'destination-in';
      var g = cx.createLinearGradient(0, 430, 0, 585); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent'); cx.fillStyle = g; cx.fillRect(0, 0, 660, 600);
      if (!dark && p < 1) { g = cx.createLinearGradient(660, 0, 0, 600); var q = p * 1.25; g.addColorStop(cl(q - .25), '#000'); g.addColorStop(cl(q), 'transparent'); cx.fillStyle = g; cx.fillRect(0, 0, 660, 600); }
      x.globalAlpha = dark ? .12 + .88 * p : .9; x.drawImage(ch, 372, 975); x.globalAlpha = 1;
    }

    function draw(x, t) {
      if (t < last) { baked = 0; dx.clearRect(0, 0, W, H); words.forEach(function (k) { k.k = null; }); }
      last = t;
      x.save(); x.globalAlpha = 1; x.drawImage(background(dark), 0, 0); chair(x, t);
      while (baked < words.length && t >= words[baked].t + words[baked].dur) {            // finished words are kept flat
        var b = words[baked]; b.k = b.k || ink(b, ink1, dark, b.seed, dark ? .2 : .22); wet(b.k, 1);
        dx.globalAlpha = b.soft ? .72 : 1; dx.drawImage(b.k.c, b.k.dx, b.k.dy); b.k = null; baked++;
      }
      x.drawImage(done, 0, 0);
      for (var i = baked; i < words.length && words[i].t < t; i++) {
        var w = words[i], p = (t - w.t) / w.dur; w.k = w.k || ink(w, ink1, dark, w.seed, dark ? .2 : .22); wet(w.k, p);
        x.globalAlpha = w.soft ? .72 : 1; x.drawImage(w.k.c, w.k.dx - (1 - out(p)) * w.size * .08, w.k.dy);
      }
      x.globalAlpha = 1;
      notes.forEach(function (n) { typed(x, n[0], L, n[2], n[1], type, n[3], Math.floor((t - n[4]) * 30)); });
      var f = ease((t - (end - .9)) / .9);
      if (f > 0) {
        x.fillStyle = rgba(type, .28 * f); x.fillRect(R - (R - L) * f, 1556, (R - L) * f, 2);
        label(x, SONG.title, R, 1628, 60, ink1, f); label(x, 'أغنية وسيم عبد الهادي', R, 1682, 32, type, .8 * f, 'right', 1);
        typed(x, SONG.address, L, 1626, 28, type, .9 * f, 99); label(x, 'اكتب سطرك إنت كمان', L, 1682, 32, type, .8 * f, 'left', 1);
      }
      dust.forEach(function (d) { x.fillStyle = dark ? 'rgba(215,213,205,.24)' : 'rgba(110,106,98,.18)'; x.beginPath(); x.arc((d[0] + 22 * Math.sin(t * .4 + d[4]) + t * 4) % W, ((d[1] - t * d[2]) % H + H) % H, d[3], 0, 7); x.fill(); });
      x.restore();
    }
    return { draw: draw, end: end, total: total, W: W, H: H };
  }

  function image(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }
  var ready = null;
  function load() {
    return ready = ready || Promise.all([image('/diary/a/chair.webp'), image('/diary/a/chair-ink.webp'), document.fonts.load('40px ' + KUFI, 'اA'), document.fonts.load('40px ' + HAND, 'اA'), document.fonts.load('40px ' + TYPE, 'A'), document.fonts.load('600 40px "Diary UI"', 'ا')])
      .then(function (r) { img.chair = r[0]; img.chairInk = r[1]; }).catch(function (e) { ready = null; throw e; });
  }
  window.DiaryPage = { W: W, H: H, load: load, create: create };
})();
