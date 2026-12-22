WORKER-2 helper kit (22 Dec): the runners WORKER-2 wrote for its queued jobs, made portable. Read every script you run before running it.
Setup (once, in the helper session):
  export W2S=<a directory in your scratchpad>   # every runner keeps its outputs, locks and markers under it
  export W2FOOT="$(printf 'Co-Authored-By: <your line>\nClaude-Session: <your URL>')"   # YOUR OWN commit-attribution lines (from your instructions); push3.sh ends every commit with them
  mkdir -p $W2S/done && cp <this folder>/* $W2S/ && chmod +x $W2S/*.sh
  The runners expect the repo at /workspace/DeGaRoR.github.io and two git worktrees of it: /workspace/wt (main lane) and /workspace/wtfix (base/side lane):
  git -C /workspace/DeGaRoR.github.io worktree add --detach /workspace/wt && git -C /workspace/DeGaRoR.github.io worktree add --detach /workspace/wtfix
Run each job line of your jobs file in order with bash (one at a time: the runners take the lanes' locks). Each runner fetches its ref by full SHA, checks HEAD, runs, and pushes ci/<job-id>/ to claude/ci-results-<job-id> itself (push3.sh), with DONE / FAIL on the summary's first line.
Its progress lines (START / pushed / DONE / END) go to stdout: append them to $W2S/driver.out.
