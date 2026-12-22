#!/bin/bash
# REDS 22 Dec 2026: a first-parent bisect on master, a BUILD at every step, then a second bisect inside the merge it
# lands on. Run from the repo root of a worktree that NOTHING else commits in while it runs (HEAD moves):
#   OUT=ci/<job> GOODS="<sha> <sha> ..." BAD=<sha> PROBE="<command run in flyDiy/: exit 0 = good, 125 = skip>" \
#     bash ci/reds-bis/bis.sh
# GOODS are tried in order; the first one that probes good is the good end. This folder is copied to /tmp/reds-bis
# first, so a PROBE may call /tmp/reds-bis/<file>. Writes $OUT/run.log (the story), steps.txt (one line a step),
# probe_<sha>.log, bisect1/2.log and bisect1/2_log.txt. The last line of run.log is "END <n>".
set -u
export ROOT=$(git rev-parse --show-toplevel); cd "$ROOT"
export OUTA="$ROOT/$OUT"; mkdir -p "$OUTA"; export PROBE
rm -rf /tmp/reds-bis; cp -r ci/reds-bis /tmp/reds-bis
START=$(git rev-parse HEAD)
log() { echo "$*" | tee -a "$OUTA/run.log"; }
back() { git bisect reset "$START" > /dev/null 2>&1 || git checkout -q --detach "$START"; }
probe_at() { git checkout -q --detach "$1" && bash /tmp/reds-bis/step.sh; }
log "start $(date -u +%FT%TZ) HEAD $START"
log "PROBE: $PROBE"
probe_at "$BAD"; r=$?; log "BAD end $BAD probe exit $r"
if [ $r -eq 0 ]; then log "STOP: the BAD end probes good - nothing to bisect"; back; log "END 1"; exit 0; fi
G=""
for g in $GOODS; do probe_at "$g"; r=$?; log "GOOD candidate $g probe exit $r"; if [ $r -eq 0 ]; then G=$g; break; fi; done
if [ -z "$G" ]; then log "STOP: no GOOD candidate probes good"; back; log "END 2"; exit 0; fi
log "== stage 1: first-parent $G..$BAD"
git bisect start --first-parent "$BAD" "$G" >> "$OUTA/run.log" 2>&1
git bisect run bash /tmp/reds-bis/step.sh >> "$OUTA/bisect1.log" 2>&1
X=$(git rev-parse --verify -q refs/bisect/bad); git bisect log > "$OUTA/bisect1_log.txt" 2>&1; back
log "stage 1 first bad: $(git log -1 --format='%H %ad %s' --date=short "$X" | cut -c1-220)"
set -- $(git log -1 --format=%P "$X")
if [ $# -ge 2 ]; then
  log "== stage 2: inside the merge, $1..$X"
  git bisect start "$X" "$1" >> "$OUTA/run.log" 2>&1
  git bisect run bash /tmp/reds-bis/step.sh >> "$OUTA/bisect2.log" 2>&1
  Y=$(git rev-parse --verify -q refs/bisect/bad); git bisect log > "$OUTA/bisect2_log.txt" 2>&1; back
  log "stage 2 first bad: $(git log -1 --format='%H %ad %s' --date=short "$Y" | cut -c1-220)"
fi
log "done $(date -u +%FT%TZ)"
log "END 0"
