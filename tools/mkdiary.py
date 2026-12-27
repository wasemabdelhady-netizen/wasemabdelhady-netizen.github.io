#!/usr/bin/env python3
"""Builds the assets of /diary/ (diary/a/): fonts and the empty chair from the «امتى ترجعلي» clip.
usage: mkdiary.py <repo> <fonts dir: kufi700.ttf ruqaa.ttf courier.ttf cairo-var.ttf> <cut_chair3.png>
needs: fonttools brotli opencv-python-headless numpy pillow"""
import sys, copy, cv2, numpy as np
from PIL import Image
from fontTools.ttLib import TTFont
from fontTools import subset
repo, fonts, chair = sys.argv[1:4]; OUT = repo + '/diary/a/'

# ---- fonts (all SIL OFL) ----
AR = list(range(0x600, 0x700)) + list(range(0x20, 0x7f)) + [0xa0, 0xab, 0xbb, 0xb7, 0x200c, 0x200d, 0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2026]
def save(f, name, chars):
    o = subset.Options(); o.layout_features = ['*']; o.hinting = False
    s = subset.Subsetter(o); s.populate(unicodes=chars); s.subset(f); f.flavor = 'woff2'; f.save(OUT + name)
f = TTFont(fonts + '/kufi700.ttf'); g = f['glyf']
# Reem Kufi's final heh has a tall split stroke that reads as ة: use the font's own plain heh (its ە) instead
for dst, src in (('heh-ar.fina', 'heh-ar.fina.1'), ('heh-ar.isol', 'ae-ar.isol')):
    g[dst] = copy.deepcopy(g[src]); f['hmtx'][dst] = f['hmtx'][src]
for r in f['name'].names:
    if r.nameID in (1, 3, 4, 6, 16): r.string = 'DiaryKufi' if r.nameID == 6 else 'Diary Kufi'
save(f, 'diary-kufi.woff2', AR)
save(TTFont(fonts + '/ruqaa.ttf'), 'diary-ruqaa.woff2', AR)
save(TTFont(fonts + '/courier.ttf'), 'diary-type.woff2', range(0x20, 0x7f))
from fontTools.varLib import instancer
save(instancer.instantiateVariableFont(TTFont(fonts + '/cairo-var.ttf'), {'slnt': 0, 'wght': (400, 700)}), 'diary-ui.woff2', AR)

# ---- the empty chair, right part of the frame only ----
a = cv2.imread(chair, cv2.IMREAD_UNCHANGED)[560:1152, 1380:2010]
al = cv2.GaussianBlur(cv2.erode(a[..., 3], np.ones((5, 5), np.uint8)), (5, 5), 0)
gray = cv2.cvtColor(cv2.bilateralFilter(a[..., :3], 0, 18, 7), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
gray = (np.clip((gray - .03) / .86, 0, 1) * 255).astype(np.uint8)
Image.fromarray(np.dstack([gray] * 3 + [al])).save(OUT + 'chair.webp', quality=82, method=6)
# ink drawing of the same chair, for the paper page
up = cv2.resize(gray, None, fx=1.6, fy=1.6, interpolation=cv2.INTER_CUBIC); ua = cv2.resize(al, None, fx=1.6, fy=1.6, interpolation=cv2.INTER_CUBIC)
e = np.maximum(cv2.Canny(cv2.GaussianBlur(up, (9, 9), 0), 22, 60) & cv2.erode(ua, np.ones((9, 9), np.uint8)), cv2.Canny((ua > 128).astype(np.uint8) * 255, 50, 150))
n, lab, st, _ = cv2.connectedComponentsWithStats(e, connectivity=8)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] < 55: e[lab == i] = 0      # wood grain specks
e[:4] = 0; e[-6:] = 0
e = cv2.GaussianBlur(cv2.dilate(e, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (4, 4))), (0, 0), .9)
Image.fromarray(np.dstack([np.full_like(e, 15)] * 3 + [np.clip(e.astype(int) * 1.15, 0, 255).astype(np.uint8)])).save(OUT + 'chair-ink.webp', quality=70, method=6)
