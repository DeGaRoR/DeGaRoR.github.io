#!/bin/bash
# REDS WS-582 x WS-561 (never to land), Planes' candidate: the wing + engine STATIONS. Per card, alone (--only), the game
# birth flown as is, then with designBake's values put back at: (all) wings.0.xLE wings.0.place.dx engines.0.x engines.1.x,
# (wing) the two wing paths, (eng) the two engine paths. ARCH_SM prints SM / cgX / xLE / engine x, designBake vs flown.
# Master's built files. Run from the repo root: OUT=ci/<id> bash ci/reds-ws576/run6.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"; cd flyDiy
echo "HEAD $(git rev-parse HEAD)" >> "$O/run.txt"
echo '["wings.0.xLE","wings.0.place.dx","engines.0.x","engines.1.x"]' > "$O/set_all.json"
echo '["wings.0.xLE","wings.0.place.dx"]' > "$O/set_wing.json"
echo '["engines.0.x","engines.1.x"]' > "$O/set_eng.json"
for c in da62 twinBush skymaster pushPull mw5 pittsAlike p38; do
  for mode in game all wing eng; do
    if [ $mode = game ]; then E=""; else E="ARCH_RESTORE_FILE=$O/set_$mode.json"; fi
    env ARCH_ALLGAME=1 ARCH_GAMETAIL=1 ARCH_SM=1 $E timeout 900 node tools/_arch_check.js --only=$c > "$O/${c}_${mode}.log" 2>&1
    a=$(grep -E "(ok|FAIL) +.*the circuit completes" "$O/${c}_${mode}.log" | head -1 | sed -E 's/ +/ /g' | cut -c1-100)
    b=$(grep -E "(ok|FAIL) +.*full stop inside" "$O/${c}_${mode}.log" | head -1 | sed -E 's/ +/ /g' | cut -c1-80)
    s=$(grep -o "ARCH_SM:.*" "$O/${c}_${mode}.log" | head -1 | cut -c1-300)
    echo "$c $mode: $a | $b | $s" >> "$O/run.txt"
  done
done
echo "END 0" >> "$O/run.txt"
