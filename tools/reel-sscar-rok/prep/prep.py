"""Przygotowanie zdjęć z postów: usunięcie podpisów (LaMa), wspólne ustawienie aut w hali, dobudowanie góry i dołu,
mapy głębi (Depth Anything V2 small). Wejście: FB/*.jpg, modele: MODEL/lama.onnx, MODEL/depth.onnx.
Uruchom:  python prep.py <katalog z fb/ i model/>"""
import sys, glob, os, json
import numpy as np, cv2, onnxruntime as ort
from PIL import Image
base = sys.argv[1]; only = set(map(int, sys.argv[2].split(','))) if len(sys.argv) > 2 else None   # -1: same miniatury
fs = sorted(glob.glob(base + '/fb/*.jpg')); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'img')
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

CAP = [(.395, .765, .60, .955), (.52, .665, 1, .735), (.66, .75, .985, .93)]     # znaczek SKP, nazwa z linią, dane
# hala: lewy i prawy bok auta, linia kół (ułamki zdjęcia); podpisy
HALL = {0: (.319, .744, .674, CAP), 1: (.336, .719, .647, CAP), 2: (.328, .756, .651, CAP), 9: (.261, .7625, .656, CAP), 14: (.297, .695, .656, CAP),
        16: (.32, .797, .605, CAP), 17: (.34, .716, .565, CAP[1:]), 19: (.32, .70, .635, []), 22: (.3625, .722, .593, []), 24: (.255, .80, .65, []),
        25: (.32, .723, .629, []), 30: (.344, .69, .67, []), 38: (.29, .68, .652, []), 39: (.269, .692, .629, []), 44: (.227, .755, .615, []),
        12: (.22, .81, .635, CAP), 36: (.18, .81, .735, [(.79, .75, .97, .955)]), 45: (.16, .77, .64, []), 35: (.23, .74, .635, []), 28: (.17, .582, .83, []),
        21: (.13, .78, .70, []), 42: (.23, .78, .74, [])}   # poza halą, to samo ustawienie
CARW, GX, GY = 930, 700, 1270                # szerokość auta i punkt podparcia na płótnie (kadr zaczyna się w 160,140)
BADGE = [(.34, .765, .67, .965)]
FREE = {4: BADGE, 5: BADGE, 6: BADGE, 7: BADGE, 13: [(.09, .02, .41, .235)], 23: [], 43: [], 41: [], 40: [], 31: [], 32: [], 27: [],
        11: [], 47: [], 46: [], 48: [], 26: [], 29: [], 8: [(.41, .76, .60, .97)], 18: []}

# tablice do rozmycia (wielokąty na płótnie)
PLATE = {12: [(330, 1106), (495, 1106), (495, 1155), (330, 1155)], 36: [(296, 1200), (406, 1205), (406, 1244), (296, 1238)], 14: [(324, 1102), (508, 1106), (508, 1171), (324, 1165)],
         1: [(367, 1071), (574, 1075), (574, 1138), (367, 1128)], 28: [(455, 1030), (698, 1112), (698, 1218), (455, 1136)]}
def blur(im, poly):
    m = np.zeros(im.shape[:2], np.float32); cv2.fillPoly(m, [np.int32(poly)], 1); m = cv2.GaussianBlur(m, (0, 0), 3)[..., None]
    return (im * (1 - m) + cv2.GaussianBlur(im, (0, 0), 13) * m).astype(np.uint8)

def save(name, im):
    Image.fromarray(im).save(f'{OUT}/{name}.jpg', quality=94, subsampling=0); Image.fromarray(depth(im)).save(f'{OUT}/{name}_d.png'); print(name, im.shape[1], im.shape[0], flush=True)

for i, (x0, x1, gy, caps) in HALL.items():
    if only and i not in only: continue
    im = np.array(Image.open(fs[i]).convert('RGB')); im = clean(im, caps); h, w = im.shape[:2]
    s = CARW / ((x1 - x0) * w); M = np.float32([[s, 0, GX - (x0 + x1) / 2 * w * s], [0, s, GY - gy * h * s]])
    c = cv2.warpAffine(im, M, (CW, CH), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
    if s > 1.2: c = np.clip(c.astype(np.float32) * 1.45 - cv2.GaussianBlur(c, (0, 0), 1.6).astype(np.float32) * .45, 0, 255).astype(np.uint8)
    have = cv2.warpAffine(np.ones((h, w), np.uint8), M, (CW, CH), flags=cv2.INTER_NEAREST) > 0
    r = np.where(have.any(1))[0]; have[:r[0] + 14] = False; have[r[-1] - 13:] = False   # bez skrajnych wierszy: zostawiają szew
    c = outpaint(c, have); save(f'h{i}', blur(c, PLATE[i]) if i in PLATE else c)
for i, caps in FREE.items():
    if only and i not in only: continue
    im = np.array(Image.open(fs[i]).convert('RGB')); save(f'p{i}', clean(im, caps))
if not only or -1 in only:
    skip = {3, 10, 15, 20, 33, 34}; k = 0       # zrzuty ekranu i grafiki
    for i, f in enumerate(fs):
        if i in skip: continue
        im = Image.open(f).convert('RGB'); w, h = im.size; a = 4 / 5; cw, ch = (int(h * a), h) if w / h > a else (w, int(w / a))
        cx = int((HALL[i][0] + HALL[i][1]) / 2 * w) if i in HALL else w // 2; x = min(max(0, cx - cw // 2), w - cw); y = (h - ch) // 2
        im.crop((x, y, x + cw, y + ch)).resize((512, 640), Image.LANCZOS).save(f'{OUT}/t{k}.jpg', quality=90); k += 1
    print('miniatury', k)
