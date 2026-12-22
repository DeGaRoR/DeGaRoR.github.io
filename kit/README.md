# WORKER-6 helper kit (the runner WORKER-6 itself uses)
Set-up, from a FULL clone at /workspace/DeGaRoR.github.io (`git fetch -q --unshallow origin` if shallow):
    git -C /workspace/DeGaRoR.github.io fetch -q origin claude/ci-results-worker6-kit
    mkdir -p /workspace/worker6 && git -C /workspace/DeGaRoR.github.io archive FETCH_HEAD kit | tar -x -C /workspace/worker6 --strip-components=1
    cd /workspace/worker6 && mkdir -p jobs/pending && cp jobs-<c|d>/*.json jobs/pending/ && echo "<status branch>" > sbranch.txt && echo "<name>" > wname.txt && : > finished.txt
    ./status.sh none "starting"
    setsid nohup ./run_queue.sh > run_queue.out 2>&1 < /dev/null &
Then poll (calls well under 9 min) until /workspace/worker6/QUEUE-EMPTY exists. Each job pushes ci/<id>/ (summary.txt, meta.txt, logs) to its out branch after every step.
- genrunner.js <job.json>: worktree at the ref, HEAD checked, the job's commands, verdicts only from each gate's own GATE line (summarize.js / verdicts.js), pushes ci/<id>/ to the job's out branch (an orphan branch holding only ci/<id>/).
- jobs-c/: a0-labwater-1, a0-boathull-svg, a0-rt-fix-3 (A0's). jobs-d/: labend-3, pilot-turnaround-1, pl-edit-g2.
- The job files already hold the node-only skips (GARAGEBUGS-PAGE, CARDS in pl-edit-g2) and the --no-build fix in a0-rt-fix-3; run them as they are.
- If the container restarts mid-job: rerun that job from the start (genrunner.js on its file from jobs/running-*), say so in its meta, and continue the queue.

## listrunner.js (README-style lists: a0-hp / a0-cut sets)
`KITDIR=<this kit dir> node listrunner.js cut3/cN.json` from the kit dir: makes the worktree /workspace/wt-<id> at the ref (no build: the
build is committed), the out checkout out-<id> on claude/ci-results-<id>, runs every line in order (the skipped gates are taken out of
their lines: cut3/skip.json, with the file:line reason of each), pushes ci/<id>/ after every line, reruns a NO VERDICT gate alone
--jobs=1, then runs the red gates once on the base 8dec759d6 (reusing a base log of the same gate on the same base commit, HEAD checked,
from the claude/ci-results-a0-hp3-N branches; the reuse is named in meta.txt). Writes DONE on summary.txt's first line at the end.
