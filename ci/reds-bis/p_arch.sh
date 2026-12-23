#!/bin/bash
# bisect probe (run in flyDiy/): one ARCHETYPES card. ARCH=<key> NAME=<card name, e.g. Caravan-alike>
# bad = "FAIL   <NAME>: the circuit completes" (or its full-stop row); good = both ok; 125 = the card never flew
node tools/_arch_check.js --only=$ARCH > /tmp/reds-bis/arch.log 2>&1
cat /tmp/reds-bis/arch.log | grep -vE "^\s*$" | tail -60
grep -qE "(ok|FAIL) +$NAME: the circuit completes" /tmp/reds-bis/arch.log || exit 125
grep -qE "FAIL +$NAME: (the circuit completes|full stop inside)" /tmp/reds-bis/arch.log && exit 1
exit 0
