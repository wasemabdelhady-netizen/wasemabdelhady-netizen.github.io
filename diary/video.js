// Turns a diary page into an .mp4 on the visitor's own phone (WebCodecs H.264 + a minimal MP4 writer). Nothing is uploaded.
(function () {
  var FPS = 30, SIZES = [[1080, 1920, 7e6], [720, 1280, 4e6]], CODECS = ['avc1.42e028', 'avc1.4d0028', 'avc1.640028'];

  function u32(n) { return [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]; }
  function u16(n) { return [n >>> 8 & 255, n & 255]; }
  function str(s) { return s.split('').map(function (c) { return c.charCodeAt(0); }); }
  function zeros(n) { return new Array(n).fill(0); }
  function join(list) {
    var n = 0; list.forEach(function (a) { n += a.length; });
    var o = new Uint8Array(n), p = 0; list.forEach(function (a) { o.set(a, p); p += a.length; }); return o;
  }
  function box(type) {
    var body = join([].slice.call(arguments, 1)); return join([u32(body.length + 8), str(type), body]);
  }
  var MATRIX = [].concat(u32(0x10000), zeros(12), u32(0x10000), zeros(12), u32(0x40000000));

  function mp4(chunks, avcC, w, h) {                       // one H.264 track, no B-frames, constant frame rate
    var n = chunks.length, STEP = 1000, scale = FPS * STEP, dur = n * STEP;
    var ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41'));
    function moov(offset) {
      var keys = []; chunks.forEach(function (c, i) { if (c.key) keys.push(i + 1); });
      var avc1 = box('avc1', zeros(6), u16(1), zeros(16), u16(w), u16(h), u32(0x480000), u32(0x480000), zeros(4), u16(1), zeros(32), u16(24), [255, 255], box('avcC', avcC));
      var stbl = box('stbl', box('stsd', u32(0), u32(1), avc1), box('stts', u32(0), u32(1), u32(n), u32(STEP)),
        box('stss', u32(0), u32(keys.length), join(keys.map(u32))), box('stsc', u32(0), u32(1), u32(1), u32(n), u32(1)),
        box('stsz', u32(0), u32(0), u32(n), join(chunks.map(function (c) { return u32(c.data.length); }))), box('stco', u32(0), u32(1), u32(offset)));
      var minf = box('minf', box('vmhd', u32(1), zeros(8)), box('dinf', box('dref', u32(0), u32(1), box('url ', u32(1)))), stbl);
      var mdia = box('mdia', box('mdhd', u32(0), zeros(8), u32(scale), u32(dur), u16(0x55c4), u16(0)), box('hdlr', u32(0), u32(0), str('vide'), zeros(12), str('video'), [0]), minf);
      var trak = box('trak', box('tkhd', u32(3), zeros(8), u32(1), u32(0), u32(dur), zeros(8), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(w * 65536), u32(h * 65536)), mdia);
      return box('moov', box('mvhd', u32(0), zeros(8), u32(scale), u32(dur), u32(0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(2)), trak);
    }
    var len = moov(0).length, data = join(chunks.map(function (c) { return c.data; }));
    return new Blob([ftyp, moov(ftyp.length + len + 8), new Uint8Array(u32(data.length + 8).concat(str('mdat'))), data], { type: 'video/mp4' });
  }

  var found = null;
  function supported() {                                   // → {w, h, bitrate, codec} or null
    if (found) return found;
    if (!window.VideoEncoder || !window.VideoFrame) return found = Promise.resolve(null);
    var tries = []; SIZES.forEach(function (s) { CODECS.forEach(function (c) { tries.push({ codec: c, width: s[0], height: s[1], bitrate: s[2], framerate: FPS, avc: { format: 'avc' } }); }); });
    return found = tries.reduce(function (p, cfg) {
      return p.then(function (ok) { return ok || VideoEncoder.isConfigSupported(cfg).then(function (r) { return r.supported ? cfg : null; }).catch(function () { return null; }); });
    }, Promise.resolve(null));
  }

  function record(page, progress, signal) {
    return supported().then(function (cfg) {
      if (!cfg) throw new Error('no encoder');
      var c = document.createElement('canvas'); c.width = page.W; c.height = page.H; var x = c.getContext('2d');
      var s = c; if (cfg.width !== page.W) { s = document.createElement('canvas'); s.width = cfg.width; s.height = cfg.height; }
      var chunks = [], avcC = null, fail = null, n = Math.round(page.total * FPS);
      var enc = new VideoEncoder({
        output: function (ch, meta) {
          if (meta && meta.decoderConfig && meta.decoderConfig.description) { var d = meta.decoderConfig.description; avcC = avcC || (d.buffer ? new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)) : new Uint8Array(d.slice(0))); }
          var b = new Uint8Array(ch.byteLength); ch.copyTo(b); chunks.push({ data: b, key: ch.type === 'key', ts: ch.timestamp });
        },
        error: function (e) { fail = e; }
      });
      enc.configure(cfg);
      return new Promise(function (ok, no) {
        var i = 0;
        (function next() {
          try {
            if (fail) throw fail;
            if (signal && signal.cancelled) { enc.close(); return no(new Error('cancelled')); }
            if (i === n) return enc.flush().then(function () {
              enc.close(); if (fail || !avcC) throw fail || new Error('no avcC');
              for (var k = 1; k < chunks.length; k++) if (chunks[k].ts < chunks[k - 1].ts) throw new Error('reordered frames');
              ok(mp4(chunks, avcC, cfg.width, cfg.height));
            }).catch(no);
            if (enc.encodeQueueSize > 3) return setTimeout(next, 8);
            page.draw(x, i / FPS); if (s !== c) s.getContext('2d').drawImage(c, 0, 0, s.width, s.height);
            var f = new VideoFrame(s, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
            enc.encode(f, { keyFrame: i % 60 === 0 }); f.close(); i++;
            if (progress) progress(i / n);
            setTimeout(next, 0);
          } catch (e) { try { enc.close(); } catch (_) {} no(e); }
        })();
      });
    });
  }
  window.DiaryVideo = { supported: supported, record: record };
})();
