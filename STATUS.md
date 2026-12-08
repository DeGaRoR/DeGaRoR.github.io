# WORKER-1 status, 2026-12-08T18:08:33Z

Out branches: claude/ci-results-<id> (hyphen). Jobs run detached and push when they end; summary.txt verdicts come from the runner's own table (CUT = the runner's timeout, THROW = a crash without a verdict).

## Running
- pilot-master-tour0 since 16:28:03Z
- last progress: 
- gate lines so far: 0
- STATUS.md is refreshed at every job start and end

## Queue, in order
- piers-fc-wip2  ref=4451e6efc
- pl-wt2-b  ref=66f5930fc
- phonefx-master-18489  ref=18489d83b build
- fleet-arch-ab  ref=eac121fff0f6c0ec38e0606cefae8d2c8cf1f86e
- mapreds-jd49x-r1b  ref=7772eafce51369850392f113b6ef1af8f4c6d964
- reds-derived-9b-a  ref=52d8b7d75572ead1107f10bb0853a1674245f07d
- ew30h-instant  ref=107bb40ea
- deform-metal-rows-1  ref=f3b86e72307360c176f3e8174a7a0302bce8ae8e build
- deform-settle-diag-2  ref=8865ee2d6 build
- then the baseline master-node-e2795-sk1of3: 109 gates left, in 8-gate batches, a push after each

## Pushed (claude/ci-results-<id>)
deform-dmg-a, deform-dmg-b, deform-dmg-c, deform-fabric-1, deform-settle-diag-1, ew28-derived, fleet-probe-bisect, fleet-probe-boomload, fleet-probe-members, h72-75-b, mapreds-names-r3, mapreds-names-r4, mapreds-nv-1, mapreds-parked-m1, mapreds-parked-r2, piers-premlake-1, pilot-master-c, pilot-probes-1, pilot-probes-2, pilot-rolltoe-1, pilot-rolltoe-b, pl-b-a, pl-fc-r1a, pl-r2-a, pl-wt-a, pl-wt-d, pl-wt-e, pod-datum-2, pod-datum-base, reds-derived-9, reds-repin-1, reds-twski-ab, reds-walk-poddatum, reds-walk-takeoff, world-density-1-1, world-ground-s0-3, wreck-sinks-2, wreck-sinks-2-base, ws193-master-c, ws193-pier-1, ws193-pier-1-c, ws240-gates, ws240-order, ws240-strike, ws246-base-g1

## Dropped / moved
- reds-walk-engconfig/-stolbuilds/-pod/-skis/-dmgfabric (REDS 22:40), reds-walk-boothard (REDS), mapreds-parked-b1 (-> r2), pod-datum-1 (-> pod-datum-2), pilot-ws175-b2 (WORKER-3 has it), ew30-instant (A0: superseded, re-gated on the box), ws240-gates-r2 (served by ws240-gates, mirrored to its r2 branch)

## Not received here
- names-shown-1 UISMOKE re-run (no JOB line reached WORKER-1)
