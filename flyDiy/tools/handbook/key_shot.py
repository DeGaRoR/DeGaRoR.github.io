# key_shot.py - A HANDBOOK PICTURE FROM A GARAGE RENDER (BUILDERS-HANDBOOK-1, 16 Dec)
#   python3 tools/handbook/key_shot.py <render.png> <out.webp> [x0,y0,x1,y1]
# The render: tools/plane_shot.js --views profile --bg0 '#25221e' --bg1 '#25221e' (a flat background, an official
# plane). Keys the background to alpha (the regions touching the border, and enclosed regions over 300 px: the gap
# between a float and the fuselage), soft edges, crops to the box (the handbook's Cub pictures share 124,262,1675,942 so
# one `picture: { w, le, xle, ppm }` places them all), writes a webp into media/handbook/ (then run mkstrips.py). For a
# part that moves on its own (a wing sliding aft): render twice with plane_shot --hide and cut with tools/plane_layers.py.
import sys
from PIL import Image
import numpy as np
from scipy import ndimage as nd
src, out = sys.argv[1], sys.argv[2]
box = tuple(int(v) for v in sys.argv[3].split(',')) if len(sys.argv) > 3 else (124, 262, 1675, 942)
bg = np.array([37, 34, 30.])
a = np.asarray(Image.open(src).convert('RGB').crop(box)).astype(float)
d = np.abs(a - bg).sum(2)
lab, n = nd.label(d < 14)
border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
sz = nd.sum(d < 14, lab, range(1, n + 1)); big = {i + 1 for i, v in enumerate(sz) if v > 300}
bgm = np.isin(lab, list(border | big)); al = np.ones(d.shape); al[bgm] = 0
edge = (~bgm) & nd.binary_dilation(bgm); al[edge] = np.clip((d[edge] - 4) / 40, 0.15, 1)
rgb = np.where(al[..., None] > 0.02, (a - bg * (1 - al[..., None])) / np.maximum(al[..., None], 0.02), 0).clip(0, 255)
Image.fromarray(np.dstack([rgb, al * 255]).astype(np.uint8), 'RGBA').save(out, quality=84, method=6)
A = al > 0.5; ys, xs = np.nonzero(A)
print(out, 'size', A.shape[::-1], 'drawn x', xs.min(), xs.max(), 'y', ys.min(), ys.max())
