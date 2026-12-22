#!/bin/bash
# status.sh "<running>" "<last progress>" -> rewrites + pushes STATUS.md on the branch named in /workspace/worker6/sbranch.txt
W=/workspace/worker6; SB=$(cat $W/sbranch.txt); NAME=$(cat $W/wname.txt); S=$W/status-repo
[ -d $S/.git ] || { mkdir -p $S && cd $S && git init -q && git remote add origin https://github.com/DeGaRoR/DeGaRoR.github.io && git config user.name Claude && git config user.email noreply@anthropic.com && git checkout -q --orphan $SB; }
{ echo "# $NAME STATUS (a helper of WORKER-6; its jobs came from WORKER-6's queue)"; echo; echo "- updated: $(date -u +%FT%TZ) (UTC)"; echo "- machine: $(nproc) CPUs, $(free -g | awk '/Mem/{print $2}') GiB RAM, node $(node --version)"
  echo "- running: ${1:-none}"; echo "- last progress: ${2:-}"; echo; echo "## Queue (in order)"; ls $W/jobs/pending/*.json 2>/dev/null | sort | while read f; do node -e "const j=require(process.argv[1]);console.log('- '+j.id+' ('+j.from+'): ref '+j.ref.slice(0,9)+' -> '+(j.out||'claude/ci-results-'+j.id))" $f; done
  echo; echo "## Finished jobs"; cat $W/finished.txt 2>/dev/null; } > $S/STATUS.md
cd $S && git add STATUS.md && git commit -qm "$NAME status $(date -u +%H:%MZ)" && for i in 1 2 3 4 5; do git push -q origin $SB 2>/dev/null && break; sleep $((i*4)); done
