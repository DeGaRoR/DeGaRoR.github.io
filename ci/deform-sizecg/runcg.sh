# deform-sizecg: /workspace/wt/fc @ b24d2fa982 built. node tools/_size_cg_probe.js --only=<basename> --json=out/parts/<b>.json, P=5, the big ones first
cd /workspace/wt/fc/flyDiy; O=/workspace/wt/tm/ci/deform-sizecg/out
for b in dc3_2026-10 spitfire_wip_2026-12-04 beaver_2026-12-04 pc6_drafting_2026-11-11 cessna172r_2026-11-08 garage_touring_prototype_2026-12-04 stearman_2026-10 camel_2026-10 archaeopteryx_2026-11-10 tigermoth_2026-10 pa28_cherokee_2026-12-04 christen_eagle_2026-12-04 cub_2026-09-20_corrected jodel_2026-09-20_corrected chinook_modified_2026-12-04 chinook_stol_2026-12-04 lazair_2026-12-04 minimax_2026-12-04 pipistrel_starter_2026-12-04 risen_2026-12-04; do echo $b; done |
xargs -P 5 -I{} bash -c 's=$(date +%s); node --max-old-space-size=3500 tools/_size_cg_probe.js --only={} --json='$O'/parts/{}.json > '$O'/parts/{}.txt 2>&1; echo "exit $? wall $(( $(date +%s) - s )) s" >> '$O'/parts/{}.txt'
echo ALLDONE > $O/ALLDONE
