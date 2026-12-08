# WORKER-2 status, 2026-12-08T05:30:40Z

All results go to claude/ci-results-<id> (hyphen: the branch claude/ci-results exists, so the slash form cannot be pushed).
Verdicts follow A0's rule: PASS/FAIL only from the gate's own GATE line; THROW / ETIMEDOUT / kill / no GATE line = NO VERDICT.
Jobs run one at a time, in arrival order, a push after every batch. No JOB is missing from my inbox.

## Done and pushed
- reds-confirm-1
- master-f22e5-tie
- mapreds-jd49x-m1
- fleet-reds-base
- ws246-mudfx-g1
- world-ground-s0-2
- ws241-batch-r2
- ws241-wilga-master-r2
- ws233-trio
- game-contracts-stol-1
- ws193-master-tie
- mapreds-jd49x-m2
- mapreds-names-r2
- ew28-master-derived
- pl-fc-r1b
- pl-b-b
- reds-pod-6
- master-node-e2795-sk2of3: batch 1/8 only (paused on A0's order 23:16; resumes when the queue is empty)
- (dropped by its sender: pod-ws231; superseded: ws241-batch, ws241-wilga-master, world-ground-s0-1)

## Running now
- pl-bootlift (claude/perf-bootlift-hard fbf0dade6), started 05:26Z

## Queued, in this order
- ws193-master-a (4a565ea1d)
- fleet-probe-tail (1e041934c)
- piers-ws190-a (b6ce19cf3) -> claude/ci-results-piers-ws190-a
- glass-l1-base (491c8afa1), 4 batches
- ws193-pier-1-d (087a89728)
- ws241-batch-r3 (281755267, build; CREW is not a gate id there, skipped as the sender said)
- mapreds-jd49x-m3 (ff43c5f41, build)
- then: the baseline master-node-e2795-sk2of3, batches 2-8 in batches of ~7
