# deform-skislope A + B: FIX /workspace/wt/tk @ 6292b0b9f8, BASE /workspace/wt/fc @ 9bc7a13a5, both built; probe = a691b56ee:flyDiy/tools/_skiroll_probe.js copied untracked
O=/workspace/wt/tm/ci/deform-skislope/out
G=SKIS,SKISFLY,SKISEL,SKISARDENT,SNOWFLY,SOFTGROUND,SNOWMUDFX,SLOPE,TOW,ROUGHWHEEL,MICRO
for s in "fix tk" "base fc"; do set -- $s
 ( cd /workspace/wt/$2/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=$G > $O/A_$1.log 2>&1; echo "exit $?" >> $O/A_$1.log;
   node tools/_skiroll_probe.js --case pc6_packed,pc6_packed_up8 --parked > $O/B_$1.log 2>&1; echo "exit $?" >> $O/B_$1.log ) &
done; wait; echo ALLDONE > $O/ADONE
