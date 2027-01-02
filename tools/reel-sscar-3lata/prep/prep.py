"""Przygotowanie zdjęć z postów: usunięcie wklejonych podpisów (LaMa), rozmycie tablic, wspólne ustawienie aut w hali,
dobudowanie góry i dołu, mapy głębi (Depth Anything V2 small). Wejście: FB/<numer zdjęcia>.jpg, MODEL/lama.onnx, MODEL/depth.onnx.
Uruchom:  python prep.py <katalog z img/ i model/> [część/liczba części] [numery zdjęć po przecinku]"""
import sys, glob, os
import numpy as np, cv2, onnxruntime as ort
from PIL import Image
base = sys.argv[1]; part, parts = map(int, (sys.argv[2] if len(sys.argv) > 2 else '0/1').split('/'))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'img')
so = ort.SessionOptions(); so.intra_op_num_threads = 4        # LaMa nie działa na DirectML, liczymy na CPU
lama = ort.InferenceSession(base + '/model/lama.onnx', so, providers=['CPUExecutionProvider'])
dep = ort.InferenceSession(base + '/model/depth.onnx', so, providers=['CPUExecutionProvider'])
CW, CH = 1400, 2200                          # płótno wspólne: kadr 1080×1920 + zapas 160/140 px na ruch kamery

def inpaint(im, mask, box):
    """im: RGB uint8, mask: bool, box: wycinek (x0,y0,x1,y1) z kontekstem."""
    x0, y0, x1, y1 = box; c = im[y0:y1, x0:x1]; m = mask[y0:y1, x0:x1].astype(np.uint8)
    a = cv2.resize(c, (512, 512), interpolation=cv2.INTER_AREA).astype(np.float32).transpose(2, 0, 1)[None] / 255
    k = (cv2.resize(m, (512, 512), interpolation=cv2.INTER_NEAREST) > 0).astype(np.float32)[None, None]
    o = lama.run(None, {'image': a, 'mask': k})[0][0].transpose(1, 2, 0); o = np.clip(o if o.max() > 2 else o * 255, 0, 255)
    o = cv2.resize(o, (x1 - x0, y1 - y0), interpolation=cv2.INTER_CUBIC)
    s = cv2.GaussianBlur(cv2.dilate(m, np.ones((5, 5))).astype(np.float32), (0, 0), 3)[..., None]
    o = np.clip(o + np.random.default_rng(1).normal(0, 2.2, c.shape), 0, 255)
    im[y0:y1, x0:x1] = (c * (1 - s) + o * s).astype(np.uint8)

def clean(im, boxes):
    h, w = im.shape[:2]
    for bx in boxes:                         # ułamki kadru
        x0, y0, x1, y1 = int(bx[0] * w), int(bx[1] * h), int(bx[2] * w), int(bx[3] * h)
        m = np.zeros((h, w), bool); m[y0:y1, x0:x1] = True; side = int(max(x1 - x0, y1 - y0) * 1.7); side = min(side, h, w)
        cx, cy = (x0 + x1) // 2, (y0 + y1) // 2; a = min(max(0, cx - side // 2), w - side); b = min(max(0, cy - side // 2), h - side)
        inpaint(im, m, (a, b, a + side, b + side))
    return im

def outpaint(canvas, have):
    """have: bool, gdzie jest zdjęcie; dobudowuje pasy u góry i u dołu."""
    seams = []; rows = np.where(have.any(1))[0]; top, bot = rows[0], rows[-1] + 1
    for (a, b, flip) in ((0, top, 0), (bot, CH, 1)):
        gap = b - a
        while gap > 0:                       # po ok. 260 px, żeby LaMa miała kontekst
            step = min(gap, 260)
            if not flip: y0, y1 = b - step, b; box = (0, y0, CW, min(CH, y1 + 700))
            else: y0, y1 = a, a + step; box = (0, max(0, y0 - 700), CW, y1)
            m = np.zeros((CH, CW), bool); m[y0:y1] = True; inpaint(canvas, m, box)
            if not flip: b -= step
            else: a += step
            gap -= step; seams.append(b if not flip else a)
    for y in seams:                          # LaMa zostawia jasną linię na krawędzi wycinka
        a, b = max(0, y - 9), min(CH - 1, y + 9); t = np.linspace(0, 1, b - a + 1)[:, None, None]
        u, d = canvas[max(0, a - 1)].astype(float), canvas[min(CH - 1, b + 1)].astype(float); u, d = (d, d) if a == 0 else (u, u) if b == CH - 1 else (u, d)
        canvas[a:b + 1] = np.clip(u * (1 - t) + d * t + np.random.default_rng(y).normal(0, 2, (b - a + 1, CW, 1)), 0, 255)
    return canvas

def depth(im):
    h, w = im.shape[:2]; s = 588 / min(h, w); H, W = int(round(h * s / 14)) * 14, int(round(w * s / 14)) * 14
    a = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    a = ((a - [.485, .456, .406]) / [.229, .224, .225]).astype(np.float32).transpose(2, 0, 1)[None]
    d = dep.run(None, {'pixel_values': a})[0][0]; lo, hi = np.percentile(d, [1, 99]); d = np.clip((d - lo) / (hi - lo), 0, 1)
    d = cv2.dilate(d.astype(np.float32), np.ones((5, 5))); d = cv2.GaussianBlur(d, (0, 0), 2.2)
    return (d * 255).astype(np.uint8)

CAP = [(.395, .76, .60, .955), (.52, .665, 1, .745), (.66, .75, .985, .93)]; LOGO = CAP[:1]
# 2024, bęben: poziome 3:2. id: (nazwa, podpisy, tablice, środek kadru y)
LAND = {'7996160': ('a1', [], [], .55), '2972512': ('a2', [], [], .45), '5174664': ('a3', LOGO + [(.745, .56, 1, .76)], [], .5), '1426278': ('a4', LOGO, [(.385, .44, .435, .485)], .5),
        '2382858': ('a5', [(.785, .76, .96, .955), (.575, .155, .91, .31)], [], .5), '2158636': ('a6', [], [], .55), '2562658': ('a7', LOGO, [(.378, .51, .442, .58)], .5), '3843694': ('a8', LOGO, [(.40, .53, .495, .582)], .5),
        '7924846': ('a9', [(.78, .76, .95, .955)], [], .5), '9396088': ('a10', LOGO, [(.30, .455, .405, .54)], .5), '4539540': ('a11', LOGO, [], .5), '1851098': ('a12', CAP, [], .5), '6497102': ('a13', LOGO, [], .5, (.135, 0, .875, .74))}
# 2025, auto w hali ustawione zawsze w tym samym miejscu: lewy i prawy bok, linia kół
HALL = {'0271690': ('b1', .295, .755, .665, CAP, [(.34, .495, .44, .565)]), '5547064': ('b2', .22, .78, .655, CAP, []), '5321112': ('b5', .325, .768, .59, CAP, []), '6090090': ('b6', .308, .723, .60, CAP, []),
        '9455342': ('b7', .30, .745, .61, CAP, [(.332, .462, .412, .53)]), '6596346': ('b9', .283, .712, .62, CAP, [(.34, .435, .45, .512)]), '7974432': ('b10', .30, .755, .615, CAP, [(.335, .515, .44, .58)]),
        '1491176': ('b12', .33, .785, .60, LOGO, [(.38, .49, .45, .56)])}
# kadry swobodne: najazd albo przejazd po zdjęciu
FREE = {'7321042': ('b3', LOGO, []), '3585222': ('b4', [(.055, .76, .215, .955)], []), '1058322': ('b8', CAP + [(.835, .52, .955, .71)], []), '0649466': ('b11', [(.81, .80, .965, .965)], []),
        '3867618': ('c0', [(.06, .76, .22, .96)], []), '1259954': ('c1', LOGO + [(.775, .52, .98, .88)], [(.28, .485, .425, .555)]), '1922422': ('c2', CAP, [(.24, .48, .37, .56)]), '6223772': ('c3', [], []),
        '9592512': ('c4', [(.795, .055, .96, .245), (.79, .52, 1, .71)], []), '6473662': ('c6', [], []), '3124176': ('c7', LOGO, []), '7548440': ('c5', [(.40, .755, .595, .945)], [])}
CARW, GX, GY = 930, 700, 1270
def load(k): return np.array(Image.open(glob.glob(f'{base}/img/*{k}164552.jpg')[0]).convert('RGB'))
def plates(im, boxes):
    h, w = im.shape[:2]
    for x0, y0, x1, y1 in boxes:
        m = np.zeros((h, w), np.float32); m[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)] = 1; m = cv2.GaussianBlur(m, (0, 0), w / 400)[..., None]
        im = (im * (1 - m) + cv2.GaussianBlur(im, (0, 0), w / 110) * m).astype(np.uint8)
    return im
def save(name, im, d=True):
    Image.fromarray(im).save(f'{OUT}/{name}.jpg', quality=94, subsampling=0)
    if d: Image.fromarray(depth(im)).save(f'{OUT}/{name}_d.png')
    print(name, im.shape[1], im.shape[0], flush=True)
only = sys.argv[3].split(',') if len(sys.argv) > 3 else None
jobs = [('L', k) for k in LAND] + [('H', k) for k in HALL] + [('F', k) for k in FREE]
for typ, k in [j for j in jobs if not only or j[1] in only][part::parts]:
    im = load(k)
    if typ == 'L':
        n, caps, pl, cy, *cut = LAND[k]; im = plates(clean(im, caps), pl); h, w = im.shape[:2]
        if cut: im = im[int(cut[0][1] * h):int(cut[0][3] * h), int(cut[0][0] * w):int(cut[0][2] * w)]; h, w = im.shape[:2]
        ch = min(h, int(w / 1.5)); y = int(min(max(0, cy * h - ch / 2), h - ch)); c = im[y:y + ch]
        save(n, np.array(Image.fromarray(c).resize((1680, 1120), Image.LANCZOS)), False)
    elif typ == 'H':
        n, x0, x1, gy, caps, pl = HALL[k]; im = plates(clean(im, caps), pl); h, w = im.shape[:2]
        s = CARW / ((x1 - x0) * w); M = np.float32([[s, 0, GX - (x0 + x1) / 2 * w * s], [0, s, GY - gy * h * s]])
        c = cv2.warpAffine(im, M, (CW, CH), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE); have = cv2.warpAffine(np.ones((h, w), np.uint8), M, (CW, CH), flags=cv2.INTER_NEAREST) > 0
        r = np.where(have.any(1))[0]; have[:r[0] + 14] = False; have[r[-1] - 13:] = False; save(n, outpaint(c, have))
    else: n, caps, pl = FREE[k]; save(n, plates(clean(im, caps), pl))
