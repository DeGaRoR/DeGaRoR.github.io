#!/bin/bash
# REDS probe (never to land): ROUNDTRIP + FRAMECOST on the reds tree a97a80985 with suspects taken back out (uncommitted,
# built here). VAR = asis | noroad (perf-roadcull-1's pavement.js + render_world.js back to 7dae9881e) | noderived
# (planes-derived106-1's _cage_gear.js + _cage_ui.js back) | neither (both back = 7dae9881e + roundtrip).
# Run from the repo root of a checkout at the probe branch: OUT=ci/<id> VAR=<v> bash ci/reds-rt/var.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
git checkout -q --detach a97a80985d2789ecd49b5af6e7c3c7a39b8c32f3 && echo "HEAD $(git rev-parse HEAD) VAR $VAR" >> "$O/run.txt"
ROAD="flyDiy/src/viewer/pavement.js flyDiy/src/viewer/render_world.js"; DER="flyDiy/tools/_cage_gear.js flyDiy/tools/_cage_ui.js"
case $VAR in
  noroad) git checkout -q 7dae9881e -- $ROAD ;;
  noderived) git checkout -q 7dae9881e -- $DER ;;
  neither) git checkout -q 7dae9881e -- $ROAD $DER ;;
esac
git status --short | head -8 >> "$O/run.txt"
cd flyDiy && node tools/build.js > "$O/build.log" 2>&1; echo "build exit $? $(grep -oE 'build [0-9a-f]{12}' "$O/build.log" | tail -1)" >> "$O/run.txt"
node -e "const f=require('fs');const a=f.readFileSync('tools/run_gates.js','utf8');const b=a.replace('job.gate.timeout || 1800_000','10800_000');if(a===b)process.exit(9);f.writeFileSync('tools/run_gates_long.js',b)"
node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=ROUNDTRIP > "$O/roundtrip.log" 2>&1; echo "ROUNDTRIP exit $?" >> "$O/run.txt"
node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=FRAMECOST > "$O/framecost.log" 2>&1; echo "FRAMECOST exit $?" >> "$O/run.txt"
grep -hE "^\s*FAIL|^GATE (ROUNDTRIP|FRAMECOST)" "$O/roundtrip.log" "$O/framecost.log" >> "$O/run.txt"
rm -f tools/run_gates_long.js; cd "$R"; git checkout -q -- flyDiy; git clean -qfd flyDiy
echo "END 0" >> "$O/run.txt"
