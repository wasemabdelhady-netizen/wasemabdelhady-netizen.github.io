"""Generate the quiz «إنت أنهي أغنية؟»: /quiz/ plus one invite page per result (/quiz/<slug>/, own share image).

  python3 tools/mkquiz.py . tools/sprite.html      then      node tools/quiz-cards.mjs   (story cards + share images)

Song names and links come from SONGS in mksongs.py. Everything else about a result lives in RESULTS below.
ADDING A SONG: 1) add it to RESULTS  2) add ONE answer for it to each question  3) add quiz/img/<slug>.webp
(400×900 portrait slice of the cover, face centred, no lettering)  4) run both commands. The checks below stop the
build if a question misses a song, and print how often each song wins over every possible set of answers.
"""
import ast, html, itertools, json, os, sys
from collections import Counter

ROOT = sys.argv[1]
SPRITE = open(sys.argv[2]).read()
SITE = 'https://wasemabdelhady.com'
src = ast.parse(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mksongs.py')).read())
def value(n):  # SONGS is written with dict(...) calls
    if isinstance(n, ast.Call): return {k.arg: value(k.value) for k in n.keywords}
    if isinstance(n, ast.List): return [value(x) for x in n.elts]
    return ast.literal_eval(n)
SONGS = {s['slug']: s for s in next(value(n.value) for n in src.body
         if isinstance(n, ast.Assign) and getattr(n.targets[0], 'id', '') == 'SONGS')}

# Written in the first person on purpose: it is the visitor's own card, and it reads right for men and women.
RESULTS = {
  'mesh-le3ba':    dict(bg='#03262c', line='بهزّر في كل حاجة، إلا إن حد يلعب بيا.',
                        more='عندي رد جاهز لكل موقف، وخطة بديلة لو الرد ما نفعش. واللي فاكر إنه بيكسبني، بسيبه فاكر.'),
  'ana-leh':       dict(bg='#1a0f06', line='بقع الأول، وبسأل ليه بعدين.',
                        more='عندي أسباب كتير تخليني أعقل، وبنساها كلها أول ما الباب يخبّط.'),
  'ba2olak-eh':    dict(bg='#050a1c', line='بسكت كتير. ولما بتكلم، بتبقى آخر مرة.',
                        more='بستنى أكتر من اللازم، وبعرف الحقيقة من العين قبل الكلام. بس لما بكتفي، بكتفي.'),
  'enta-el-habib': dict(bg='#17181a', line='قفلت الباب من زمان، والذكريات جوّه معايا.',
                        more='بسامح بصعوبة، وبنسى بصعوبة أكتر. و«تسلم إيدك» مني ممكن تكون آخر كلمة.'),
}

# scene: the small drawing above the question (see quiz.css)
QUESTIONS = [
  dict(scene='typing', q='خمس دقايق «بيكتب الآن…» وفي الآخر وصلت: «تمام».', a={
    'ana-leh': '«تمام» منه ليها طعم تاني.',
    'ba2olak-eh': 'يبقى تمام. وقفلت الموبايل.',
    'mesh-le3ba': 'خمس دقايق في أربع حروف؟ مجهود يتقدّر.',
    'enta-el-habib': 'هفتح الشات من الأول، وأشوف اتغيّر من إمتى.'}),
  dict(scene='battery', q='الموبايل فاضل فيه اتنين في المية، ومفيش شاحن.', a={
    'ana-leh': 'مكالمة واحدة، ومعروف لمين.',
    'ba2olak-eh': 'يقفل. محتاجين نرتاح إحنا الاتنين.',
    'mesh-le3ba': 'أحسن عذر جالي من زمان.',
    'enta-el-habib': 'أبص على الصور القديمة بسرعة قبل ما يفصل.'}),
  dict(scene='friends', q='كل صحابي قالوا لي: بلاش.', a={
    'ana-leh': 'عندهم حق. بس هم ما شافوهوش وهو بيضحك.',
    'ba2olak-eh': 'سمعت كلامهم. متأخر شوية، بس سمعته.',
    'mesh-le3ba': 'قلت لهم: عندي خطة. وما كانش فيه خطة.',
    'enta-el-habib': 'كانوا صح، ومحدش فيهم قال «قلنا لك». وده كان أصعب.'}),
  dict(scene='cafe', q='دخلت كافيه، ولقيته قاعد هناك بالصدفة.', a={
    'ana-leh': 'ده بقى أحلى كافيه في البلد.',
    'ba2olak-eh': 'سلام عادي، وكمّلت طريقي.',
    'mesh-le3ba': 'أغيّر السكة. ولو لزم الأمر، نضارة وشنب.',
    'enta-el-habib': 'قهوتي بردت، وما خدتش بالي.'}),
  dict(scene='lock', q='رسالة الساعة 2 بالليل، من حد اختفى ست شهور.', a={
    'ana-leh': 'رديت قبل ما الشاشة تطفي.',
    'ba2olak-eh': 'قريتها، وكمّلت نوم.',
    'mesh-le3ba': '«مين معايا؟» والرقم متسجل.',
    'enta-el-habib': 'ما رديتش. بس ما نمتش.'}),
  dict(scene='changed', q='رجع، وقال لي: «أنا اتغيّرت».', a={
    'ana-leh': 'صدّقته من عند «أنا».',
    'ba2olak-eh': 'وأنا كمان.',
    'mesh-le3ba': 'مبروك. نجرّبه على حد تاني الأول.',
    'enta-el-habib': 'كان نفسي أسمعها من سنة.'}),
]

# --- checks: every song has exactly one answer per question, and every result is equally reachable ---
for q in QUESTIONS:
    assert set(q['a']) == set(RESULTS), f'answers do not match the songs in: {q["q"]}'
def winner(picks):  # same rule as quiz.js: most answers; a tie goes to the song picked latest
    n = Counter(picks); top = max(n.values())
    return next(p for p in reversed(picks) if n[p] == top)
wins = Counter(winner(p) for p in itertools.product(RESULTS, repeat=len(QUESTIONS)))
print('share of each result over all', len(RESULTS) ** len(QUESTIONS), 'answer sets:',
      {k: f'{100 * v / sum(wins.values()):.1f}%' for k, v in wins.items()})
assert len(set(wins.values())) == 1

e = html.escape
def links(s):
    L = [('spotify', 'Spotify', s['spotify']), ('apple', 'Apple Music', s['apple']), ('anghami', 'Anghami', s['anghami']),
         ('youtube', 'YouTube', s['yt'] and f'https://www.youtube.com/watch?v={s["yt"]}')]
    return [l for l in L if l[2]]

DATA = dict(
  songs={k: dict(ar=SONGS[k]['ar'], en=SONGS[k]['en'], acc=SONGS[k]['acc'], amb=SONGS[k]['amb'], links=links(SONGS[k]), **r) for k, r in RESULTS.items()},
  questions=[dict(scene=q['scene'], q=q['q'], a=list(q['a'].items())) for q in QUESTIONS])
json.dump(DATA, open(os.path.join(ROOT, 'tools', 'quiz-data.json'), 'w'), ensure_ascii=False, indent=1)

def page(slug=None):
    url = f'{SITE}/quiz/' + (f'{slug}/' if slug else '')
    if slug:
        og_t = f'طلعت «{SONGS[slug]["ar"]}». إنت أنهي أغنية؟'
        og_d = RESULTS[slug]['line']
        lead = f'اللينك ده جالك من حد طلع «{SONGS[slug]["ar"]}». دورك.'
    else:
        og_t = 'إنت أنهي أغنية؟ — وسيم عبد الهادي'
        og_d = 'ست مواقف، وفي الآخر أغنية شبهك.'
        lead = 'ست مواقف غالبا عدّت عليك. اختار أول رد ييجي في بالك.'
    strips = '\n'.join(f'      <i data-s="{k}" style="background-image:url(/quiz/img/{k}.webp)"></i>' for k in RESULTS)
    return f'''<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>{e(og_t)}</title>
<meta name="description" content="{e(og_d)}">
<link rel="canonical" href="{SITE}/quiz/">
<meta name="theme-color" content="#0a0a0a">
<link rel="icon" type="image/png" sizes="32x32" href="/icon-32.png?v=2">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2">
<meta property="og:type" content="website">
<meta property="og:title" content="{e(og_t)}">
<meta property="og:description" content="{e(og_d)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/quiz/cards/og-{slug or 'quiz'}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Amiri:wght@700&family=Cairo:wght@400;600;700;900&family=Reem+Kufi:wght@500;700&family=Syne:wght@700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/quiz/quiz.css">
</head>
<body data-screen="intro"{f' data-from="{slug}"' if slug else ''}>
{SPRITE}
  <header class="top"><a href="/"><img src="/icon-192.png" alt="" width="28" height="28">وسيم عبد الهادي</a></header>

  <main>
    <div class="strips" aria-hidden="true">
{strips}
    </div>

    <section class="intro">
      <h1>إنت أنهي أغنية؟</h1>
      <p>{e(lead)}</p>
      <button class="btn btn--main" type="button" id="start">يلا نشوف</button>
    </section>

    <section class="ask" hidden>
      <div class="ask__top"><button class="back" type="button" aria-label="السؤال اللي فات"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><ol class="ticks" role="img"></ol></div>
      <div class="scene" aria-hidden="true"></div>
      <h2 tabindex="-1"></h2>
      <div class="answers"></div>
    </section>

    <section class="result" hidden>
      <div class="result__cover"><img alt="" width="900" height="900"></div>
      <div class="result__text">
        <p class="result__kicker">أنا طلعت</p>
        <h2 tabindex="-1"></h2>
        <p class="result__line"></p>
        <p class="result__more"></p>
        <div class="acts">
          <button class="btn btn--main" type="button" id="play"><svg aria-hidden="true"><use href="#i-play"/></svg><span>اسمع أغنيتك</span></button>
          <button class="btn" type="button" id="card">كارت الستوري</button>
        </div>
        <nav class="links" aria-label="الأغنية كاملة"></nav>
        <p class="result__second"></p>
        <div class="foot"><button type="button" id="send">ابعت الاختبار لحد</button><button type="button" id="again">جاوب من الأول</button></div>
        <p class="note" role="status"></p>
      </div>
    </section>
  </main>

  <script id="quiz-data" type="application/json">{json.dumps(DATA, ensure_ascii=False).replace('</', '<\\/')}</script>
  <script src="/assets/story-share.js" defer></script>
  <script src="/quiz/quiz.js" defer></script>
  <script src="/assets/track.js" defer></script>
  <!-- Cloudflare Web Analytics (visitor counts, no cookies) --><script defer src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{{"token": "b26b5bf0eb62472c987c27890a42bb25"}}'></script>
</body>
</html>
'''

for k in [None, *RESULTS]:
    d = os.path.join(ROOT, 'quiz', k or ''); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w').write(page(k)); print('wrote', d)
