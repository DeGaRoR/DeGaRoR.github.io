# ci-results-pilotreds-recut-b1

The re-cut of pilotreds-1 onto brutus-3 (6365c00b1), gated side by side in one cloud container, --jobs 2, 31 gates:
ALTIPORT ARCHETYPES DESTTO GLIDE IMPHOLD LINEUP PILOT PILOTACT PILOTCANFLY PILOTMATRIX PILOTS SEAPLANE SLOPE STOL TAILWHEEL
TAKEOFF TAXICLEAR TOUR TOW TOWNKIT ULTRALIGHT UNIFY WATERTANK WS109 SKISARDENT SKIS SKISFLY ROUTE RADIALDIV DMGTYRE APSMOOTH

- base_6365c00b1.log: brutus-3's tip. Its RADIALDIV was killed by an OOM ((exit code null), two batteries ran at once for a
  while); base_6365c00b1_radialdiv_rerun.log is RADIALDIV alone: FAIL (2), mosquito / mosquito_1 airborne inside 300 s.
- branch_28b5a89f6.log: battery 1, the re-cut with 2d2ddfd82 skipped. compare_base_vs_28b5a89f6.txt: per gate.
- branch_692242b3e.log: battery 2, the re-cut with 2d2ddfd82 back (both laws, beside FLARE-RISE 5) - the pushed
  claude/pilotreds-1-recut. compare_base_vs_692242b3e.txt. Its TOUR shard 1 hit the gate's 3600 s timeout under the 4-wide
  load (no OOM) and is being re-run alone.
- compare lines: SAME/DIFF per gate, the FAIL rows only one side has ("base only" / "branch only").
