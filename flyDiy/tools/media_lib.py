"""media_lib.py — the Python half of tools/_media_lib.js: the ONE way a baker
writes an external media file. Same rules as the JS half, one addition:

  BYTE-EXACT    the bytes written are the bytes the baker encoded — this
                helper never re-encodes.
  SELF-BUSTING  an 8-hex content hash rides IN THE FILENAME; a changed asset
                is a new URL, an unchanged one a byte-identical file.
  OWNED DIRS    a baker prunes what it owns. Two grains, because two bakers
                share media/geo/models/ (model_prep bakes pa18/c172,
                ref_prep the reference set) and media/geo/props/ has a
                sibling for the same reason (jodel_prep -> geo/airframe/):
                  prune_media(subdir, keep)          — owns the whole dir
                  prune_media_stems(subdir, stems, keep) — owns only files
                    named `<stem>.<h8>.<ext>` for its own stems, and leaves
                    every other baker's files standing (the props_packs.json
                    lesson, G62.11, applied to a directory).
  ONE COPY      (G901, the asset census's P2) write_media returns a file
                already in the subdir with the same bytes, whatever its stem,
                instead of writing a second copy (ashbark = hollybark =
                raspberrybark shipped three times). The returned path is in
                the baker's keep list, so its prune keeps the file for as long
                as the bake asks for those bytes. In a SHARED directory
                (prune_media_stems) the file returned can carry another
                baker's stem; that baker's prune may then remove it, and GATE
                MEDIA (referenced == present) goes red on the next run - the
                bakers sharing a directory today (model_prep / ref_prep in
                geo/models) write bins no two models share.

Paths returned are PAGE-RELATIVE ('media/...'), forward slashes. The emitted
payload prefixes them with FLYDIY_ASSET_BASE at its own eval — see BASE_DECL.
"""
import gzip
import hashlib
import io
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # flyDiy/
MEDIA = os.path.join(ROOT, 'media')

BASE_DECL = ("const B = (typeof FLYDIY_ASSET_BASE !== 'undefined') "
             "? FLYDIY_ASSET_BASE : '';")


MAIN_ASSETS = 'D:/Dev/DeGaRoR.github.io/flyDiy/assets'


def asset_src(rel):
    """A bake SOURCE path under flyDiy/ ('assets/...'): this checkout's own when
    it has it, else FLYDIY_ASSETS, else the main checkout's (the sources are
    gitignored and a worktree has none - never junction them in: a worktree
    removal empties the link's target). tools/_media_lib.js assetSrc (G903)."""
    own = os.path.join(ROOT, *rel.split('/'))
    if os.path.exists(own) or not rel.startswith('assets/'):
        return own
    for base in (os.environ.get('FLYDIY_ASSETS'), MAIN_ASSETS):
        if base:
            p = os.path.join(base, *rel.split('/')[1:])
            if os.path.exists(p):
                return p
    return own


def write_media_named(subdir, name, raw):
    """For assets whose NAME already is a content hash (the prop textures'
    sha12 ids) — writing `<stem>.<h8>.<ext>` on top would hash a hash. Same
    idempotent, byte-exact write; the caller owns the self-busting property."""
    rel = 'media/%s/%s' % (subdir, name)
    ap = os.path.join(ROOT, *rel.split('/'))
    os.makedirs(os.path.dirname(ap), exist_ok=True)
    if not os.path.exists(ap):
        with open(ap, 'wb') as f:
            f.write(raw)
    return rel


def _is_geo(subdir):
    return subdir == 'geo' or subdir.startswith('geo/')


def media_rel(subdir, stem, ext, raw):
    """The name write_media would give `raw`, without writing it (report runs).
    GEOMETRY (G930): a bin under geo/ is named `<stem>.<h8>.gz.bin`, h8 the
    hash of the AS-IS bytes - see write_media."""
    if _is_geo(subdir) and ext == 'bin':
        ext = 'gz.bin'
    return 'media/%s/%s.%s.%s' % (subdir, stem, hashlib.sha256(raw).hexdigest()[:8], ext)


def write_media(subdir, stem, ext, raw):
    """GEOMETRY TRAVELS AS ONE GZIP STREAM (G930, AS5a; the JS half's header
    says why at length). Under geo/ the file written is gzip(raw) - one stream,
    mtime 0 - named by the hash of `raw` itself, so the name proves the decoded
    bytes (GATE GEO re-hashes them), a re-bake of unchanged geometry writes
    nothing whatever zlib this machine has, and `.gz.bin` can never collide
    with a raw pre-G930 body in sw.js's permanent cache. The page gunzips in
    ASSET_FETCH, node in _media_lib.js readGeo; the manifest's off/len index
    the as-is bytes exactly as before. Transport only: never a re-encode."""
    rel = media_rel(subdir, stem, ext, raw)
    # G901 (AS0a): the fold - non-geometry bytes already present under another stem are reused;
    # a geometry .gz.bin is named by its as-is bytes' hash already (G930)
    if not rel.endswith('.gz.bin'):
        same = _same_bytes(subdir, hashlib.sha256(raw).hexdigest()[:8], ext, raw)
        if same:
            return 'media/%s/%s' % (subdir, same)
    ap = os.path.join(ROOT, *rel.split('/'))
    os.makedirs(os.path.dirname(ap), exist_ok=True)
    if not os.path.exists(ap):                 # content-addressed: name IS bytes
        with open(ap, 'wb') as f:
            f.write(gzip.compress(raw, compresslevel=9, mtime=0)
                    if rel.endswith('.gz.bin') else raw)
    return rel


def _same_bytes(subdir, h8, ext, raw):
    """The file already in media/<subdir> (that directory only) holding exactly
    these bytes, whatever its stem, or None - tools/_media_lib.js sameBytes,
    the same rule: only names ending in .<h8>.<ext>, compared byte for byte,
    the first in sort order (the fold never depends on the bake's order)."""
    d = os.path.join(MEDIA, *subdir.split('/'))
    if not os.path.isdir(d):
        return None
    tail = '.%s.%s' % (h8, ext)
    for f in sorted(os.listdir(d)):
        p = os.path.join(d, f)
        if f.endswith(tail) and os.path.isfile(p) and os.path.getsize(p) == len(raw):
            with open(p, 'rb') as fh:
                if fh.read() == bytes(raw):
                    return f
    return None


def _prune(d, keep_names, own):
    if not os.path.isdir(d):
        return []
    gone = []
    for f in sorted(os.listdir(d)):
        p = os.path.join(d, f)
        if os.path.isfile(p) and f not in keep_names and own(f):
            os.remove(p)
            gone.append(f)
    return gone


def prune_media(subdir, keep_rels):
    """Whole-directory ownership: delete everything this bake did not emit."""
    return _prune(os.path.join(MEDIA, *subdir.split('/')),
                  {r.split('/')[-1] for r in keep_rels}, lambda f: True)


def prune_media_stems(subdir, stems, keep_rels, sep='.'):
    """Shared-directory ownership: delete only files named `<stem>.<h8>.<ext>`
    for the given stems — other bakers' files in the same directory stand.
    `sep` is what follows the stem: '.' for a payload's own file, '_' for a
    baker that names its textures `<stem>_<material>_<kind>.<h8>.<ext>`
    (tree_prep) — with the default, such a prune owned nothing (W0c.29)."""
    own = tuple(s + sep for s in stems)
    return _prune(os.path.join(MEDIA, *subdir.split('/')),
                  {r.split('/')[-1] for r in keep_rels},
                  lambda f: f.startswith(own))


# ---------------------------------------------------------------------------
# THE TEXTURE PREP (LOADING S4, G421 - the user's ruling 2026-09-14: "assets
# should be prepped, including textures sizes and formats"; the geometry
# stays as-is, the SOURCE files under assets/ stay as-is). One encoder for
# every baker: a role says what the map is, and the role picks the format.
#   color   sRGB albedo: JPEG q86 progressive; WebP q88 when it carries alpha
#   normal  tangent-space normal: WebP q92 (JPEG blocks tear a normal)
#   data    roughness / glossiness / specular / AO / metal: WebP q85, one
#           channel when the three are the same
#   keep    byte-exact (a leaf cutout whose alpha the coverage mips need)
# A JPEG source that already fits max_px passes through untouched (a second
# JPEG generation is a loss for nothing). The returned ext names the bytes.
#
# A FLAT MAP IS A NUMBER (G903, AS0b; the asset census's P1). A map whose
# every channel's std is under FLAT_STD at 256 px, alpha unused, is returned
# as its CONSTANT - (FLAT, 'flat'), FLAT the rounded mean [r, g, b] 0-255 -
# and no file is written: the baker puts the triple in its material record
# where the path went, and the consumer binds a 1x1 of that colour (the
# pages' flatTex / TEX_FLAT) - the same texel the GPU averaged before, for
# 4 bytes instead of up to 21 MiB (the seven white 2048^2 char specular maps).
# Measured exactly as tools/asset_census.js measures it (its FLAT_STD, its
# BOX resample to 256), so GATE ASSETS and the bakers never disagree.
# ---------------------------------------------------------------------------
FLAT_STD = 2


def flat_const(im_or_raw, alpha=True):
    """The constant [r, g, b] a flat map stands for, or None (a real map).
    `alpha`: the alpha ships with the map (a cutout's alpha is the picture);
    False where the encode drops it (encode_tex's normal / data roles - the
    Mixamo specular PNGs carry a stray alpha of 56-68 that never shipped)."""
    import io
    from PIL import Image, ImageStat
    im = im_or_raw
    if isinstance(im_or_raw, (bytes, bytearray)):
        im = Image.open(io.BytesIO(im_or_raw))
        im.load()
    if alpha and (im.mode in ('RGBA', 'LA', 'PA') or (im.mode == 'P' and 'transparency' in im.info)):
        if im.convert('RGBA').getchannel('A').getextrema()[0] < 255:
            return None                      # a cutout: the alpha is the picture
    rgb = im.convert('RGB')
    small = rgb.resize((min(256, rgb.width), min(256, rgb.height)), Image.BOX)
    st = ImageStat.Stat(small)
    if max(st.stddev) >= FLAT_STD:
        return None
    return [int(round(x)) for x in st.mean]


def encode_tex(raw, role, max_px=2048, quality=None, flat=True):
    import io
    from PIL import Image
    if role == 'keep':
        return raw, _ext_of(raw)
    im = Image.open(io.BytesIO(raw))
    fmt = (im.format or '').upper()
    w, h = im.size
    if flat:
        im.load()
        c = flat_const(im, alpha=(role == 'color'))
        if c is not None:
            return c, 'flat'
    if fmt == 'JPEG' and max(w, h) <= max_px and role == 'color':
        return raw, 'jpg'
    im.load()
    if max(w, h) > max_px:
        s = max_px / float(max(w, h))
        im = im.resize((max(1, int(round(w * s))), max(1, int(round(h * s)))), Image.LANCZOS)
    has_alpha = im.mode in ('RGBA', 'LA') and im.getchannel('A').getextrema()[0] < 255
    out = io.BytesIO()
    if role == 'color':
        if has_alpha:
            im.convert('RGBA').save(out, 'WEBP', quality=quality or 88, method=4)
            return out.getvalue(), 'webp'
        im.convert('RGB').save(out, 'JPEG', quality=quality or 86, optimize=True, progressive=True)
        return out.getvalue(), 'jpg'
    if role == 'normal':
        im.convert('RGB').save(out, 'WEBP', quality=quality or 92, method=4)
        return out.getvalue(), 'webp'
    # data: one channel when the map is grey
    rgb = im.convert('RGB')
    r, g, b = rgb.split()
    grey = (r.tobytes() == g.tobytes() == b.tobytes())
    (r if grey else rgb).save(out, 'WEBP', quality=quality or 85, method=4)
    return out.getvalue(), 'webp'


def _ext_of(raw):
    if raw[:8] == b'\x89PNG\r\n\x1a\n':
        return 'png'
    if raw[:2] == b'\xff\xd8':
        return 'jpg'
    if raw[:4] == b'RIFF' and raw[8:12] == b'WEBP':
        return 'webp'
    return 'bin'


def srgb_profile(im):
    """An embedded profile that IS sRGB changes no pixel (PERF-MEM, 19 Dec 2026: five hangar walls carry one): the picture
    taken through it to sRGB moves no channel by more than one step. Measured, not read off the profile's name."""
    from PIL import ImageChops, ImageCms
    try:
        rgb = im.convert('RGB')
        out = ImageCms.profileToProfile(rgb, ImageCms.ImageCmsProfile(io.BytesIO(im.info['icc_profile'])), ImageCms.createProfile('sRGB'))
        return max(hi for _, hi in ImageChops.difference(rgb, out).getextrema()) <= 1
    except ImageCms.PyCMSError:
        return False


def decode_rgba(raw):
    """THE CANVAS-EXACT DECODE (G910, AS2): an image's pixels as a browser 2D canvas hands them to
    getImageData after drawImage at its own size - RGBA8, straight alpha, no colour management (the
    ground's maps carry no ICC profile; a grey JPEG reads R = G = B = Y, alpha 255). Pillow's decoder is
    libjpeg-turbo with the same defaults Chromium's is built with (ISLOW IDCT, fancy upsampling): the 261
    ground maps were decoded both ways on 2026-09-28 and 0 of 261 differ by one byte (HANDOVER G910).
    tools/array_cook.js packs texture-array layers from these bytes OFFLINE, so the page never runs a
    canvas pass. -> (width, height, bytes)"""
    from PIL import Image
    im = Image.open(io.BytesIO(raw))
    if im.info.get('icc_profile') and not srgb_profile(im):
        raise ValueError('decode_rgba: an ICC profile - a browser would colour-manage this image; strip it first')
    im = im.convert('RGBA')
    return im.width, im.height, im.tobytes()


if __name__ == '__main__':
    # the node bakers' door: media_lib.py encode <role> <max_px> <in> <out> -> prints the ext
    import sys
    # media_lib.py rgba <list> : each line "<in>\t<out>" -> <out> holds the raw RGBA; prints "<w> <h>" a line
    if len(sys.argv) >= 3 and sys.argv[1] == 'rgba':
        for line in open(sys.argv[2], encoding='utf-8').read().splitlines():
            if not line.strip():
                continue
            src, dst = line.split('\t')
            w, h, px = decode_rgba(open(src, 'rb').read())
            open(dst, 'wb').write(px)
            print(w, h)
        sys.exit(0)
    if len(sys.argv) >= 6 and sys.argv[1] == 'encode':
        raw = open(sys.argv[4], 'rb').read()
        data, ext = encode_tex(raw, sys.argv[2], int(sys.argv[3]))
        if ext == 'flat':                    # no file: the constant on stdout
            print('flat %d,%d,%d' % tuple(data))
        else:
            open(sys.argv[5], 'wb').write(data)
            print(ext)
    # media_lib.py flat <file>... -> one line each: '<r>,<g>,<b> <file>' or '- <file>'
    elif len(sys.argv) >= 3 and sys.argv[1] == 'flat':
        for f in sys.argv[2:]:
            c = flat_const(open(f, 'rb').read())
            print('%s %s' % (','.join(map(str, c)) if c else '-', f))
