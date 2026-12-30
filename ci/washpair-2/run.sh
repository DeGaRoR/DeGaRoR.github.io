#!/bin/bash
# REDS job washpair-2 (30 Dec, WS-899 for A0): does counter-rotation cancel, is a wing twin's fin out of the wash - the stock
# single and the PLAIN push-pull with its centreline fin (counter-rotating as built + forced same hand), hands-off, swirl as is and
# FLYDIY_SWIRL=new (claude/pilot-swirltry-1 = rudassist-1f + Engines' swirlnew-1); node only
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "washpair-2 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
node --check ../ci/washpair-2/probe.js >> "$S" 2>&1; echo "CHECK probe | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"; tail -1 "$OUT/build.log" | cut -c1-200 >> "$S"
timeout 2400 node ../ci/washpair-2/probe.js . > "$OUT/probe.txt" 2>&1; echo "PROBE | exit $?" >> "$S"
sed -n '/^##### SUMMARY/,$p' "$OUT/probe.txt" | cut -c1-300 >> "$S"; grep -m5 -i "error" "$OUT/probe.txt" | cut -c1-300 >> "$S"
cd ..; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE washpair-2" >> "$S"
