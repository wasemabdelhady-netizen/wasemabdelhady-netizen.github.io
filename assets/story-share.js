// StoryShare: get a finished story image (or video) from the page onto the visitor's phone.
// Works in normal browsers and, as far as each app allows, inside Instagram / Facebook / TikTok in-app browsers.
//
//   StoryShare.prepare(canvasOrBlob, 'name.jpg', { reopen: 'https://…' }).then(function (story) {
//     button.onclick = story.save;      // must be called directly from the tap, so prepare() first
//   });
//
// save() picks the route:  phone that can share files → share sheet («حفظ الصورة» + Instagram are in it)
//                          normal browser             → ordinary download
//                          in-app browser             → full-screen image to press and hold, plus «افتح في المتصفح»
// options: reopen  absolute URL that rebuilds this result in a real browser (enables «افتح في المتصفح»)
//          type / quality  image encoding when a canvas is given (default image/jpeg, .93)
// When a page is opened at its reopen URL and is still in-app, call StoryShare.steps() to show how to leave the app.
// Colours: override --ss-bg / --ss-fg / --ss-btn / --ss-btn-fg / --ss-font on :root.
(function () {
  var ua = navigator.userAgent || '';
  var os = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android' : 'desktop';
  var app = /Instagram/.test(ua) ? 'instagram' : /FBAN|FBAV|FB_IAB|FBIOS/.test(ua) ? 'facebook' :
    /musical_ly|BytedanceWebview|TikTok|trill/i.test(ua) ? 'tiktok' : /Snapchat/.test(ua) ? 'snapchat' :
    (os === 'android' && /; wv\)/.test(ua)) || (os === 'ios' && /AppleWebKit/.test(ua) && !/Safari\//.test(ua)) ? 'other' : '';
  var env = { os: os, app: app, inApp: !!app };

  var CSS = '.ss{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;box-sizing:border-box;' +
    'padding:max(16px,env(safe-area-inset-top)) 18px max(16px,env(safe-area-inset-bottom));background:var(--ss-bg,#0a0a0a);color:var(--ss-fg,#eeece6);' +
    'font-family:var(--ss-font,Cairo,system-ui,sans-serif);text-align:center;direction:rtl}' +
    '.ss[hidden]{display:none}.ss h2{margin:0;font:inherit;font-weight:700;font-size:20px;line-height:1.5}.ss p{margin:0;font-size:15px;line-height:1.7;opacity:.82;max-width:34ch}' +
    '.ss ol{margin:0;padding:0;list-style:none;font-size:17px;line-height:1.9;max-width:32ch}' +
    '.ss img{min-height:0;flex:0 1 auto;max-width:100%;max-height:64vh;outline:1px solid rgba(140,140,140,.45);-webkit-touch-callout:default!important;-webkit-user-select:auto!important;user-select:auto!important;pointer-events:auto}' +
    '.ss__row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}' +
    '.ss button{min-height:48px;padding:0 22px;border:1px solid currentColor;border-radius:4px;background:none;color:inherit;font:inherit;font-size:16px;cursor:pointer}' +
    '.ss button.ss__main{background:var(--ss-btn,#eeece6);color:var(--ss-btn-fg,#0a0a0a);border-color:transparent;font-weight:700}' +
    '.ss button:focus-visible{outline:2px solid currentColor;outline-offset:3px}';

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }

  function overlay(label) {
    if (!document.getElementById('ss-css')) { var s = el('style'); s.id = 'ss-css'; s.textContent = CSS; document.head.appendChild(s); }
    var back = document.activeElement, box = el('div', 'ss');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', label);
    box.close = function () { removeEventListener('keydown', key); box.remove(); if (back && back.focus) back.focus(); };
    function key(e) {
      if (e.key === 'Escape') return box.close();
      if (e.key !== 'Tab') return;
      var b = box.querySelectorAll('button'), a = document.activeElement; if (!b.length) return;
      if (e.shiftKey && a === b[0]) { e.preventDefault(); b[b.length - 1].focus(); }
      else if (!e.shiftKey && a === b[b.length - 1]) { e.preventDefault(); b[0].focus(); }
    }
    addEventListener('keydown', key);
    document.body.appendChild(box);
    return box;
  }
  function btn(text, fn, main) { var b = el('button', main ? 'ss__main' : '', text); b.type = 'button'; b.addEventListener('click', fn); return b; }

  // How to leave the app by hand: the only route Instagram on iPhone leaves open.
  function steps() {
    var box = overlay('افتح الصفحة في المتصفح');
    box.appendChild(el('h2', '', 'خطوتين وتتحفظ عندك'));
    var ol = el('ol');
    ol.appendChild(el('li', '', '١. دوس على ⋯ أو ⋮ فوق في الشاشة'));
    ol.appendChild(el('li', '', os === 'ios' ? '٢. اختار «فتح في المتصفح» أو Open in Safari' : '٢. اختار «فتح في المتصفح» أو Open in Chrome'));
    box.appendChild(ol);
    box.appendChild(el('p', '', 'هتلاقي نفس اللي عملته هناك زي ما هو، وزرار الحفظ هيشتغل عادي.'));
    var ok = btn('تمام', box.close, true); box.appendChild(ok); ok.focus();
    return box;
  }

  function leaveApp(url) {
    var u = new URL(url, location.href);
    if (os === 'android') {
      // hands the address to the phone's own browser; where the app blocks it, fall through to the manual steps
      location.href = 'intent://' + u.href.replace(/^https?:\/\//, '') + '#Intent;scheme=' + u.protocol.replace(':', '') + ';action=android.intent.action.VIEW;end';
      setTimeout(function () { if (!document.hidden) location.href = u.href; }, 1600);
    } else location.href = u.href;   // the page now carries the result in its address, then shows steps()
  }

  function hold(dataUrl, reopen, isImage) {
    var box = overlay('احفظ الصورة');
    if (isImage) {
      box.appendChild(el('h2', '', 'دوس مطوّل على الصورة واختار «حفظ»'));
      var im = el('img'); im.alt = 'الصورة الجاهزة للستوري'; im.src = dataUrl; box.appendChild(im);
      if (reopen) box.appendChild(el('p', '', 'مظهرش اختيار الحفظ؟ افتحها في المتصفح.'));
    } else {
      box.appendChild(el('h2', '', 'التطبيق ده مش بيسمح بتنزيل الفيديو'));
      if (reopen) box.appendChild(el('p', '', 'افتح الصفحة في المتصفح ونزّله من هناك.'));
    }
    var row = el('div', 'ss__row');
    if (reopen) row.appendChild(btn('افتح في المتصفح', function () { leaveApp(reopen); }, true));
    row.appendChild(btn('رجوع', box.close)); box.appendChild(row);
    row.firstChild.focus();
    return box;
  }

  function download(blob, name) {
    var a = el('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  function toBlob(src, type, q) {
    if (src instanceof Blob) return Promise.resolve(src);
    return new Promise(function (ok, no) { src.toBlob(function (b) { b ? ok(b) : no(new Error('encode failed')); }, type, q); });
  }
  function toDataUrl(blob) {   // data: and not blob:, since press-and-hold inside apps cannot save blob: images
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsDataURL(blob); });
  }

  function prepare(src, name, opts) {
    opts = opts || {};
    return toBlob(src, opts.type || 'image/jpeg', opts.quality || .93).then(function (blob) {
      var isImage = /^image\//.test(blob.type);
      return (isImage ? toDataUrl(blob) : Promise.resolve('')).then(function (dataUrl) {
        var file = null, can = false;
        try { file = new File([blob], name, { type: blob.type }); can = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) {}
        function fallback() { env.inApp ? hold(dataUrl, opts.reopen, isImage) : download(blob, name); }
        function share() {
          navigator.share({ files: [file] }).catch(function (e) { if (!e || e.name !== 'AbortError') fallback(); });
        }
        return {
          blob: blob, dataUrl: dataUrl, canShare: can,
          share: function () { can ? share() : fallback(); },
          // Android Chrome's download lands in the gallery, an iPhone's lands in Files: so iPhones save through the sheet
          save: function () { if (can && (env.inApp || os === 'ios')) share(); else fallback(); },
          hold: function () { hold(dataUrl, opts.reopen, isImage); }
        };
      });
    });
  }

  window.StoryShare = { env: env, prepare: prepare, steps: steps };
})();
