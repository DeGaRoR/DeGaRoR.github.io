#!/bin/bash
S=/tmp/claude-0/s/234689479037/scratchpad; P=$S/lsp; O=$P/r2; cd $S/lf2/flyDiy
st() { echo "$1 | exit $2 | $3 | $(date -u +%FT%TZ)" >> $O/steps.txt; }
a=$(date -u +%FT%TZ); node --max-old-space-size=3500 $P/ls4gear_probe.js file rollout > $O/F2_file.json 2> $O/F2_file.err; st "ls4gear_probe.js file rollout" $? $a
a=$(date -u +%FT%TZ); node --max-old-space-size=3500 $P/ls4gear_probe.js card > $O/F2_card.json 2> $O/F2_card.err; st "ls4gear_probe.js card" $? $a
a=$(date -u +%FT%TZ); ( cat $P/fpart_00 $P/fpart_02 | xargs -d '\n' node --max-old-space-size=3500 $P/defhash.js > $O/h0.jsonl 2> $O/h0.err ) & ( cat $P/fpart_01 $P/fpart_03 | xargs -d '\n' node --max-old-space-size=3500 $P/defhash.js > $O/h1.jsonl 2> $O/h1.err ) & wait; st "defhash.js (2 processes)" 0 $a
touch $O/done
