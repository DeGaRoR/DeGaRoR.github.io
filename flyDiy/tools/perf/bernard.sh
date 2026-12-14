#!/bin/bash
# bernard.sh - BERNARD, THE BENCHMARK OF THE WEEK OF 6 DEC 2026 (WS-214; PERF-LEAD; approved by A0 for the user, 6 Dec).
# Reported BESIDE SUZANNE (master 9d0b8bbeb, HOTFIX 2 of 26 Nov - the user's baseline of 29 Nov), as MEDIANS (the user's rule).
#
# THE DEFINITION - the same benchmark every run. Change a line of it and the series starts again (a new name, not Bernard).
#   THE AEROPLANE  the Cessna 172R T-RUEX, builds/cessna172r_2026-11-08.json (the user, 29 Nov: "benchmarks should use realistic
#                  planes, like the Cessna T-RUEX"), seeded as the working build before the page (byte-identical on Suzanne).
#   THE BOX        the user OFF the box; a GPU slot booked by * A0 Assist; this script holds the GPU lock and the CPU tokens for
#                  its whole window (a timing run: nothing beside it); headed Chrome at 5120x1440 (the user's screen), DPR 1.
#   THE TREES      a BUILT tree each (served read-only): the one measured, and Suzanne's (git worktree at 9d0b8bbeb), each run
#                  the same day on the same box, so the pair is read side by side.
#   THE REPS       3 a tree (the medians); a part that failed is re-run, never averaged in.
#   (c) THE COLD FIRST VISIT (Suzanne's B1 / B1w / B1p): tools/perf/load_matrix.sh, one row: a fresh profile (cold), headed
#       5K, the Cessna seeded, ?recgpu=pass:4, --rollout: the page -> the garage on screen (s), the world ready behind the garage
#       (FLYDIY_LAB.gfS.ms, s), the programs linked, Go -> flying (s).
#   (b) THE GARAGE WHILE THE WORLD LOADS (WS-211), in that same load (its flight recorder): over the garage's frames (not the
#       boot's), the frames over 100 ms and over 250 ms, the worst frame, the long tasks >= 200 ms and the worst.
#   (a) THE APPROACH (WS-210 / the user: "FPS overall and especially on approach"): tools/perf/bernard_approach.js - the Cessna
#       flying at HOME, the preset 'gamer', the free eye along HOME's runway axis 900 m out -> the threshold, 60 -> 5 m AGL,
#       1.33 m a frame (40 m/s at 30 fps), 700 frames; by band (30-60 m, under 30 m): frame ms median / p95, % frames at 30 fps
#       (dt < 40 ms), GPU ms median / p90 (the recorder's timer query), CPU work median, draws, triangles.
#   B3  THE 8-MINUTE CESSNA JOURNEY (Suzanne's B3, kept for continuity): tools/flight_script.js journey_first8_cessna.json,
#       headed 5120x1271, read by tools/perf/user_log.py: seconds at 29+ fps (world), frames over 100 ms, GPU median / p90.
#
# Usage:  bash tools/perf/bernard.sh <BUILT parent dir> <label> <out dir> [reps 3] [parts c,a,b3]   ((b) comes with (c))
#         node tools/perf/bernard_read.js --compare <out dir A> <out dir B> --md <file>              (the side-by-side)
#   e.g.  bash tools/perf/bernard.sh D:/Dev/_wt/perf-suzanne suzanne D:/Dev/flydiy-notes/evidence/bernard/<day>/suzanne
#         bash tools/perf/bernard.sh D:/Dev/_wt/perf-master master D:/Dev/flydiy-notes/evidence/bernard/<day>/master
#   BERN_AA=msaa bash tools/perf/bernard.sh ... 1 a  - a CONFIRM pass of (a) with the anti-aliasing row set over the preset's (label it apart)
# Run with the cwd in this tree's flyDiy (the tools are this tree's; --repo / the rows serve the measured tree).
BUILT=$1; LABEL=$2; OUT=$3; REPS=${4:-3}; PARTS=${5:-c,a,b3}
[ -d "$BUILT/flyDiy" ] && [ -n "$LABEL" ] && [ -n "$OUT" ] || { sed -n 2,36p "$0"; exit 2; }
mkdir -p "$OUT"; LOG="$OUT/bernard.log"
say() { echo "[$(date +%H:%M:%S)] $*" | tee -a "$LOG"; }
CESSNA=builds/cessna172r_2026-11-08.json
BL=/d/Dev/DeGaRoR.github.io/flyDiy/tools/perf/boxlock.sh; WHO=PERF-LEAD
TK=D:/Dev/flydiy-notes/cpu_tokens
trap 'bash $BL drop gpu $WHO; rm -f $TK/PERF-LEAD_bern*.tok' EXIT
bash $BL take gpu $WHO "BERNARD ($LABEL)" || { say "no GPU lock: not run"; exit 3; }
# ALL THE CPU TOKENS for the window (a timing run: nothing starts beside it) - pid-bound, so they go with this script
for k in 1 2 3 4; do echo "PERF-LEAD $(date +%H:%M:%S) pid=$$ BERNARD $LABEL (timing: all tokens)" > "$TK/PERF-LEAD_bern$k.tok"; done
say "BERNARD $LABEL: $BUILT ($(cut -c1-60 "$BUILT/flyDiy/version.json")), reps $REPS, parts $PARTS"
# RESUME (KEVIN, 14 Dec): a part that ended well leaves done_<part> in its rep; a run stopped (the user back) re-runs only the parts
# without one, the stopped part's leftovers cleared first. BERN_REPS="2 3" picks the reps. The definition is unchanged.
for i in ${BERN_REPS:-$(seq 1 "$REPS")}; do
  R="$OUT/rep$i"; mkdir -p "$R"
  if [[ ",$PARTS," == *",c,"* ]] && [ ! -e "$R/done_c" ]; then
    rm -rf "$R"/c_* "$R"/profile_new_* "$R"/summary.txt "$R"/srv.log "$R"/briefs.txt
    echo "c_${LABEL}_$i ; $BUILT ; recgpu=pass:4 ; new ; H5K ; --rollout --rollout-watch 60 --rollout-secs 200 --seed-build $CESSNA --init-file tools/perf/bench_b12_init.js" > "$R/rows.txt"
    LM_HELD=1 LM_NOTOK=1 LM_COOL=90 LM_AFTER=160 LM_SECS=420 LM_EST=60 bash tools/perf/load_matrix.sh "$R/rows.txt" "$R" 15 2>&1 | grep "server:\|NOT RUN\|FAILED\|^c_" | cut -c1-240 | tee -a "$LOG"
    ls "$R"/c_*.flightlog.json >/dev/null 2>&1 && grep -q "load [0-9.]* s" "$R/summary.txt" 2>/dev/null && touch "$R/done_c"
  fi
  if [[ ",$PARTS," == *",a,"* ]] && [ ! -e "$R/done_a" ]; then
    rm -f "$R/approach.json"
    say "rep $i (a) the approach"
    timeout 960 nice -n 0 node tools/perf/bernard_approach.js --repo "$BUILT" --out "$R/approach.json" --label "$LABEL" ${BERN_AA:+--aa $BERN_AA} > "$R/approach.log" 2>&1
    tail -2 "$R/approach.log" | cut -c1-240 | tee -a "$LOG"
    node -e "const J=require(process.argv[1]);process.exit(J.bands&&!J.error?0:1)" "$(cygpath -w "$R/approach.json" 2>/dev/null || echo "$R/approach.json")" 2>/dev/null && touch "$R/done_a"
  fi
  if [[ ",$PARTS," == *",b3,"* ]] && [ ! -e "$R/done_b3" ]; then
    rm -rf "$R/b3"
    say "rep $i B3 the journey"; mkdir -p "$R/b3"
    timeout 900 node tools/flight_script.js tools/flight_scripts/perf/journey_first8_cessna.json --runner page --headed --live --size 5120x1271 --repo "$BUILT" --q "recring=131072" --out "$R/b3" --cap 840 > "$R/b3.out" 2>&1
    tail -2 "$R/b3.out" | cut -c1-200 | tee -a "$LOG"
    ls "$R"/b3/*.flightlog.json >/dev/null 2>&1 && touch "$R/done_b3"
  fi
done
node tools/perf/bernard_read.js "$OUT" | tee -a "$LOG"
say "BERNARD $LABEL end"
