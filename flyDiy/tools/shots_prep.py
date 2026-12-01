"""shots_prep.py — the LOADING SCREEN's pictures (LOADING chantier S1, 2026-09-14).

The boot overlay rotates a few of the user's own captures while the shed
(or the world) is built. This is the ONE baker that turns a capture under
screenshots/ (gitignored: developer evidence, not a shipped asset) into a
shipped media file: the frame (cropped only of game chrome, e.g. the BACK ·
ESC pill), Lanczos to the row's width (never upscaled), a WebP (29 Nov 2026;
it was a progressive JPEG), written through media_lib so the name carries its
hash and GATE MEDIA owns it. The page crops per screen, never the baker.

  python tools/shots_prep.py             bake media/tex/shots/ + src/viewer/shots_pack.json
  python tools/shots_prep.py --preview   write the crops to bench/shots_preview/ and stop

The table is the truth: a row is (source, set, crop, caption). `crop` is
(left, top, right, bottom) in source pixels, or None for the whole frame.
`set` is 'garage' (the boot) or 'world' (the roll-out).
A source that is missing on this machine is SKIPPED with a line - the
manifest lists what was baked, and the media files that already exist for a
row stay valid because they are named by content.

G640 (the loading screen's carousel, 2026-09-26): a row may carry a fifth
element, a dict: 'w' / 'q' override the width cap and the quality, 'txt' is
the picture card's line under the caption, 'fx' (29 Nov) the focus: the
aeroplane's x in % of the frame, where a narrower screen's cut is centred. A source may sit outside screenshots/ ('../bugReports/...'): the
playtest captures are the island as a player sees it. Only row 0 is
fetched with the page; boot.js fetches the others one turn ahead (build.js
writes data-src).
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

W_OUT = 3840
QUALITY = 75
# the frame goes out WHOLE: the page crops it per screen (CSS cover, around `fx` below), never this baker
TRIM_PILL = (0, 0, 4980, 1440)   # the garage captures' 'BACK · ESC' pill sits at x 4990-5107, y 14-42: that strip off

# THE PICTURES OF 29 NOV 2026 (the user: "new screenshots that should be used as backgrounds ... compress them so they
# don't make the loadings even longer. They should replace all old pictures, and I suggest image-1793954989710 (1) as
# the menu background"; then: "Why did you crop the pictures? I thought we could use the wide ones, cropped auto per
# screen resolution? Lot of flight sim enthusiasts have large screens, no point cutting an intact picture for them.
# Just ensure they are proper JPG or WEBP or whatever, and maybe a slightly lower resolution (not too much)").
# The sources are the user's 5120x1440 (32:9) captures in the promo selection, outside the repository (never committed;
# SHOTS_BEST points elsewhere on another machine). Each goes out WHOLE - only the garage captures lose the 140 px strip
# on the right where the game's BACK pill sits - at 75 % (3840 wide), WebP q75 (every browser the game runs in decodes
# WebP; media_lib, the service worker and GATE MEDIA already carry it). A 32:9 screen sees the whole frame; a 16:9 or
# phone screen sees a cut around `fx`, the aeroplane's x in % of the frame (build.js writes it as the picture's
# object-position; welcome.js uses it for the menu's background-position).
# Row 0 is fetched with the page: it is the menu's backdrop (welcome.js BACKDROP) and the garage boot's first picture,
# so it sits in the garage set although it is outdoors, and it is kept the garage's lightest: 2560 wide (the floor),
# q60 - under the menu it is darkened anyway. The roll-out's first is the lightest of all (fetched one ahead at the
# garage lift). The rain picture (rain streaks on foliage: the heaviest bytes) goes out at 3200 wide, q70.
# Left out: the two WhatsApp pictures of that folder - they are plaque cards (cream sheet, figures table), not scenes.
BEST = os.environ.get('SHOTS_BEST', 'D:/Dev/flydiy-notes/promo/manual/select/best')


def _best(name):
    return os.path.join(BEST, name)


# (source - under screenshots/ or absolute, set, crop or None (the whole frame), caption, {w, q, txt, fx})
SHOTS = [
    (_best('image-1793954989710 (1).png'), 'garage', None,
     'floats, under the northern lights', {'w': 2560, 'q': 60, 'fx': 50,
     'txt': 'A float plane on the lake at night, its lights on, the northern lights over the hills.'}),
    (_best('flydiy-chinook-shed-2026-11-26-031032.png'), 'garage', None,
     'nose on, the wooden shed at night', {'fx': 50, 'txt': 'The wooden shed after dark, under its lamps.'}),
    (_best('moth-1.png'), 'garage', TRIM_PILL,
     'a biplane in the steel hangar', {'fx': 44, 'txt': 'The steel hangar, its doors open on the trees.'}),
    (_best('petrel-1.png'), 'garage', TRIM_PILL,
     'an amphibian, the door open', {'fx': 56}),
    (_best('s-cub-5.png'), 'garage', TRIM_PILL,
     'engine bare, the wooden shed', {'fx': 48, 'txt': 'A high wing on its gear under the lamps, the engine out in the open.'}),
    (_best('s-twinFloats-1.png'), 'garage', TRIM_PILL,
     'two engines, two floats', {'fx': 58, 'txt': 'A twin on floats in the wooden shed, the drawings out on the table.'}),
    (_best('flydiy-jodel-d112-2026-11-26-024958.png'), 'world', None,
     'banking, into the sun', {'fx': 51}),
    (_best('flydiy-chinook-2026-11-26-031654.png'), 'world', None,
     'lifting off the grass', {'fx': 52, 'txt': 'A grass strip in the trees; the wheels kick up the dust.'}),
    (_best('flydiy-jodel-d112-2026-11-26-012816.png'), 'world', None,
     'over the cable car', {'fx': 48, 'txt': 'A ridge with its cable-car station at the top, the sun low over the hills.'}),
    (_best('flydiy-lazair-shed-2026-11-26-033141.png'), 'world', None,
     'down in the scrub, rain', {'w': 3200, 'q': 70, 'fx': 47, 'txt': 'Rain, and an ultralight down in the bushes.'}),
]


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
        if crop:
            im = im.crop(crop)
        if im.width > w_out:
            im = im.resize((w_out, int(round(im.height * w_out / im.width))), Image.LANCZOS)
        stem = os.path.splitext(os.path.basename(src))[0].replace('Screenshot ', 'shot_').replace(' ', '_')
        stem = re.sub(r'[^A-Za-z0-9_.-]+', '_', stem); stem = re.sub(r'_+', '_', stem).strip('_')   # 'image-1793954989710 (1)' -> 'image-1793954989710_1'
        if preview:
            im.save(os.path.join(PREVIEW, stem + '.webp'), 'WEBP', quality=q, method=6)
            print('  preview %s  %dx%d' % (stem, im.width, im.height))
            continue
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=q, method=6)
        raw = buf.getvalue()
        rel = write_media('tex/shots', stem, 'webp', raw)
        keep.append(rel)
        r = {'src': rel, 'w': im.width, 'h': im.height,
             'kb': int(round(len(raw) / 1024)), 'set': set_, 'cap': cap}
        if opt.get('txt'):
            r['txt'] = opt['txt']
        if 'fx' in opt:
            r['fx'] = opt['fx']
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
