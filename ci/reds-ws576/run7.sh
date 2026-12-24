#!/bin/bash
# REDS (never to land), A0 24 Dec, "the join moves the main gear on a new plane's birth": per card, alone (--only), the
# game birth as is, then with designBake's gear.x put back (absent -> removed: the frame's CG/rake rule places the mains
# on the JOINED spec), then gear.x + gear.twX. ARCH_SM prints SM/cgX and _geargap's rows. Then _gearseat_probe.js (the
# mains station and the seats, designBake vs birth). Master's built files. From the repo root: OUT=ci/<id> bash ci/reds-ws576/run7.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"; cd flyDiy
echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
echo '["gear.x"]' > "$O/set_gx.json"
echo '["gear.x","gear.twX"]' > "$O/set_gxtw.json"
for c in da62 twinBush skymaster pushPull mw5 pittsAlike p38; do
  for mode in game gx gxtw; do
    if [ $mode = game ]; then E=""; else E="ARCH_RESTORE_FILE=$O/set_$mode.json"; fi
    env ARCH_ALLGAME=1 ARCH_GAMETAIL=1 ARCH_SM=1 $E timeout 900 node tools/_arch_check.js --only=$c > "$O/${c}_${mode}.log" 2>&1
    a=$(grep -E "(ok|FAIL) +.*the circuit completes" "$O/${c}_${mode}.log" | head -1 | sed -E 's/ +/ /g' | cut -c1-100)
    b=$(grep -E "(ok|FAIL) +.*full stop inside" "$O/${c}_${mode}.log" | head -1 | sed -E 's/ +/ /g' | cut -c1-80)
    s=$(grep -o "ARCH_SM:.*" "$O/${c}_${mode}.log" | head -1 | cut -c1-200)
    h=$(grep -E "^ +flown \| half tanks" "$O/${c}_${mode}.log" | head -1 | sed -E 's/ +/ /g' | cut -c1-260)
    echo "$c $mode: $a | $b | $s" >> "$O/run.txt"; echo "    $h" >> "$O/run.txt"
  done
done
echo "== _gearseat_probe" >> "$O/run.txt"
timeout 1800 node tools/_gearseat_probe.js da62 twinBush skymaster pushPull mw5 pittsAlike p38 >> "$O/run.txt" 2>&1; echo "probe exit $?" >> "$O/run.txt"
echo "END 0" >> "$O/run.txt"
