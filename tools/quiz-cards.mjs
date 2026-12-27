// Story cards (1080×1920) and link previews (1200×630) for the quiz, one per result.
// Run from the repo root after tools/mkquiz.py:  node tools/quiz-cards.mjs   (CHROME=path if needed)
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
const { songs } = JSON.parse(readFileSync('tools/quiz-data.json', 'utf8'));
const b64 = f => `data:image/${f.endsWith('svg') ? 'svg+xml' : f.endsWith('webp') ? 'webp' : 'jpeg'};base64,` + readFileSync(f).toString('base64');
const FONTS = '<link href="https://fonts.googleapis.com/css2?family=Amiri:wght@700&family=Cairo:wght@600;700;900&family=Reem+Kufi:wght@500;700&family=Syne:wght@700&display=block" rel="stylesheet">';
// lettering and light per song; a song without an entry gets the default look
const LOOK = {
  'ana-leh': { font: "700 92px/1.5 Amiri", light: 'repeating-linear-gradient(-28deg,transparent 0 150px,rgba(255,204,140,.07) 180px 250px,transparent 280px 310px),radial-gradient(70% 40% at 50% 78%,rgba(176,112,52,.45),transparent)' },
  'ba2olak-eh': { font: "900 74px/1.5 Cairo", light: 'radial-gradient(80% 40% at 50% 76%,rgba(43,86,160,.55),transparent)' },
  'mesh-le3ba': { font: "900 74px/1.5 Cairo", light: 'radial-gradient(60% 34% at 12% 72%,rgba(4,160,178,.5),transparent),radial-gradient(60% 34% at 95% 92%,rgba(4,137,154,.55),transparent)' },
  'enta-el-habib': { font: "500 80px/1.5 'Reem Kufi'", light: 'radial-gradient(90% 40% at 50% 74%,rgba(150,155,160,.32),transparent)' },
};
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const shot = async (w, h, html, path) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, ignoreHTTPSErrors: true });
  await p.setContent(`<!doctype html><html><head>${FONTS}<style>*{margin:0;box-sizing:border-box}html{overflow:hidden}p,h1{direction:rtl}body{width:${w}px;height:${h}px;position:relative;overflow:hidden;color:#f5efe6;text-align:center;background:#0a0a0a;font-family:Cairo}</style></head><body>${html}</body></html>`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path, type: 'jpeg', quality: 90 });
  await p.close(); console.log('wrote', path);
};
for (const [slug, s] of Object.entries(songs)) {
  const L = LOOK[slug] || { font: "900 74px/1.5 Cairo", light: `radial-gradient(80% 40% at 50% 76%,${s.amb}88,transparent)` };
  const cover = b64(`covers/${slug}.jpg`);
  await shot(1080, 1920, `<style>
    body{background:${s.bg}}
    .blur{position:absolute;inset:-120px;background:url(${cover}) center/cover;filter:blur(70px);opacity:.55}
    .light{position:absolute;inset:0;background:${L.light},linear-gradient(transparent 55%,${s.bg})}
    .cover{position:absolute;left:0;top:290px;width:1080px;height:1080px;-webkit-mask-image:linear-gradient(transparent,#000 9%,#000 78%,transparent)}
    .k{position:absolute;top:196px;width:100%;font-weight:700;font-size:50px;line-height:1.5}
    .l{position:absolute;top:1306px;left:80px;right:80px;height:270px;display:grid;place-items:center;font:${L.font};text-wrap:balance;text-shadow:0 4px 30px ${s.bg}}
    .n{position:absolute;top:1604px;width:100%;font-weight:700;font-size:38px;color:${s.acc}}
    .q{position:absolute;top:1690px;width:100%;font:700 28px/1.5 Syne;letter-spacing:.02em;direction:ltr;opacity:.8}
    </style><div class="blur"></div><div class="light"></div><img class="cover" src="${cover}"><p class="k">أنا طلعت</p>
    <p class="l"><span>${s.line.replace('. ', '.<br>')}</span></p><p class="n">وسيم عبد الهادي</p><p class="q">wasemabdelhady.com/quiz</p>`, `quiz/cards/${slug}.jpg`);
  await shot(1200, 630, `<style>body{background:${s.bg}}
    img{position:absolute;left:0;top:0;height:630px;-webkit-mask-image:linear-gradient(to right,#000 93%,transparent)}
    div{position:absolute;right:56px;top:0;width:500px;height:630px;display:flex;flex-direction:column;justify-content:center;text-align:right}
    p{font-size:32px;font-weight:600;opacity:.85}h1{font:700 74px/1.35 'Reem Kufi'}</style>
    <img src="${cover}"><div><p>أنا طلعت «${s.ar}»</p><h1>إنت أنهي أغنية؟</h1></div>`, `quiz/cards/og-${slug}.jpg`);
}
await shot(1200, 630, `<style>.s{display:flex;gap:5px;height:630px;-webkit-mask-image:linear-gradient(#000 50%,transparent 94%)}.s i{flex:1;background-size:cover;background-position:50% 26%}
  h1{position:absolute;bottom:26px;width:100%;font:700 116px/1.3 'Reem Kufi'}</style><div class="s">${Object.keys(songs).map(k => `<i style="background-image:url(${b64(`quiz/img/${k}.webp`)})"></i>`).join('')}</div><h1>إنت أنهي أغنية؟</h1>`, 'quiz/cards/og-quiz.jpg');
await b.close();
