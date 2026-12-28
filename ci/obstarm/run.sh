#!/usr/bin/env bash
# obstarm-1 (* Engines · heat, 28 Dec 2026; WS-768 part 2, Deform's rows). Node only, NOT timing (the page in node, one at a time, ~4 GB).
# Three trees, each with the STAND-PROBE counter (117bf78168) and built fresh:
#   A = Deform's base 1733560589 + the counter          (claude/engines-obstarm-A, fetched)
#   B = OBST-NEAR 11642f2ba2 + the counter + obstNear   (HEAD~2)
#   C = B with params.obstArmOld forced on (the control) (HEAD~1; HEAD adds ci/ only)
# In each, the stand probe also reports the worker sim's hash (a ci-only sed, the same in all three). Per start (tw_ski, HOME, w20,
# w8): the C172R from the start chooser, 1200 frames of the pilot's own run, a probe every 60: steps, hash, obstN / obstNear, armed,
# yields, breaks. Verdicts: C == A to the bit (every tick); B == A to the bit (the C172R yields nothing); B's armed share vs A's.
#   bash ci/obstarm/run.sh <outdir>   -> <outdir>/summary.txt ends in DONE
OUT=${1:-$PWD/ci/obstarm-out}; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
ROOT=$PWD; HC=$(git rev-parse HEAD)
for i in 1 2 3 4 5; do timeout 120 git fetch -q origin +claude/engines-obstarm-A:refs/obstarm/A && break; sleep 15; done
SA=$(git rev-parse refs/obstarm/A); SB=$(git rev-parse HEAD~2); SC=$(git rev-parse HEAD~1)
echo "A $SA | B $SB | C $SC | ci $HC" >> "$S"
for T in A B C; do
  eval SHA=\$S$T; W="$ROOT/../obstarm_$T"; rm -rf "$W"; git worktree add -q --detach "$W" "$SHA" >> "$OUT/wt.log" 2>&1 || { echo "worktree $T FAILED" >> "$S"; continue; }
  # the hash, the same line in all three trees (ci only)
  sed -i 's/  return { steps: H.steps, cg:/  return { hash: obstarmHash(sim), steps: H.steps, cg:/' "$W/flyDiy/src/viewer/sim_host.js"
  cat >> "$W/flyDiy/src/viewer/sim_host.js" <<'EOF'
function obstarmHash(sim) { let h = 0x811c9dc5 >>> 0; for (const arr of [sim.p, sim.v]) { const u = new Uint8Array(new Float64Array(arr).buffer); for (let i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 0x01000193) >>> 0; } } return ('0000000' + h.toString(16)).slice(-8); }
EOF
  echo "$T hash lines: $(grep -c obstarmHash "$W/flyDiy/src/viewer/sim_host.js")" >> "$S"
  (cd "$W/flyDiy" && node tools/build.js > "$OUT/build_$T.log" 2>&1); echo "$T build exit $?" >> "$S"
done
for s in tw_ski HOME w20 w8; do
  for T in A B C; do
    W="$ROOT/../obstarm_$T"
    timeout 2400 node --max-old-space-size=6144 "$ROOT/ci/obstarm/page.js" "$W/flyDiy" --start=$s --out="$OUT/${s}_$T.json" > "$OUT/${s}_$T.log" 2>&1
    echo "== $s $T exit $? $(date +%H:%M:%S)" >> "$S"
  done
  node -e '
    const fs = require("fs"), [o, s] = process.argv.slice(1), R = {};
    for (const T of ["A", "B", "C"]) { try { R[T] = JSON.parse(fs.readFileSync(o + "/" + s + "_" + T + ".json", "utf8")); } catch (e) { R[T] = { fatal: "no file" }; } }
    for (const T of ["A", "B", "C"]) { const r = R[T]; if (r.fatal) { console.log(s + " " + T + " FATAL " + String(r.fatal).split("\n")[0]); continue; }
      const t = r.ticks || [], last = t[t.length - 1] || {}, first = r.p1 && r.p1.stand;
      const share = first && last.steps ? ((last.armedN - first.dmg.armedN) / Math.max(1, last.steps - first.steps)).toFixed(3) : "?";
      console.log(s + " " + T + " | go " + r.go + " | steps " + (first && first.steps) + "->" + last.steps + " | armed share " + share + " | yields " + last.yields + " breaks " + last.breaks + " | end hash " + last.hash);
      console.log("   list/near per s: " + t.map(x => x.obstN + "/" + x.obstNear).join(" ") + (T === "A" ? "" : "") );
      console.log("   nearest at 1 s / 10 s / 20 s: " + [t[0], t[9], t[19]].map(x => x ? x.near.join(",") : "-").join(" | ")); }
    const same = (X, Y) => { const a = (X && X.ticks) || [], b = (Y && Y.ticks) || []; if (!a.length || a.length !== b.length) return "NO TICKS";
      for (let i = 0; i < a.length; i++) { if (a[i].steps !== b[i].steps) return "steps differ at tick " + i + " (" + a[i].steps + " vs " + b[i].steps + ")"; if (a[i].hash !== b[i].hash) return "DIFFER at tick " + i + " (" + a[i].k + " frames)"; } return "SAME (" + a.length + " ticks)"; };
    console.log(s + " C vs A (the control): " + same(R.C, R.A) + " | B vs A: " + same(R.B, R.A));
  ' "$OUT" "$s" >> "$S" 2>&1 || echo "$s no summary" >> "$S"
done
for T in A B C; do git worktree remove --force "$ROOT/../obstarm_$T" >> "$OUT/wt.log" 2>&1; done
echo DONE >> "$S"
