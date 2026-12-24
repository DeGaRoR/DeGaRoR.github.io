# mkstrips.py <n> <picture...>: add each picture's outline to strips.json (beside this file) as n vertical bands
# [x0%, x1%, y0%, y1%] (alpha > 40), keyed by the picture's file name. hb_fit.js tests a plane by these bands, not by its
# box, so a tilted or nosed-over plane is tested as it is drawn. e.g. python3 tools/handbook/mkstrips.py 60 media/handbook/cub_floats.webp
import sys, os, json, numpy as np
from PIL import Image
SJ = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'strips.json')
n = int(sys.argv[1]); d = json.load(open(SJ))
for f in sys.argv[2:]:
    A = np.asarray(Image.open(f).getchannel('A')) > 40; H, W = A.shape; out = []
    for i in range(n):
        a, b = round(i * W / n), round((i + 1) * W / n); ys = np.nonzero(A[:, a:b].any(1))[0]
        if len(ys): out.append([round(a / W * 100, 2), round(b / W * 100, 2), round(ys[0] / H * 100, 2), round((ys[-1] + 1) / H * 100, 2)])
    d[os.path.basename(f)] = out; print(os.path.basename(f), len(out))
json.dump(d, open(SJ, 'w'), separators=(',', ':'))
