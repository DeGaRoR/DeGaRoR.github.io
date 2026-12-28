#!/usr/bin/env bash
# surfid-4d (* Engines · heat, 28 Dec 2026): the two asks A0 added after surfid-4c was placed, apart so they land early.
#   A = this tree (claude/engines-surf-2 a4ec69232f + ci), built fresh; raster env unset for the job, =1 for the runs.
#   1. PROFILES (INFO, first): the w15 departure (C172, DC-3) and HOME's C172 - CPU self time per 10 s of the taxi and per
#      phase, the ground pass's counts (prof_ad.js): what the Plateau's step is made of (the 1060's 14.2 ms, the 3080's 0.95).
#   2. low50 AT HOME (A0: "if they're the same as without it, the mutant never ran"): A's core 0.5 m low (marker low50), the
#      home C172 flight; its hash against A's own (surfid-4: a1ee7f22614954ff) and the ground pass's counts per window
#      against surfid-4's A (new) and B (old) rows, printed. INFO for the reading; the marker is checked.
#   bash ci/surfid4/run4d.sh <abs out dir>
set -u
unset FLYDIY_GROUND_RASTER FLYDIY_MAXRECT SURF_GMTIME
OUT="${1:?out dir}"; mkdir -p "$OUT/prof" "$OUT/tM"; S="$OUT/summary.txt"; : > "$S"
ROOT="$(git rev-parse --show-toplevel)"; CI="$ROOT/ci/surfid4"; A="$ROOT/flyDiy"
echo "A $(git -C "$ROOT" rev-parse HEAD)" | tee -a "$S"
(cd "$A" && node tools/build.js > "$OUT/build_A.log" 2>&1); echo "build A exit $?" | tee -a "$S"
C172=builds/cessna172r_2026-11-08.json; DC3=builds/candidates/dc3_2026-10.json
for pc in "w15 $C172 w15_C172" "w15 $DC3 w15_DC3" "HOME $C172 HOME_C172"; do set -- $pc
  (cd "$A" && FLYDIY_GROUND_RASTER=1 timeout 3000 node --max-old-space-size=4000 "$CI/prof_ad.js" . "$1" "$2" "$OUT/prof" "$3") > "$OUT/prof/$3.log" 2>&1
  echo "== PROFILE $3 (exit $?)" | tee -a "$S"; grep -vE "^PROF " "$OUT/prof/$3.log" | cut -c1-260 | tee -a "$S"; grep -E "^PROF " "$OUT/prof/$3.log" | cut -c1-900 | tee -a "$S"; done
CORE="$A/tools/flight_core.js"; SHA0=$(sha1sum "$CORE" | cut -c1-40); cp "$CORE" "$OUT/core_A.bak"
node -e '
const fs=require("fs"),f=process.argv[1];let s=fs.readFileSync(f,"utf8");
const a="  return m === -Infinity ? m : m + MR_EPS;",n=s.split(a).length-1;if(n!==1){console.log("MUT-ANCHOR x"+n);process.exit(3)}
s=s.split(a).join("  return m === -Infinity ? m : m - 0.5;")+"\n;globalThis.__SURF_MUT = \"low50\";\n";fs.writeFileSync(f,s);console.log("doctored (0.5 m low) + marker low50")' "$CORE" > "$OUT/mut.doc" 2>&1; echo "low50 at HOME: $(cat "$OUT/mut.doc")" | tee -a "$S"
if grep -q doctored "$OUT/mut.doc"; then
  (cd "$A" && FLYDIY_STALE_OK=1 FLYDIY_GROUND_RASTER=1 SURF_GMTIME=1 timeout 3000 node --max-old-space-size=4000 "$CI/surf_traj.js" . "home:$C172" "$OUT/tM/home_C172.json") > "$OUT/tM.log" 2>&1
  node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));const A={parked:405,DEPART:405,TAXI:405,STOP:405,HOLD:405,ROLL:396},B={parked:405,DEPART:405,TAXI:656,STOP:405,HOLD:405,ROLL:396};
console.log("low50 HOME C172: mut "+j.mut+(j.err?" ERR "+j.err.split("\n")[0]:"")+" | hash "+String(j.hash).slice(0,16)+" ("+(String(j.hash).startsWith("a1ee7f22614954ff")?"the same as A - the flight did not change":"DIFFERENT from A a1ee7f22614954ff - the doctored ceiling reached the flight")+")");
console.log("GND low50 HOME C172 | "+Object.keys(j.gnd||{}).map(w=>w+" read "+j.gnd[w].sampled+(A[w]!==undefined?" (A "+A[w]+", B "+B[w]+")":"")).join(", ")+" | groundMaxRect "+JSON.stringify(j.gm))' "$OUT/tM/home_C172.json" | cut -c1-900 | tee -a "$S"
fi
cp "$OUT/core_A.bak" "$CORE"; [ "$(sha1sum "$CORE" | cut -c1-40)" = "$SHA0" ] && echo "A's core restored" | tee -a "$S" || echo "ERROR A's core NOT restored" | tee -a "$S"
echo DONE | tee -a "$S"
