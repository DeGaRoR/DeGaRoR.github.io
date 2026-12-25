cd /workspace/wt/tm/ci/deform-skislope
H=$(head -1 ctable.txt)
NFO=$(sed -n 's/.*FIX-only red rows: \([0-9]*\).*/\1/p' ctable.txt | head -1)
{ echo "$1 A fix 9 PASS / 2 FAIL, base 8 PASS / 3 FAIL | B up8-minus-flat decel fix +3.00 (bands 2-3: +0.77 / +0.78) vs base +0.28; parked slide fix 796.76 m vs base 0 m | C FIX-only red rows: $NFO"
  echo; cat summaryAB.txt; echo
  echo "C) THE CORE BATTERY, FIX vs BASE (node only). The node list is classify.js's (a static read of each core gate's require/spawn chain): 423 NODE run;"
  echo "   NOT RUN: 28 SKIPPED-BROWSER ($(grep -P '\tBROWSER' class_fix.txt | cut -f1 | tr '\n' ' '))"
  echo "   and 6 SKIPPED-TIMING ($(grep -P '\tTIMING' class_fix.txt | cut -f1 | tr '\n' ' ')): the verdict compares a real clock to a ceiling."
  echo "   Run: 10 chunks of ~45 gates (C_chunk_*), both trees at once, --jobs=2 each; INSTANT alone --jobs=1, one side at a time (PASS on both: 981 s / ~16 min);"
  echo "   the gates whose child was OOM-killed or CUT in the chunks re-run --jobs=1 (R1_*.log both trees at once, then R2_*.log one tree at a time), and that verdict replaces the chunk's."
  echo; cat cnotes.txt; echo; cat ctable.txt; } > summary.txt
