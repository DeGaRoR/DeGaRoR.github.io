# deform-skislope C re-run 2: the gates still OOM-killed in re-run 1 (two trees at once: the page children are 3.5-5.5 GB each) - now ONE TREE AT A TIME, --jobs=1.
O=/workspace/wt/tm/ci/deform-skislope/out
for s in "fix tk" "base fc"; do set -- $s
  ( cd /workspace/wt/$2/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=1 --verbose --only=DMGPAGEW,FRAMECOST,CABINFAR,GAUGECULL,ROUNDTRIP,PAVEXACT,STRIPWORKER,STRIPINC,PATCHWORKER,COMPSTEPS,TERRAINMATCH,SHEDSHADOW,ROOMMERGE,APHONEST,PREMCOOK,COOKRETRY,PARKED > $O/R2_$1.log 2>&1; echo "exit $?" >> $O/R2_$1.log )
  bash /tmp/claude-0/s/656458915344/scratchpad/r6/pushSki.sh "deform-skislope C re-run 2 $1" > /dev/null 2>&1
done; echo > $O/R2DONE
