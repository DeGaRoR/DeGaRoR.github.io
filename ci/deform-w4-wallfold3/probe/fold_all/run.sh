S=/tmp/claude-0/s/234689479037/scratchpad; P=$S/probe
cd $S/j9/flyDiy && node $P/mk7.js tools/_dmg_wall_study.js tools/_probe_wall4.js || exit 9
date -u +%FT%TZ > $P/f9_start
for kc in cub:trunk-0,trunk-2.5,taxi,noseover,nosein jodel:trunk-0,trunk-2.5,taxi,noseover,nosein metal:trunk-0,trunk-2.5,taxi,noseover,nosein floats:nosein-water twinFloats:nosein-water; do
  k=${kc%%:*}; c=${kc#*:}
  ( FLYDIY_CERT=1 node --max-old-space-size=6144 tools/_probe_wall4.js --build $k --cases $c --schemes base,inh --out $P/f9_study_$k.json --probe $P/f9_$k.json > $P/f9_$k.log 2>&1; echo $? > $P/f9_$k.exit ) &
  while [ $(jobs -r | wc -l) -ge 3 ]; do sleep 5; done
done
wait
for k in cub jodel metal floats twinFloats; do echo "$k exit $(cat $P/f9_$k.exit)"; done > $P/f9_exits
date -u +%FT%TZ > $P/f9_end
rm -f tools/_probe_wall4.js
