#!/bin/bash
# REDS job yawgrow-2 (30 Dec, WS-899 for A0): how fast a 2 deg heading error grows on the ground (Cub, stock single, C172;
# idle, couples off, held speed, tail down / up), measured vs the 2-state textbook from the plane's own numbers; Izz vs the
# C172's published; each wheel's share (on the pair + the debug wheel readout, 436de595ab); node only
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "yawgrow-2 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy
node --check ../ci/yawgrow-2/probe.js >> "$S" 2>&1; echo "CHECK probe | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 2400 node ../ci/yawgrow-2/probe.js . > "$OUT/probe.txt" 2>&1; echo "PROBE | exit $?" >> "$S"
sed -n '/^##### SUMMARY/,$p' "$OUT/probe.txt" | cut -c1-330 >> "$S"; grep -m5 -i "error\b\|TypeError\|ReferenceError" "$OUT/probe.txt" | cut -c1-300 >> "$S"
cd ..; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE yawgrow-2" >> "$S"
