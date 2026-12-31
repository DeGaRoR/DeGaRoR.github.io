#!/bin/bash
# REDS job birdq-3 (FLIGHTQ base red, REDS 31 Dec): WHICH COMMIT MADE THE BIRDMAN REJECT ITS TAKE-OFF. GATE FLIGHTQ part 4 flies
# tools/fixtures/test_copies/build_v10_birdman_2026-09-18.json through makePilot and wants it to fly badly; on master it comes
# back 'rejected-takeoff' with an empty quality (never airborne). git bisect --first-parent from WS-088 4ab59993cf (the row
# written, good) to this job's parent (master, bad), in a separate worktree; each step builds the core and flies bird.js
# (exit 0 flew, 1 never left the ground, 125 skip). Both ends are flown first: if they do not disagree there is nothing to
# bisect and it says so. node + git only, no Chrome.
# birdq-3 = birdq-1 with the range cut to WS-088 .. 72ca00452a (16 Dec, already rejected) and the checkout made safe: birdq-1's
# bisect stopped at its second checkout ('local changes to HANDOVER.md, index.html would be overwritten'): now --no-checkout,
# each step checks BISECT_HEAD out with -f and resets --hard after.
# birdq-3 = birdq-2 with every git command of a step run as git -C <worktree root> (REDS read W6: birdq-2's checkout, run after
# cd flyDiy, wrote the commit's tree INTO flyDiy/, so all 433 steps skipped on a missing tools/build.js); build.js checked first.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/birdq-3"; BAD=72ca00452a30ec7ce1454102dc15a0933dd84f73; GOOD=4ab59993cf   # bad: birdq-1's first step (16 Dec, rejected)
echo "birdq-3 HEAD $(git rev-parse HEAD) bad(birdq-1 step 1) ${BAD:0:10} good(WS-088) $GOOD node $(node -v) git $(git --version | cut -d' ' -f3) nproc $(nproc)" > "$S"
[ "$(git rev-parse --is-shallow-repository)" = true ] && { git fetch -q --unshallow origin 2>>"$S"; echo "unshallowed | exit $?" >> "$S"; }
git cat-file -e "$GOOD^{commit}" 2>/dev/null || { echo "GOOD $GOOD not in this clone - stop" >> "$S"; echo "DONE birdq-3" >> "$S"; exit 0; }
WT="${TMPDIR:-/tmp}/birdq-wt-$$"; git worktree add -q --detach "$WT" "$BAD" 2>>"$S" || { echo "worktree add failed - stop" >> "$S"; echo "DONE birdq-3" >> "$S"; exit 0; }
cat > "$OUT/step.sh" <<STEP
#!/bin/bash
# every git command from the worktree's ROOT (git -C): birdq-2 ran them after cd flyDiy and the commit's tree landed IN flyDiy/
G="git -C $WT"
if \$G rev-parse -q --verify BISECT_HEAD >/dev/null; then \$G checkout -f -q --detach BISECT_HEAD || exit 125; fi; \$G clean -fdq
c=\$(\$G rev-parse --short=10 HEAD); echo "=== \$c \$(\$G log -1 --format='%ci %s' | cut -c1-150)" >> "$OUT/steps.txt"
[ -f "$WT/flyDiy/tools/build.js" ] || { echo "  SKIP no flyDiy/tools/build.js in the worktree (\$(ls "$WT/flyDiy" 2>&1 | head -3 | tr '\n' ' '))" >> "$OUT/steps.txt"; exit 125; }
cd "$WT/flyDiy" || exit 125
rm -rf tools/.joincache; timeout 600 node tools/build.js > "$OUT/build_last.log" 2>&1; b=\$?
if [ \$b -ne 0 ]; then echo "  SKIP build exit \$b: \$(tail -2 "$OUT/build_last.log" | cut -c1-200)" >> "$OUT/steps.txt"; \$G reset -q --hard; \$G clean -fdq; exit 125; fi
timeout 900 node "$P/bird.js" . > "$OUT/bird_last.txt" 2>&1; r=\$?; sed 's/^/  /' "$OUT/bird_last.txt" | cut -c1-900 >> "$OUT/steps.txt"; echo "  exit \$r" >> "$OUT/steps.txt"
\$G reset -q --hard; \$G clean -fdq
[ \$r -eq 0 ] || [ \$r -eq 1 ] || [ \$r -eq 125 ] || r=125
exit \$r
STEP
chmod +x "$OUT/step.sh"
end() { git -C "$WT" checkout -f -q --detach "$1" && bash "$OUT/step.sh"; }
end "$BAD"; rb=$?; echo "END bad ${BAD:0:10} | exit $rb (0 flew, 1 never airborne)" >> "$S"; tail -5 "$OUT/steps.txt" | cut -c1-400 >> "$S"
end "$GOOD"; rg=$?; echo "END WS-088 $GOOD | exit $rg" >> "$S"; tail -5 "$OUT/steps.txt" | cut -c1-400 >> "$S"
if [ $rb -eq 1 ] && [ $rg -eq 0 ]; then
  cd "$WT" && git bisect start --no-checkout --first-parent "$BAD" "$GOOD" >> "$OUT/bisect.txt" 2>&1 && git bisect run bash "$OUT/step.sh" >> "$OUT/bisect.txt" 2>&1
  echo "BISECT | exit $?" >> "$S"; grep -E "is the first bad commit|There are only 'skip'ped|first bad" -A3 "$OUT/bisect.txt" | cut -c1-300 >> "$S"
  git bisect log > "$OUT/bisect_log.txt" 2>&1
  fb=$(grep -oE "^[0-9a-f]{40} is the first bad commit" "$OUT/bisect.txt" | cut -c1-40)
  [ -n "$fb" ] && { git show --stat --format='%H%n%ci%n%s%n%n%b' "$fb" | head -40 > "$OUT/first_bad.txt"; head -40 "$OUT/first_bad.txt" | cut -c1-300 >> "$S"; grep -B1 -A8 "=== ${fb:0:10}" "$OUT/steps.txt" | cut -c1-600 >> "$S"; }
  git bisect reset -q 2>/dev/null
else echo "NO BISECT: the ends do not disagree (master $rb, WS-088 $rg)" >> "$S"; fi
cd "$R"; git worktree remove --force "$WT" 2>/dev/null; echo "DONE birdq-3" >> "$S"
