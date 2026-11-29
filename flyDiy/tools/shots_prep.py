"""shots_prep.py — the LOADING SCREEN's pictures (LOADING chantier S1, 2026-09-14).

The boot overlay rotates a few of the user's own captures while the shed
(or the world) is built. This is the ONE baker that turns a capture under
screenshots/ (gitignored: developer evidence, not a shipped asset) into a
shipped media file: a 16:9 crop that drops the chrome (the BACK · ESC pill,
the F8 readout), Lanczos to 1920 wide (never upscaled), a progressive JPEG,
written through media_lib so the name carries its hash and GATE MEDIA owns it.

  python tools/shots_prep.py             bake media/tex/shots/ + src/viewer/shots_pack.json
  python tools/shots_prep.py --preview   write the crops to bench/shots_preview/ and stop

The table is the truth: a row is (source, set, crop, caption). `crop` is
(left, top, right, bottom) in source pixels, or None for the default
16:9 box that trims 78 px of the sides and 90 px off the top (where the
capture's pill sits). `set` is 'garage' (the boot) or 'world' (the roll-out).
A source that is missing on this machine is SKIPPED with a line - the
manifest lists what was baked, and the media files that already exist for a
row stay valid because they are named by content.

G640 (the loading screen's carousel, 2026-09-26): a row may carry a fifth
element, a dict: 'w' / 'q' override the width cap and the JPEG quality (the
carousel's later pictures are fetched one ahead of their turn, 1600 wide at
q80 is plenty behind the veil), 'txt' is the picture card's line under the
caption. A source may sit outside screenshots/ ('../bugReports/...'): the
playtest captures are the island as a player sees it. Only the FIRST
picture of each set is fetched with the page; boot.js fetches the others
one turn ahead (build.js writes data-src).
"""
import io
import json
import os
import re
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from media_lib import write_media, prune_media  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'screenshots')
OUT_JSON = os.path.join(ROOT, 'src', 'viewer', 'shots_pack.json')
PREVIEW = os.path.join(ROOT, 'bench', 'shots_preview')

W_OUT = 1600
QUALITY = 78

# THE PICTURES OF 29 NOV 2026 (the user: "new screenshots that should be used as backgrounds ... compress them so they
# don't make the loadings even longer. They should replace all old pictures, and I suggest image-1793954989710 (1) as
# the menu background"). The sources are the user's 5120x1440 captures in the promo selection, outside the repository
# (never committed; SHOTS_BEST points elsewhere on another machine): each row crops a 2560x1440 16:9 box around the
# aeroplane and bakes it at 1600 wide, q78 progressive - every picture under ~180 KB, the pack under the old 3.4 MB
# (the busy ones - stars, rain, foliage - drop to 1440 / 1280 wide or q66-74 to stay under it: their {w, q}).
# Row 0 is fetched with the page: it is the menu's backdrop (welcome.js BACKDROP) and the garage boot's first picture,
# so it sits in the garage set although it is outdoors, and is the garage's lightest; the roll-out's first is the
# lightest of all (fetched one ahead at the garage lift).
# Left out: the two WhatsApp pictures of that folder - they are plaque cards (cream sheet, figures table), not scenes;
# a 16:9 crop cuts the table and the carousel's card would sit on their text.
BEST = os.environ.get('SHOTS_BEST', 'D:/Dev/flydiy-notes/promo/manual/select/best')


def _best(name):
    return os.path.join(BEST, name)


# (source - under screenshots/ or absolute, set, crop or None, caption, {w, q, txt})
SHOTS = [
    (_best('image-1793954989710 (1).png'), 'garage', (1280, 0, 3840, 1440),
     'floats, under the northern lights', {'w': 1440, 'q': 66, 'txt': 'A float plane on the lake at night, its lights on, the northern lights over the hills.'}),
    (_best('flydiy-chinook-shed-2026-11-26-031032.png'), 'garage', (1280, 0, 3840, 1440),
     'nose on, the wooden shed at night', {'txt': 'The wooden shed after dark, under its lamps.'}),
    (_best('moth-1.png'), 'garage', (1050, 0, 3610, 1440),
     'a biplane in the steel hangar', {'q': 74, 'txt': 'The steel hangar, its doors open on the trees.'}),
    (_best('petrel-1.png'), 'garage', (1500, 0, 4060, 1440),
     'an amphibian, the door open'),
    (_best('s-cub-5.png'), 'garage', (1450, 0, 4010, 1440),
     'engine bare, the wooden shed', {'txt': 'A high wing on its gear under the lamps, the engine out in the open.'}),
    (_best('s-twinFloats-1.png'), 'garage', (1620, 0, 4180, 1440),
     'two engines, two floats', {'q': 74, 'txt': 'A twin on floats in the wooden shed, the drawings out on the table.'}),
    (_best('flydiy-jodel-d112-2026-11-26-024958.png'), 'world', (1340, 0, 3900, 1440),
     'banking, into the sun'),
    (_best('flydiy-chinook-2026-11-26-031654.png'), 'world', (1300, 0, 3860, 1440),
     'lifting off the grass', {'q': 74, 'txt': 'A grass strip in the trees; the wheels kick up the dust.'}),
    (_best('flydiy-jodel-d112-2026-11-26-012816.png'), 'world', (1500, 0, 4060, 1440),
     'over the cable car', {'w': 1440, 'q': 70, 'txt': 'A ridge with its cable-car station at the top, the sun low over the hills.'}),
    (_best('flydiy-lazair-shed-2026-11-26-033141.png'), 'world', (1140, 0, 3700, 1440),
     'down in the scrub, rain', {'w': 1280, 'q': 66, 'txt': 'Rain, and an ultralight down in the bushes.'}),
]


def default_crop(w, h):
    left, top = 78, 90
    cw = w - 2 * left
    ch = int(round(cw * 9 / 16))
    if top + ch > h:                     # a short capture: fit the height
        ch = h - top
        cw = int(round(ch * 16 / 9))
        left = (w - cw) // 2
    return (left, top, left + cw, top + ch)


def bake(preview=False):
    rows, keep = [], []
    if preview:
        os.makedirs(PREVIEW, exist_ok=True)
    for row in SHOTS:
        src, set_, crop, cap = row[:4]
        opt = row[4] if len(row) > 4 else {}
        w_out, q = opt.get('w', W_OUT), opt.get('q', QUALITY)
        p = os.path.normpath(os.path.join(SRC, src))
        if not os.path.exists(p):
            print('  skip (not on this machine): %s' % src)
            continue
        im = Image.open(p).convert('RGB')
        box = crop or default_crop(*im.size)
        im = im.crop(box)
        if im.width > w_out:
            im = im.resize((w_out, int(round(im.height * w_out / im.width))), Image.LANCZOS)
        stem = os.path.splitext(os.path.basename(src))[0].replace('Screenshot ', 'shot_').replace(' ', '_')
        stem = re.sub(r'[^A-Za-z0-9_.-]+', '_', stem); stem = re.sub(r'_+', '_', stem).strip('_')   # 'image-1793954989710 (1)' -> 'image-1793954989710_1'
        if preview:
            im.save(os.path.join(PREVIEW, stem + '.jpg'), 'JPEG', quality=q)
            print('  preview %s  %dx%d' % (stem, im.width, im.height))
            continue
        buf = io.BytesIO()
        im.save(buf, 'JPEG', quality=q, optimize=True, progressive=True)
        raw = buf.getvalue()
        rel = write_media('tex/shots', stem, 'jpg', raw)
        keep.append(rel)
        r = {'src': rel, 'w': im.width, 'h': im.height,
             'kb': int(round(len(raw) / 1024)), 'set': set_, 'cap': cap}
        if opt.get('txt'):
            r['txt'] = opt['txt']
        rows.append(r)
        print('  %s  %dx%d  %d KB  [%s]' % (rel, im.width, im.height, len(raw) // 1024, set_))
    if preview:
        return
    gone = prune_media('tex/shots', keep)
    for g in gone:
        print('  pruned %s' % g)
    with open(OUT_JSON, 'w', encoding='utf8', newline='\n') as f:
        json.dump(rows, f, indent=1)
        f.write('\n')
    print('wrote %s (%d shots, %d KB)' % (os.path.relpath(OUT_JSON, ROOT), len(rows), sum(r['kb'] for r in rows)))


if __name__ == '__main__':
    bake(preview='--preview' in sys.argv)
