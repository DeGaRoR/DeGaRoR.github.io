#!/usr/bin/env python3
# plane_layers.py - A PART AS ITS OWN PICTURE (HANDBOOK, Dec 2026)
#
# The builder's handbook slides a wing along the fuselage (01 Balance: "if you show the Cub in 3 positions, move the wing
# for real"). One picture per station costs a download each; a body and a part cost two, and every station is a
# translate. plane_shot.js makes the pair in one frame:
#   node flyDiy/tools/plane_shot.js --build cub.json --out d --views profile                (d/cub_profile.png)
#   node flyDiy/tools/plane_shot.js --build cub.json --out d --views profile --hide wing    (d/cub_profile_minus-wing.png)
# (--hide keeps the hidden layer in the framing, so the two stills share their frame), then this cuts them:
#   python3 flyDiy/tools/plane_layers.py d/cub_profile.png d/cub_profile_minus-wing.png --body body.webp --part wing.webp
#        [--box x0,y0,x1,y1]   the crop, the same for both (default: the aeroplane's box in the whole still, + 20 px)
#        [--bg r,g,b]          the studio backdrop (default: the still's corner pixel)
#        [--preview p.png]     body + part, and body + part slid 0.8 of a metre forward at --ppm, on a grey board
#        [--ppm 216]           pixels per metre of the crop (for the preview's slide)
# -> two transparent WebP (the backdrop keyed out: the plane is what is not connected to the frame's edge with the
#    backdrop's colour, its edge pixels un-mixed from it), and one line `PLANE_LAYERS {json}` with the crop and the sizes.
# The part is the DIFFERENCE between the stills, its largest connected piece only: the glossy skin reflects the part,
# and those reflections differ between the two stills too (a cowl, a gear leg) - they must stay on the body.
import argparse, json, os, sys
import numpy as np
from PIL import Image
try:
    from scipy import ndimage as nd
except ImportError:
    sys.exit('plane_layers.py needs scipy (pip install scipy)')

ap = argparse.ArgumentParser()
ap.add_argument('whole'); ap.add_argument('minus')
ap.add_argument('--body', required=True); ap.add_argument('--part', required=True)
ap.add_argument('--box'); ap.add_argument('--bg'); ap.add_argument('--preview'); ap.add_argument('--ppm', type=float, default=216)
ap.add_argument('--quality', type=int, default=84)
a = ap.parse_args()

W = Image.open(a.whole).convert('RGB'); M = Image.open(a.minus).convert('RGB')
if W.size != M.size: sys.exit('the two stills differ in size: ' + str(W.size) + ' vs ' + str(M.size))
bg = np.array([float(v) for v in a.bg.split(',')]) if a.bg else np.array(W.getpixel((2, 2)), float)
if a.box: box = tuple(int(v) for v in a.box.split(','))
else:
    d0 = np.abs(np.asarray(W, float) - bg).sum(2) > 14; ys, xs = np.where(d0)
    box = (max(0, xs.min() - 20), max(0, ys.min() - 20), min(W.width, xs.max() + 21), min(W.height, ys.max() + 21))
F = np.asarray(W.crop(box), float); B = np.asarray(M.crop(box), float)

def key(img):
    d = np.abs(img - bg).sum(2)
    lab, n = nd.label(d < 14)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    back = np.isin(lab, list(edge))
    al = np.ones(d.shape); al[back] = 0
    rim = (~back) & nd.binary_dilation(back)
    al[rim] = np.clip((d[rim] - 4) / 40, 0.15, 1)
    rgb = np.where(al[..., None] > 0.02, (img - bg * (1 - al[..., None])) / np.maximum(al[..., None], 0.02), 0).clip(0, 255)
    return rgb, al

rgbF, alF = key(F); rgbB, alB = key(B)
D = np.abs(F - B).sum(2)
core = nd.binary_opening(D > 45, iterations=2)
lab, n = nd.label(core)
if not n: sys.exit('the stills do not differ: was --hide given to the second run?')
sz = nd.sum(core, lab, range(1, n + 1)); core = lab == 1 + int(np.argmax(sz))
mask = (D > 10) & nd.binary_dilation(core, iterations=4)
alP = np.where(mask, alF, 0)
Image.fromarray(np.dstack([rgbB, alB * 255]).astype(np.uint8), 'RGBA').save(a.body, quality=a.quality, method=6)
Image.fromarray(np.dstack([rgbF, alP * 255]).astype(np.uint8), 'RGBA').save(a.part, quality=a.quality, method=6)
if a.preview:
    body, part = Image.open(a.body), Image.open(a.part); w, h = body.size
    out = Image.new('RGBA', (w, 2 * h), (60, 55, 50, 255))
    for i, dx in enumerate([0, -0.8 * a.ppm]): out.alpha_composite(body, (0, i * h)); out.alpha_composite(part, (int(dx), i * h))
    out.convert('RGB').save(a.preview)
print('PLANE_LAYERS ' + json.dumps({ 'box': box, 'bg': bg.tolist(), 'size': [box[2] - box[0], box[3] - box[1]],
    'bodyKB': os.path.getsize(a.body) // 1024, 'partKB': os.path.getsize(a.part) // 1024, 'pieces': int(n), 'kept': int(sz.max()) }))
