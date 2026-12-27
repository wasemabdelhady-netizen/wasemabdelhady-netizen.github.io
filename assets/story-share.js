// Story card dialog that works everywhere, including the Instagram / Facebook / TikTok in-app browsers.
//   StoryShare.open({ src: '/quiz/cards/x.jpg' | canvas: cv | blob: b, name: 'wasem-x.jpg', alt, openUrl })
// - Phone browsers that can share files: share sheet (Instagram story, WhatsApp, save to photos)
// - Normal browsers: plain download
// - In-app browsers (downloads are blocked there): the card fills the screen, clean, to press-and-hold or screenshot,
//   and on Android a button reopens the page in the real browser (openUrl: a page address that brings the card back)
// `src` (a real image address) saves more reliably by press-and-hold than a canvas; use it when the image is static.
(function () {
  var UA = navigator.userAgent || '';
  var IN_APP = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|trill_|Snapchat|; wv\)/i.test(UA);
  var ANDROID = /Android/i.test(UA);
  var TOUCH = matchMedia('(pointer:coarse)').matches;
  var dlg, img, send, save, ext, hint, blob, opt, objUrl;

  var CSS = '.sts{position:fixed;inset:0;margin:0;border:0;padding:0;width:100%;height:100%;max-width:none;max-height:none;background:#050505;color:#f5efe6;overflow:hidden;font-family:Cairo,system-ui,sans-serif}' +
    '.sts::backdrop{background:#050505}.sts[open]{display:flex;flex-direction:column}' +
    '.sts__stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:12px 12px 0}' +
    '.sts__stage img{display:block;max-width:100%;max-height:100%;height:100%;aspect-ratio:9/16;object-fit:contain;border-radius:10px;-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto}' +
    '.sts__bar{flex:none;padding:12px 16px calc(14px + env(safe-area-inset-bottom));text-align:center}' +
    '.sts__hint{font-size:15px;line-height:1.7;margin:0 auto;max-width:30em}.sts__hint:empty{display:none}' +
    '.sts__row{display:flex;gap:10px;max-width:420px;margin:10px auto 0}' +
    '.sts__row button,.sts__row a{flex:1;min-height:48px;display:grid;place-items:center;border-radius:999px;border:1.5px solid #e0a458;background:none;color:#e0a458;font:700 15px Cairo,system-ui,sans-serif;text-decoration:none;cursor:pointer}' +
    '.sts__row .sts__send{background:#e0a458;color:#0a0a0a}.sts__row [hidden]{display:none}' +
    '.sts :focus-visible{outline:2px solid #fff;outline-offset:3px}';

  function build() {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    dlg = document.createElement('dialog'); dlg.className = 'sts'; dlg.dir = 'rtl'; dlg.setAttribute('aria-label', 'كارت الستوري');
    dlg.innerHTML = '<div class="sts__stage"><img></div><div class="sts__bar"><p class="sts__hint"></p><div class="sts__row">' +
      '<button type="button" class="sts__send" hidden>شارك الكارت</button><a class="sts__save" hidden>حمّل الصورة</a>' +
      '<a class="sts__ext" hidden>افتح في المتصفح</a><button type="button" class="sts__close">رجوع</button></div></div>';
    document.body.appendChild(dlg);
    img = dlg.querySelector('img'); send = dlg.querySelector('.sts__send'); save = dlg.querySelector('.sts__save');
    ext = dlg.querySelector('.sts__ext'); hint = dlg.querySelector('.sts__hint');
    dlg.querySelector('.sts__close').addEventListener('click', close);
    dlg.addEventListener('close', function () { if (objUrl) { URL.revokeObjectURL(objUrl); objUrl = null; } });
    send.addEventListener('click', function () {
      navigator.share({ files: [file()] }).catch(function (e) { if (e && e.name !== 'AbortError') fallback(); });
    });
  }
  function file() { return new File([blob], opt.name, { type: blob.type || 'image/jpeg' }); }
  function close() { if (dlg.close) dlg.close(); else { dlg.removeAttribute('open'); } }
  function canShare() { try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [file()] })); } catch (e) { return false; } }

  // the way that can't fail: hold the picture, or screenshot it
  function fallback() {
    send.hidden = true;
    hint.textContent = 'دوس على الصورة دوسة طويلة واحفظها. لو ما ظهرش حفظ، سكرين شوت وخلاص.';
    if (ANDROID && opt.openUrl) {
      var u = new URL(opt.openUrl, location.href);
      ext.href = 'intent://' + u.host + u.pathname + u.search + '#Intent;scheme=https;action=android.intent.action.VIEW;S.browser_fallback_url=' + encodeURIComponent(u.href) + ';end';
      ext.hidden = false;
    }
  }

  function ready() {
    if (canShare() && (TOUCH || IN_APP)) { send.hidden = false; }
    if (IN_APP) { if (send.hidden) fallback(); return; }
    save.href = objUrl || opt.src; save.download = opt.name; save.hidden = false;
  }

  function open(o) {
    opt = o; blob = null;
    if (!dlg) build();
    send.hidden = save.hidden = ext.hidden = true; hint.textContent = '';
    img.alt = o.alt || 'كارت الستوري';
    if (o.src) img.src = o.src; else img.removeAttribute('src');
    if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
    var got = o.blob ? Promise.resolve(o.blob)
      : o.canvas ? new Promise(function (r) { o.canvas.toBlob(r, 'image/jpeg', .92); })
      : fetch(o.src).then(function (r) { if (!r.ok) throw 0; return r.blob(); });
    return got.then(function (b) {
      if (opt !== o) return;
      blob = b;
      if (!o.src && IN_APP) {             // data: address, because blob: pictures often can't be saved by holding
        var fr = new FileReader(); fr.onload = function () { img.src = fr.result; }; fr.readAsDataURL(b);
      } else { objUrl = URL.createObjectURL(b); if (!o.src) img.src = objUrl; }
      ready();
    }).catch(function () { if (opt === o) fallback(); });
  }

  window.StoryShare = { open: open, inApp: IN_APP };
})();
