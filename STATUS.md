# WORKER-1 status, 2026-12-08T11:56:48Z

Out branches: claude/ci-results-<id> (hyphen). Jobs run detached and push when they end; summary.txt verdicts come from the runner's own table (CUT = the runner's timeout, THROW = a crash without a verdict).

## Running
- pilot-rolltoe-b since 11:56:43Z

## Queue, in order
- wreck-sinks-2-base  ref=b360116ba
- fleet-probe-bisect  ref=91817a1d7
- ws240-gates  ref=claude/planes-ws240
- piers-fc-wip2  ref=4451e6efc
- ew30-instant  ref=a4c05f54c build
- then the baseline master-node-e2795-sk1of3: 109 gates left, in 8-gate batches, a push after each

## Pushed (claude/ci-results-<id>)
deform-dmg-a, deform-dmg-b, deform-dmg-c, deform-fabric-1, deform-settle-diag-1, ew28-derived, fleet-probe-boomload, fleet-probe-members, h72-75-b, mapreds-names-r3, mapreds-names-r4, mapreds-nv-1, mapreds-parked-m1, mapreds-parked-r2, piers-premlake-1, pilot-master-c, pilot-probes-1, pilot-probes-2, pilot-rolltoe-1, pl-b-a, pl-fc-r1a, pl-r2-a, pl-wt-a, pl-wt-d, pl-wt-e, pod-datum-2, pod-datum-base, reds-derived-9, reds-repin-1, reds-twski-ab, reds-walk-poddatum, reds-walk-takeoff, world-density-1-1, world-ground-s0-3, wreck-sinks-2, ws193-master-c, ws193-pier-1, ws193-pier-1-c, ws240-order, ws240-strike, ws246-base-g1

## Dropped / moved
- reds-walk-engconfig/-stolbuilds/-pod/-skis/-dmgfabric (REDS 22:40), reds-walk-boothard (REDS), mapreds-parked-b1 (-> r2), pod-datum-1 (-> pod-datum-2), pilot-ws175-b2 (WORKER-3 has it)

## Not received here
- names-shown-1 UISMOKE re-run (no JOB line reached WORKER-1)
