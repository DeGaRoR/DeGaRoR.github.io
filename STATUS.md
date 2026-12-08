# WORKER-3 status (2026-12-08T05:31:18Z)

Alive. Pushes go to claude/ci-results-<id> (hyphen). Last push before this: reds-walk-dmgfabric partial at 05:26 UTC (a 2-hour walk, pushing every 10 min).
At A0's 06:30 (CET) message the walk was stopped (its 62 cached reads kept; it resumes later) and A0's five jobs moved to the front.

## Done (pushed)
| job | ref | branch |
|---|---|---|
| h72-75-a | 35a3dd23d | claude/ci-results-h72-75-a |
| pilot-ws175-a | c84e49fef | claude/ci-results-pilot-ws175-a |
| mapreds-flat-r2 | 327894398 | claude/ci-results-mapreds-flat-r2 |
| pilot-ws175-b | c84e49fef | claude/ci-results-pilot-ws175-b |
| pilot-ws175-c | c84e49fef | claude/ci-results-pilot-ws175-c |
| reds-walk-skis | 243cfc18a | claude/ci-results-reds-walk-skis |
| reds-walk-pod | 243cfc18a | claude/ci-results-reds-walk-pod |
| master-node-e2795-sk3of3 (batches 1-2 of 8, 40 of 147 gates) | e27956091 | claude/ci-results-master-node-e2795-sk3of3 |

## Queue, in run order (all JOB lines received; nothing missing)
1. fleet-probe-sink - claude/scratch-planes-fleet-probes (1e041934c)
2. glass-l1 - claude/planes-glass-allowable (0c1a573db), build
3. ws193-pier-1-e - 087a89728c3b303b0208fab9e95f2a4a448aae8a (087a89728)
4. reds-skis-bless - 491c8afa10427b5cc5af8b45f042546033a312a6 (491c8afa1)
5. pilot-ws175-b2 - claude/spitfire-taxi (39e6c1dc1)
6. reds-walk-dmgfabric - claude/reds-walks (243cfc18a)
7. reds-walk-engconfig - claude/reds-walks (243cfc18a)
8. mapreds-names-ui1 - claude/mapreds-names-wip (0627ec94d)
9. ws258-dock-1 - claude/planes-ws258-dock (cf0797343)
10. world-density-1-2 - claude/world-density-1 (910cc6c90), build
11. ws252-battplace-r2 - claude/planes-ws252 (4287ce3ad), build
12. mapreds-parked-r3 - claude/mapreds-parked-wip (3651afa32)
13. pl-fc-r1c - claude/perf-lead-fcbisect (141b8c418)
14. pl-b-c - claude/perf-world-ceiling (c45db61ac), build
15. pl-r2-b - claude/perf-garage-r2a3a (b111025de)
16. pilot-ws175-a2 - claude/spitfire-taxi (39e6c1dc1)
17. pilot-ws175-c2 - claude/spitfire-taxi (39e6c1dc1)
18. ws193-master-b - 4a565ea1d0c77c12343d3707d2240d701447a733 (4a565ea1d)
19. ws171-snagfloor-g1 - claude/ws171-snagfloor (b0fa78c18), build
20. ws246-mudfx-g2 - claude/ws246-mudfx (19f650ed3)
21. ws246-base-g2 - 3371939fa98e78ab848922beb3b016fb5e9c834f (3371939fa), build
22. master-node-e2795-sk3of3, the remaining 107 gates, 6 per batch

Dropped on request: mapreds-flat-g1/-g2 (replaced by mapreds-flat-r2), ws252-battplace (replaced by -r2), ws233-trio-r2 (dropped by * Planes).
Verdicts follow A0's rule: PASS/FAIL only from the gate's own GATE line; cut/throw/missing = NO VERDICT.
