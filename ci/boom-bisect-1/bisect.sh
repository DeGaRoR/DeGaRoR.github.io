#!/bin/bash
# boom-bisect-1: first-parent bisect of the DESIGNCHECK boom row with probes/boom_probe.js (d146f9898)
S=/tmp/claude-0/s/667929134728/scratchpad; B=$S/boom; R=/workspace/DeGaRoR.github.io
P=$B/boom_probe.js; STEPS=$B/steps.txt; LOG=$B/probe_full.log
GOOD0=$(git -C $R rev-parse d41d2c206); BAD0=8dec759d69ab53a0ca2d5745bd10ef3e4429c302
declare -A V
probe() { # $1 sha -> sets V[sha] GOOD|BAD|NV, appends to steps
  local s=$1 wt=$B/bb out ex head
  [ -n "${V[$s]}" ] && return
  git -C $R worktree add -q --detach $wt $s 2>>$LOG; head=$(git -C $wt rev-parse HEAD)
  if [ "$head" != "$s" ]; then V[$s]=NV; echo "$s HEAD-MISMATCH $head" >> $STEPS; git -C $R worktree remove --force $wt; return; fi
  local fr=$(cd $B && node -e "const f=require(process.argv[1]+'/tools/_core_fresh.js').fresh(process.argv[1]+'/tools/flight_core.js');console.log(f.judged?(f.ok?'core-fresh':'core-STALE'):'core-unjudged')" $wt/flyDiy 2>/dev/null || echo core-nocheck)
  if [ "$fr" = core-STALE ]; then local bt=$(date +%s); (cd $wt && nice -n 19 timeout 900 node flyDiy/tools/build.js > $B/build_last.log 2>&1); local bx=$?
    echo "--- $s build exit $bx ($(( $(date +%s)-bt )) s)" >> $LOG; tail -3 $B/build_last.log >> $LOG
    fr="core was STALE -> built in the throwaway worktree (exit $bx; not committed)"; fi
  out=$(cd $B && nice -n 19 timeout 900 node $P $wt/flyDiy 2>&1); ex=$?
  echo "=== $s exit $ex" >> $LOG; echo "$out" >> $LOG
  git -C $R worktree remove --force $wt
  local line=$(echo "$out" | grep '^BOOM' | tail -1)
  case "$line" in *" GOOD "*) V[$s]=GOOD;; *" BAD "*) V[$s]=BAD;; *) V[$s]=NV;; esac
  [ -z "$line" ] && line="(no BOOM line; exit $ex; last: $(echo "$out" | grep -v '^\s*$' | tail -1 | cut -c1-200))"
  printf '%s | %s | %s | %s | %s\n' "${V[$s]}" "$s" "$(git -C $R log -1 --format=%cI $s)" "$(git -C $R log -1 --format=%s $s | cut -c1-110)" "$line | $fr" >> $STEPS
}
# bisect over array L (oldest first) where L[lo] known GOOD-side bound (exclusive) and L[hi] BAD; returns first BAD index in FB
bis() { local lo=$1 hi=$2  # indices into L; L[hi] is BAD; everything <=lo is GOOD (lo may be -1)
  while [ $((hi-lo)) -gt 1 ]; do
    local mid=$(( (lo+hi)/2 )) m=$mid d=0 v
    while :; do probe ${L[$m]}; v=${V[${L[$m]}]}; [ "$v" != NV ] && break
      d=$((d+1)); if [ $((mid+d)) -lt $hi ]; then m=$((mid+d)); probe ${L[$m]}; v=${V[${L[$m]}]}; [ "$v" != NV ] && break; fi
      if [ $((mid-d)) -gt $lo ]; then m=$((mid-d)); probe ${L[$m]}; v=${V[${L[$m]}]}; [ "$v" != NV ] && break; fi
      [ $((mid+d)) -ge $hi ] && [ $((mid-d)) -le $lo ] && { echo "NV band between $lo and $hi" >> $STEPS; FB=$hi; return; }
    done
    if [ "$v" = BAD ]; then hi=$m; else lo=$m; fi
  done; FB=$hi; }
echo "# boom-bisect-1 steps (each commit probed on a core built from its own src/core: the committed tools/flight_core.js when it is fresh, else build.js run in the throwaway worktree first, never committed; last column says which): verdict | sha | commit date | subject | probe line | core   (start $(date -u +%FT%TZ))" > $STEPS
echo "## ends" >> $STEPS
probe $GOOD0; probe $BAD0
# if d41d2c206 not GOOD, walk its first-parent successors
mapfile -t L < <(git -C $R rev-list --first-parent --reverse $GOOD0..$BAD0)
start=-1; M=""
# d41d2c206 is a branch commit: the first-parent line holds it from the first commit that contains it (S0)
S0=0; while ! git -C $R merge-base --is-ancestor $GOOD0 ${L[$S0]}; do S0=$((S0+1)); done
echo "## d41d2c206 ${V[$GOOD0]}; it is on master's first-parent line from index $S0 (${L[$S0]}); the search starts there" >> $STEPS
for ((i=S0; i<S0+30 && i<${#L[@]}; i++)); do probe ${L[$i]}; v=${V[${L[$i]}]}
  [ "$v" = GOOD ] && { start=$i; break; }; [ "$v" = BAD ] && { M=${L[$i]}; echo "## first verdict on the line is BAD at index $i" >> $STEPS; break; }; done
[ $start -lt 0 ] && [ -z "$M" ] && { echo "NO GOOD START" >> $STEPS; touch $B/bisect.done; exit 1; }
[ "${V[$BAD0]}" != BAD ] && { echo "## master end is not BAD" >> $STEPS; touch $B/bisect.done; exit 1; }
if [ -z "$M" ]; then echo "## outer first-parent search (indices $start..$(( ${#L[@]} - 1 )))" >> $STEPS
  bis $start $(( ${#L[@]} - 1 )); M=${L[$FB]}; fi
echo "M=$M" > $B/result.txt
echo "## first BAD first-parent commit: $M" >> $STEPS
# descend into merges
cur=$M
for depth in 1 2 3 4 5 6; do
  np=$(git -C $R rev-list --parents -n1 $cur | wc -w)
  if [ $np -le 2 ]; then echo "CULPRIT=$cur" >> $B/result.txt; break; fi
  p1=$(git -C $R rev-parse $cur^1); p2=$(git -C $R rev-parse $cur^2)
  echo "## inside merge $cur: ^1 $p1, ^2 $p2" >> $STEPS
  probe $p1; probe $p2
  if [ "${V[$p2]}" != BAD ]; then echo "CULPRIT=$cur (the merge itself: ^1 ${V[$p1]}, ^2 ${V[$p2]})" >> $B/result.txt; break; fi
  [ "${V[$p1]}" = BAD ] && { echo "NOTE ^1 is BAD too (non-monotone)" >> $B/result.txt; }
  mapfile -t L < <(git -C $R rev-list --first-parent --reverse $p1..$p2)
  echo "## M^2 first-parent history: ${#L[@]} commits" >> $STEPS
  base=$(git -C $R merge-base $p1 $p2); probe $base; echo "## merge-base $base: ${V[$base]}" >> $STEPS
  if [ "${V[$base]}" = BAD ]; then echo "CULPRIT=? merge-base already BAD (non-monotone at $cur)" >> $B/result.txt; break; fi
  bis -1 $(( ${#L[@]} - 1 )); cur=${L[$FB]}; echo "## first BAD in M^2 history: $cur" >> $STEPS
done
C=$(grep -o 'CULPRIT=[0-9a-f]*' $B/result.txt | head -1 | cut -d= -f2)
if [ -n "$C" ]; then echo "## determinism: parent and culprit, twice each" >> $STEPS
  par=$(git -C $R rev-parse $C^1)
  for k in 1 2; do for s in $par $C; do unset "V[$s]"; probe $s; done; done
fi
echo "# end $(date -u +%FT%TZ)" >> $STEPS
touch $B/bisect.done
