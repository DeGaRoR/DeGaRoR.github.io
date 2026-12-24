#!/bin/bash
# WORKER-9 scratch: hand bisects over brutus-1's first-parent merges for planes-skisbis-1 (cached dumps per point)
S=/tmp/claude-0/s/877877209957/scratchpad; W=$S/w_sb; D=$S/sb/pts; mkdir -p $D; LOG=$S/sb/bisect.log
M=9bc7a13a5ca5b3ca8282cd3131a76da4e91ead44; TIP=ca43f895e6323c8bd39e0456fd24f9b6adeb0863
pt() { # pt <sha> [--json dir] -> $D/<sha>.txt
  local s=$1; shift; [ -s $D/$s.txt ] && [ -z "${1:-}" ] && return
  cd $W && git checkout -q -f --detach $s && git clean -fdq flyDiy
  if [ "$(git rev-parse HEAD)" != "$s" ]; then echo "CHECKOUT FAILED $s" >> $LOG; return; fi
  (cd flyDiy && node tools/build.js > $D/build_${s:0:10}.log 2>&1) || echo "BUILD FAILED $s" >> $LOG
  timeout 900 node $S/sb/dump.js $W/flyDiy "$@" > $D/$s.txt 2>&1
  echo "PT ${s:0:10} HEAD ok $(date -u +%TZ) | $(grep -o '"k":"[a-z]*","def":"[0-9a-f]*","sh":"[0-9a-f]*","sim":"[0-9a-f]*"' $D/$s.txt | tr '\n' ' ') | $(git log -1 --format=%s $s | cut -c1-90)" >> $LOG
  git checkout -q -f -- . ; cd $S
}
val() { node -e 'const [f,k,fld]=process.argv.slice(1);for(const l of require("fs").readFileSync(f,"utf8").trim().split("\n")){try{const j=JSON.parse(l);if(j.k===k){console.log(j[fld]||"ERR");process.exit(0)}}catch(e){}}console.log("ERR")' $D/$1.txt $2 $3; }
mapfile -t L < <(cd /workspace/DeGaRoR.github.io && git log --first-parent --reverse --format=%H $M..$TIP)
echo "points: ${#L[@]} first-parent commits in $M..$TIP" >> $LOG
pt $M; pt $TIP
for fam in "cub def" "metal sh" "floats sh"; do
  set -- $fam; k=$1; f=$2; old=$(val $M $k $f); new=$(val $TIP $k $f)
  echo "== family $k.$f: master $old, tip $new" >> $LOG
  [ "$old" = "$new" ] && { echo "  no move" >> $LOG; continue; }
  lo=-1; hi=$((${#L[@]} - 1))
  while [ $((hi - lo)) -gt 1 ]; do mid=$(((lo + hi) / 2)); pt ${L[$mid]}; v=$(val ${L[$mid]} $k $f); if [ "$v" = "$old" ]; then lo=$mid; else hi=$mid; fi; done
  B=${L[$hi]}; P=$(cd /workspace/DeGaRoR.github.io && git rev-parse $B^1)
  echo "FIRST BAD [$k.$f]: $B $(cd /workspace/DeGaRoR.github.io && git log -1 --format=%s $B | cut -c1-200)" >> $LOG
  echo "  its first parent $P: $k.$f = $(pt $P; val $P $k $f); at $B: $(val $B $k $f)" >> $LOG
  echo "$k $B $P" >> $S/sb/firstbad.txt
done
touch $S/.sb_done
