# 3b/3c on /workspace/wt/fc (the 20 cards written by the probe --into, = out/cards + out/cards_REFORMATTED)
cd /workspace/wt/fc/flyDiy; O=/workspace/wt/tm/ci/deform-fleetcut/out
( node tools/_sizing_rule_check.js --jobs=2 > $O/sizingrule.txt 2>&1; echo "exit $?" >> $O/sizingrule.txt ) &
( node tools/_realband_check.js --selftest --jobs=2 > $O/realband.txt 2>&1; echo "exit $?" >> $O/realband.txt ) &
wait; echo DONE3 > $O/DONE3
