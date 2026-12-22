#!/bin/bash
# run_queue.sh: runs /workspace/worker6/jobs/pending/*.json in name order with genrunner.js, one at a time, then writes QUEUE-EMPTY
W=/workspace/worker6; cd $W; mkdir -p jobs/done
for f in $(ls jobs/pending/*.json | sort); do b=$(basename $f); mv $f jobs/running-$b; node genrunner.js jobs/running-$b > logs-dispatch-$b.out 2>&1; mv jobs/running-$b jobs/done/$b; done
./status.sh none "$(date -u +%FT%TZ) queue empty: every job finished"; touch $W/QUEUE-EMPTY
