# WORKER-1 status, 2026-12-08T07:03:00Z

Out branches: claude/ci-results-<id> (hyphen). Jobs run detached and push when they end; summary.txt verdicts come from the runner's own table (CUT = the runner's timeout, THROW = a crash without a verdict).

## Running
- pilot-probes-1 since 07:02:29Z

## Queue, in order
- mapreds-names-r4  ref=ef4450cf3
- ws193-master-c  ref=4a565ea1d
- ws240-order  ref=claude/planes-ws240 build
- world-ground-s0-3  ref=claude/world-ground-s0
- deform-fabric-1  ref=claude/deform-fabric-repin build
- deform-settle-diag-1  ref=claude/deform-settle-diag build
- wreck-sinks-2  ref=claude/planes-wreck-sinks-2 build
- wreck-sinks-2-base  ref=b360116ba
- then the baseline master-node-e2795-sk1of3: 109 gates left, in 8-gate batches, a push after each

## Pushed (claude/ci-results-<id>)
deform-dmg-a, deform-dmg-b, deform-dmg-c, ew28-derived, fleet-probe-boomload, h72-75-b, mapreds-names-r3, mapreds-nv-1, mapreds-parked-m1, mapreds-parked-r2, piers-premlake-1, pl-b-a, pl-fc-r1a, pl-r2-a, pl-wt-a, pl-wt-d, pod-datum-2, pod-datum-base, reds-derived-9, reds-repin-1, reds-twski-ab, reds-walk-poddatum, reds-walk-takeoff, world-density-1-1, ws193-pier-1, ws193-pier-1-c, ws240-strike, ws246-base-g1, ws193-pier-1 (results.txt), reds-repin-1, h72-75-b

## Dropped / moved
- reds-walk-engconfig/-stolbuilds/-pod/-skis/-dmgfabric (REDS 22:40), reds-walk-boothard (REDS), mapreds-parked-b1 (-> r2), pod-datum-1 (-> pod-datum-2), pilot-ws175-b2 (WORKER-3 has it)

## Not received here
- names-shown-1 UISMOKE re-run (no JOB line reached WORKER-1)
