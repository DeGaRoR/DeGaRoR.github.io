#!/bin/bash
# REDS, not for landing: the light reds checks. bash ci/reds-small/run.sh <out> <worktree parent>   (from the repo root, no build, no browser)
OUT=$1; WT=$2; ROOT=$PWD; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); mkdir -p "$WT"; WT=$(cd "$WT" && pwd)
R30=7529a2d786cc41fe83629c7f1de9250878f3a487 R28=68e5ab5c64dc71a856ad14f783607b8df3747674 R29=b0ede3277530386a1cedf312131653c107c24416
S=$OUT/summary.txt; : > "$S"
say() { echo "$*" | tee -a "$S"; }
for p in r30:$R30 r28:$R28 r29:$R29; do git worktree add -q --detach "$WT/${p%%:*}" "${p#*:}" || { say "WORKTREE ${p%%:*} FAILED"; exit 2; }; done
gates() { # name ids
  (cd "$WT/$1/flyDiy" && node tools/run_gates.js --no-build --jobs=1 --verbose --only=$2) > "$OUT/$1.log" 2>&1; say "$1 $2 exit $?"; grep -E "^[A-Z0-9-]+ +(PASS|FAIL|THREW)|FAIL|ETIMEDOUT" "$OUT/$1.log" | cut -c1-300 | tee -a "$S"; }
gates r30 PATCHBOUNDS,COMMITHYGIENE
cat > "$OUT/mk.js" <<'J'
const fs = require('fs'), [src, out] = process.argv.slice(2), s = fs.readFileSync(src, 'utf8');
const M = { radius: ['if (P !== first && upper(P) > r2) scan(P);', 'if (P !== first && upper(P) > 2 * r2) scan(P);'], box: ['by = Math.max(by, b[4]);', ''],
  cap: ['performance.now() - t0 >= 4) break;', 'performance.now() - t0 >= 4) continue;'] };
for (const k in M) { if (s.split(M[k][0]).length !== 2) throw new Error('anchor ' + k); fs.writeFileSync(out + '/mut_' + k + '.js', s.replace(M[k][0], () => M[k][1])); }
J
node "$OUT/mk.js" "$WT/r30/flyDiy/src/viewer/render_world.js" "$OUT"; say "mutants made exit $?"
for m in radius box cap; do (cd "$WT/r30/flyDiy" && BOUNDS_SOURCE="$OUT/mut_$m.js" node tools/_patchbounds_check.js) > "$OUT/mut_$m.log" 2>&1; say "MUTANT $m exit $? (want 1): $(grep -m1 -E 'Error' "$OUT/mut_$m.log" | cut -c1-200)"; rm -f "$OUT/mut_$m.js"; done
gates r28 GFX,COMMITHYGIENE
gates r29 COMMITHYGIENE
for p in r30 r28 r29; do git worktree remove --force "$WT/$p"; done
say DONE
