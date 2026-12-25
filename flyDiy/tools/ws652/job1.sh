#!/bin/bash
# WS-652 SCRATCH job 1: every class's birth BEFORE (Brutus-3 5392c4c15c) and AFTER (this tree), judged + quickshot side/q.
# From flyDiy/: bash tools/ws652/job1.sh
set -u; NEW=$(cd .. && pwd); R=$NEW/flyDiy/tools/ws652/out1; mkdir -p $R/old $R/new; date -u +"START %T"
BASE=$(mktemp -d)/base; git worktree add -q --detach $BASE 5392c4c15c || { echo WT-FAIL; exit 2; }
mkdir -p $BASE/flyDiy/tools/ws652; cp tools/ws652/births.js $BASE/flyDiy/tools/ws652/
run() { local tree=$1 lab=$2; cd $tree/flyDiy && node tools/ws652/births.js $R/$lab > $R/births_$lab.log 2>&1
  for f in $R/$lab/*.json; do b=$(basename $f .json); timeout 300 node tools/quickshot.js $f $R/$lab/$b --views side,q,front > /dev/null 2>> $R/qs_$lab.err || echo "QS-FAIL $b" >> $R/qs_$lab.err; done; }
( run $BASE old ) & ( run $NEW new ) & wait
cd $NEW/flyDiy; python3 - "$R" <<'PY' || echo "no sheet (PIL?)"
import sys, os, glob
from PIL import Image, ImageDraw
R = sys.argv[1]; ids = sorted(os.path.basename(p)[:-5] for p in glob.glob(R + '/new/*.json'))
views = ['side', 'q', 'front']; W, H = 420, 300
for v in views:
    sheet = Image.new('RGB', (2 * W + 140, H * len(ids) + 30), 'white'); d = ImageDraw.Draw(sheet)
    d.text((140 + W // 2 - 20, 8), 'BEFORE', fill='black'); d.text((140 + W + W // 2 - 20, 8), 'AFTER', fill='black')
    for i, b in enumerate(ids):
        d.text((6, 30 + i * H + H // 2), b, fill='black')
        for j, lab in enumerate(['old', 'new']):
            p = '%s/%s/%s_%s.png' % (R, lab, b, v)
            if os.path.exists(p):
                im = Image.open(p).convert('RGB'); im.thumbnail((W, H)); sheet.paste(im, (140 + j * W, 30 + i * H))
    sheet.save('%s/sheet_%s.png' % (R, v))
print('sheets', len(ids))
PY
for L in old new; do echo "== $L"; cut -c1-600 $R/births_$L.log; tail -3 $R/qs_$L.err 2>/dev/null; done
git worktree remove --force $BASE; date -u +"END %T"; echo DONE-WS652-1
