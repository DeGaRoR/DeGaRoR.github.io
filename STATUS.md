# WORKER-1 status, 2026-12-08T05:31:05Z

Out branches are claude/ci-results-<id> (hyphen): claude/ci-results is a branch, so claude/ci-results/<id> can't be pushed.
Jobs run detached (no 9-min tool cut); each pushes its out branch when it ends. run_gates prints verdicts only at the end of a run.
The 05:26-06:30 gap: ws193-pier-1-c (TAXICLEAR,WINCH,LIFE,DMGDETERMINISM,HOUSEWORKER, --jobs=2) has run since 04:23Z; at 05:30Z it was on its last shard (7/8).

## Pushed (claude/ci-results-<id>)
h72-75-b, reds-repin-1, reds-walk-takeoff, deform-dmg-a, deform-dmg-b, deform-dmg-c, mapreds-parked-r2, mapreds-nv-1,
ws246-base-g1, world-density-1-1, ws193-pier-1 (results.txt only), ew28-derived (summary corrected: DERIVED CUT, ETIMEDOUT 1800 s),
ws240-strike, reds-twski-ab, reds-walk-poddatum, pl-fc-r1a, pl-b-a, pl-r2-a.
Baseline master-node-e2795-sk1of3: batches 00-01 (40 of 149 gates) pushed; paused for lane jobs (A0 23:16); resumes in 8-gate batches when the queue is empty.

## Running
ws193-pier-1-c (476c6cdec)

## Queue, in order
- piers-premlake-1  ref=claude/ready/premises-lake-1
- fleet-probe-boomload  ref=claude/scratch-planes-fleet-probes
- pod-datum-2  ref=claude/planes-pod-datum-2 build
- pod-datum-base  ref=3443800fa build
- reds-derived-9  ref=claude/reds-9 build
- mapreds-names-r3  ref=claude/mapreds-names-wip
- mapreds-parked-m1  ref=b360116ba
- ws193-master-c  ref=4a565ea1d
- ws240-order  ref=claude/planes-ws240 build
- world-ground-s0-3  ref=claude/world-ground-s0
- deform-fabric-1  ref=claude/deform-fabric-repin build
- deform-settle-diag-1  ref=claude/deform-settle-diag build

## Dropped / moved
- reds-walk-engconfig, -stolbuilds, -pod, -skis, -dmgfabric: moved to WORKER-3 / dropped (REDS 22:40).
- reds-walk-boothard: dropped before start (REDS).
- mapreds-parked-b1: replaced by mapreds-parked-r2. pod-datum-1: superseded by pod-datum-2 (not started).

## Not received here
- names-shown-1 UISMOKE re-run: no JOB line reached WORKER-1. Please re-send.
- pod-datum-base: queued on 3443800fa as its sender wrote; A0's note says master b360116ba. Re-send if b360116ba is wanted.
