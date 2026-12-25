#!/usr/bin/env python3
"""grass_wide.py - THE WIDE GRASS CARD'S PICTURE (GRASS-TRIO, 15 Dec 2026). The user, of the stretched tuft: "the wider grass looks odd. What I
thought was more like not stretching the image, but having another clump duplicated next to the original one in a single image, not stretching them".

Composes media/tex/trees/grass_patches_grass1_wide<N>.<hash>.png (2048 x 1024: four strips, two rows of two) from the five clumps of the shipped
picture (grass_patches_grass1_base, CC-BY DJMaesen): each clump whole, at the proportions and the size today's cards show it, some mirrored, a few
per cent taller or shorter, their fans overlapping. Nothing is stretched, recoloured or redrawn. cover_ring.js wideTufts holds the strips' boxes.

  python tools/grass_wide.py 3 [out_dir]     three clumps a strip
  python tools/grass_wide.py 7 [out_dir]     the same three, and four more standing behind them at the half pitch
"""
import hashlib
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, '..', 'media', 'tex', 'trees')
SRC = os.path.join(TEX, 'grass_patches_grass1_base.11a17e1a.png')
# box in the source (x0, y0, x1, y1), the root's x, the size today's cards give it against their mean (the cards' units per uv)
CL = {'A': ((100, 46, 350, 545), 175, 0.86), 'B': ((354, 46, 602, 466), 473, 1.09), 'C': ((520, 162, 978, 658), 772, 1.02),
      'D': ((108, 674, 452, 980), 245, 1.0), 'E': ((452, 674, 752, 1012), 583, 1.0)}
W, H, SW, SH = 2048, 1024, 1000, 496      # the picture; a strip's box
STRIPS = [(12, 8), (1036, 8), (12, 520), (1036, 520)]   # top-left corners; the roots are at a strip's TOP (as in the source: glTF's uv)
# front: one clump a third of the strip; back (the fuller picture): four at the half pitch. name, mirrored, size, centre (share of the strip)
FRONT = [[('A', 0, 1.00, .17), ('C', 1, .95, .52), ('B', 0, 1.04, .84)], [('B', 1, 1.00, .15), ('E', 0, 1.08, .47), ('A', 1, 1.05, .82)],
         [('C', 0, .97, .27), ('B', 0, .96, .56), ('D', 1, 1.08, .81)], [('D', 0, 1.06, .19), ('A', 0, 1.04, .49), ('C', 1, .92, .77)]]
BACK = [[('B', 1, .92, .06), ('E', 1, 1.02, .34), ('A', 1, .96, .67), ('D', 0, .95, .86)], [('D', 0, 1.0, .18), ('A', 0, .95, .31), ('B', 0, .94, .64), ('E', 1, .9, .85)],
        [('E', 0, .96, .13), ('A', 1, .98, .42), ('C', 1, .88, .70), ('B', 1, .9, .93)], [('B', 1, .95, .07), ('E', 1, 1.0, .35), ('B', 0, .98, .62), ('A', 1, .9, .93)]]


def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 3
    out_dir = sys.argv[2] if len(sys.argv) > 2 else TEX
    os.makedirs(out_dir, exist_ok=True)
    im = np.asarray(Image.open(SRC).convert('RGBA')).astype(np.float64) / 255
    lin = np.where(im[..., :3] <= .04045, im[..., :3] / 12.92, ((im[..., :3] + .055) / 1.055) ** 2.4)
    src = np.dstack([lin * im[..., 3:], im[..., 3:]])   # linear, premultiplied: no dark or pale edge from the resampling
    out = np.zeros((H, W, 4))

    def put(strip, name, mir, size, cx):
        (x0, y0, x1, y1), rx, k = CL[name]
        k *= size
        crop = src[y0:y1, x0:x1].copy()
        if name == 'C':
            crop[:482 - y0, :608 - x0] = 0   # (B's right fan reaches into C's box)
        rr = rx - x0
        if mir:
            crop = crop[:, ::-1]
            rr = (x1 - x0) - 1 - rr
        w, h = round((x1 - x0) * k), round((y1 - y0) * k)
        ch = [np.asarray(Image.fromarray(crop[..., c].astype(np.float32)).resize((w, h), Image.BICUBIC)) for c in range(4)]
        p = np.clip(np.dstack(ch), 0, 1)
        p[..., :3] = np.minimum(p[..., :3], p[..., 3:])
        sx, sy = STRIPS[strip]
        x = max(0, min(SW - w, int(round(cx * SW - rr * k))))   # whole: no clump is cut by its strip's side
        if h > SH:
            raise SystemExit('clump %s is taller than its strip: %d' % (name, h))
        t = out[sy:sy + h, sx + x:sx + x + w]
        t[:] = p + t * (1 - p[..., 3:])

    for s in range(4):
        for q in (BACK[s] if n > 3 else []) + FRONT[s]:
            put(s, *q)
    a = out[..., 3:]
    rgb = np.where(a > 1e-4, out[..., :3] / np.maximum(a, 1e-4), 0)
    # the blades' colour bled outward under alpha 0 (halvings, then filled back up), so a filter at an edge reads grass
    lv = [(out[..., :3], a)]
    half = lambda q: (q[0::2, 0::2] + q[1::2, 0::2] + q[0::2, 1::2] + q[1::2, 1::2]) / 4
    while lv[-1][0].shape[0] > 1:
        lv.append((half(lv[-1][0]), half(lv[-1][1])))
    fill = lv[-1][0] / np.maximum(lv[-1][1], 1e-6)
    for c, b in lv[-2::-1]:
        up = np.repeat(np.repeat(fill, 2, 0), 2, 1)
        t = np.clip(b * 8, 0, 1)
        fill = np.where(b > 1e-5, c / np.maximum(b, 1e-5), 0) * t + up * (1 - t)
    rgb = np.where(a > 4 / 255, rgb, fill)
    srgb = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * np.maximum(rgb, 1e-9) ** (1 / 2.4) - .055)
    px = (np.clip(np.dstack([srgb, a]), 0, 1) * 255 + .5).astype(np.uint8)
    tmp = os.path.join(out_dir, 'grass_patches_grass1_wide%d.tmp.png' % n)
    Image.fromarray(px).save(tmp, optimize=True)
    with open(tmp, 'rb') as fh:
        hsh = hashlib.sha256(fh.read()).hexdigest()[:8]
    f = tmp.replace('.tmp.', '.%s.' % hsh)
    os.replace(tmp, f)
    keep = px[..., 3] > 76
    print(os.path.basename(f), os.path.getsize(f) // 1024, 'KB, opaque %.3f' % keep.mean(), 'mean srgb', px[keep][:, :3].mean(0).round(1),
          'source', (im[im[..., 3] > .3][:, :3].mean(0) * 255).round(1))
    for i, (sx, sy) in enumerate(STRIPS):
        k = keep[sy:sy + SH, sx:sx + SW]
        print(' strip', i, 'u %.5f..%.5f v %.5f..%.5f' % (sx / W, (sx + SW) / W, sy / H, (sy + SH) / H), 'opaque %.3f' % k.mean(), 'lowest row', int(np.nonzero(k.any(1))[0].max()))


main()
