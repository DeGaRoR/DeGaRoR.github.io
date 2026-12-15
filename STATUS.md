2026-12-15T16:19:12Z
RUNNING: a0-181v since 2026-12-15T15:31:44Z (ARCHETYPES, 4 shards, master; 2/4 done) + light beside it: pilot-t42-ws333 (running), then boatlab-gates-2, pilot-w11b
QUEUE PLACES: HEAVY: 1 a0-181v (running) / 2 engunits-e1-2 (full run) / 3 townppl1 / 4 gaugecull-b6 / 5 gaugecull-b5 batch 2 / 6 cabindraws-5 parts 1+2 / 7 fwide4 (replaces fwide3) / 8 planes-arch2 / 9 engunits-e0-2 / 10 floatkit-2 / 11 planes-ws347-tow / 12 planes-matshare-1 / 13 gaugecull-m5 / 14 cabinfar-5 (ref 146a42a80) / 15 cabindraws-5 part 3 / 16 planes-ws332-r1-b5 / 17 planes-ws332-r1-m5   LIGHT, beside: pilot-t42-ws333 (running) / boatlab-gates-2 (291d348ac) / pilot-w11b

WORKER-5: node v22.23.5, 4 CPUs, 15 GiB RAM, no swap. One heavy job at a time.

Finished jobs:
Note 15:35Z: the disk allowance ran out with full checkouts (3.8 GB each); worktrees are now sparse (flyDiy/ only, + ci/ for engunits) and made just before each job. No job lost.
Note 15:45Z: gaugecull-b6 is GAUGECULL only on 9bbee7c80; gaugecull-b5 batch 2 is 11 other gates on 77df17245, so b6 does not replace it: b5 batch 2 runs right beside b6 (owner's word).

- gaugecull-b5 batch 1 (GAUGECULL): FAIL (2), 798 s, pushed; batch 2 pending
- a0-drive1: branch DRIVE-TRIP FAIL (TRIP row), VEHICLE PASS, CARS PASS; master all 3 PASS. Pushed.
- fwide3: dropped unrun, replaced by fwide4 (owner's word)
- pilot-w11: exit 0, the OLD side (tools_old) threw STALE CORE in both passes, NEW side printed. Pushed.
- a0-drive2: VEHICLE, DRIVE-TRIP, CARS PASS; TOW FAIL (ALTIPORT, same row as master a0-181m). Pushed.
- pilot-w2why: exit 0, 16 lines, pushed.
- boatlab-gates-1: b BOATLAB NO VERDICT (prints 'GATE BOATLAB PASS' without colon, 78 ok 0 failed), PARTS FAIL, BUILT PASS, COMMITHYGIENE PASS; m PARTS FAIL; PARTS FAIL rows identical (1672 vs 1695 both). Pushed.
- engunits-e1-2 smoke part: smoke exit 0, GATE ENGUNITS: PASS (--no-ab). Pushed as partial; full run queued.
- ring-census (9a82c2cff): DONE, 7 viewpoints x 3 tolerances, 13 s. Pushed.
