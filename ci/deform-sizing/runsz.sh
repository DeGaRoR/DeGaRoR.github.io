# deform-sizing 1): _size_probe.js, ONE PROCESS PER BUILD (validated set + every builds/player/*.json), from /workspace/wt/sz/flyDiy (68ffa3a9a6 built).
# Each build to out/sz_<name>.jsonl (+ .log); concatenated to sizing.jsonl at the end. No timeout (OOM / kill -> split and retry once by hand).
cd /workspace/wt/sz/flyDiy; O=/workspace/wt/tm/ci/deform-sizing/out
{ for f in builds/cub_2026-09-20_corrected.json builds/jodel_2026-09-20_corrected.json builds/cessna172r_2026-11-08.json builds/candidates/dc3_2026-10.json builds/candidates/stearman_2026-10.json builds/candidates/camel_2026-10.json builds/candidates/tigermoth_2026-10.json builds/archaeopteryx_2026-11-10.json builds/candidates/pc6_drafting_2026-11-11.json builds/candidates/ls4_2026-11.json; do echo $f; done; ls builds/player/*.json; } |
xargs -P ${P:-3} -I{} bash -c 'f={}; n=$(basename $f .json); s=$(date +%s); node --max-old-space-size=4000 tools/_size_probe.js $f --out='$O'/sz_$n.jsonl > '$O'/sz_$n.log 2>&1; echo "exit $? wall $(( $(date +%s) - s )) s" >> '$O'/sz_$n.log'
cat $O/sz_*.jsonl > $O/../sizing.jsonl; echo ALLDONE
