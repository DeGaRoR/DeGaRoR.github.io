cd /workspace/wt/tm/ci/deform-skiplough-gates
NFO=$(sed -n 's/.*FIX-only red rows: \([0-9]*\).*/\1/p' ctable.txt | head -1)
{ echo "$1 A fix 9 PASS / 2 FAIL, base 9 PASS / 2 FAIL | B FIX-only red rows: $NFO (SKIS, the A row - a core gate; 0 in any other core gate)"
  echo; echo "FIX = claude/deform-skiplough-wip2 f57a00a72d (the brief's SHA; the branch has since moved to 044452ac9, NOT tested). BASE = master 9bc7a13a5. See meta.txt."
  echo; cat summaryA.txt; echo
  echo "B) THE CORE BATTERY on FIX (node only), BASE REUSED from deform-skislope's C base run (same master 9bc7a13a5), with the re-runs listed in the notes."
  echo "   classify.js on the FIX tree = skislope's classes: 423 NODE run."
  echo "   NOT RUN: 28 SKIPPED-BROWSER ($(grep -P '\tBROWSER' class_fix.txt | cut -f1 | tr '\n' ' '))"
  echo "   and 6 SKIPPED-TIMING ($(grep -P '\tTIMING' class_fix.txt | cut -f1 | tr '\n' ' ')): their verdict compares a real clock to a ceiling."
  echo "   Run: skislope's 10 chunks (minus MUDLADDER, in A) + C_chunk_10 (TOW, MICRO), --jobs=2 on one tree; INSTANT alone at --jobs=1 (PASS)."
  echo; cat cnotes.txt; echo; cat ctable.txt; } > summary.txt
