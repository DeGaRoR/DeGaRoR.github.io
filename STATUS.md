2026-12-22T22:08:28Z
RUNNING: pl-aero-g1 since 06:31:54Z (here, 455/507 at 22:08Z) | gliders-checks1 since 22:05Z + gliders-rest-wip2 since 22:08Z HERE (USER-ASKED) | ws526-sea-2 rerun (3600 s cap) since 21:54Z HERE | heat-impact-3 since 21:55Z HERE | ON HELPERS: cards-a4 ; cards-b4 ; cards-ma4 | WAITING FOR A HELPER SLOT (session limit), in this order: pilotreds-8-a, pilotreds-8-m, cards-mb4. To * Pilot: I can't message back; every FAIL row will be word for word in each ci/<id>/summary.txt
QUEUE PLACES: 1 gliders-checks1 / 2 gliders-rest-wip2 / 3 ws526-sea-2 / 4 heat-impact-3 (here) / 5 heat-impact-4 (here, starts by itself) / 6 cards-a4 / 7 cards-b4 / 8 cards-ma4 (helpers) / 9 pilotreds-8-a / 10 pilotreds-8-m / 11 cards-mb4 (waiting for a slot)

WORKER-5: node v22.23.5, 4 CPUs, 15 GiB RAM, no swap. One heavy job at a time.

Finished jobs:
BROWSER NOTE (reds-full8d-5, 8dec759d6): PHONETAP FAIL (2) = 'page_rig: not on a real GPU' (SwiftShader) and PILOTPAGE FAIL (4) = 'no page target' - the cloud has no GPU; FAIL by their own GATE lines, but no game verdict: they need the GPU box.

(last 36 of 133; every result is on its claude/ci-results-<id> branch)
pilot-unify-1 DONE 06:4xZ (helper session_01RorUqJQUp7hqHrnFbMUrxZ) push 245f86c7f: as sent, core 73ecdd7c5 exit 0; c2725ff60 and 487066681 NO VERDICT (STALE CORE, exit 1, _core_fresh.js); extra run with FLYDIY_STALE_OK=1 (run_staleok.log): both exit 0; all 3 cores' plan lines identical (checked here by hash), wall times differ
labback-2 DONE 06:00Z (helper session_01RorUqJMeQXiWjFa1Rnr2fN) push 8e55c5e2d: 9f3008bad built, 4 PASS / 9 FAIL / 0 NV (PASS PILOT PILOTCANFLY PILOTACT SKISFLY); re-read here from run.log, every shard
a0-boathull-d DONE 08:4xZ (helper session_01RorUqFcHNzQWEmHrZPUcAJ) push dbb5d4661: DERIVED FAIL on card 9d9311c70 and on master 28eb53644, both only shard 17/18 list:106 Spitfire (WIP); FAIL rows the same on both sides, 0 changed (re-read here: gatever every shard, failcmp, rowcmp2)
nine63-master DONE 10:02Z (helper session_01RorUqJMeQXiWjFa1Rnr2fN) push be6e4dd43: 28eb53644 20 PASS / 19 FAIL / 0 NV (re-read here). + compare_labback-2.txt by WORKER-5: only STOL red on labback-2 and green on master
rb-master DONE 10:33Z (helper session_01RorUqJYRYdWi4CUB6ixEez) push 2102ee049: 8dec759d6 built, REALBAND FAIL (3 rows: dc3r core changed, archaeo build file changed, c172v2 build file changed); re-read here
skisfl2-tr DONE 10:37Z (helper session_01RorUqJ9vCVU1KBiS1fXZGd) push 896f79326: 8e2608049 built, build exit 0, probe exit 0; skis_packed land BASE (no landing), skis_powder land STOPPED 3-pt roll 120 m 35 m left 0 damage; 2 trace tsv (~310 KB each); re-read here
cockpitfix-c2 DONE 11:03Z (helper session_01RorUqEA13mJcChuNQU9mQ1) push 1d715160d: 32b72611f 4 PASS / 1 FAIL (DERIVED shard 17/18 list:106 Spitfire WIP; its s1X walk rows the same as on 28eb53644, from a0-hp-5's base log) / 0 NV; re-read here
- pilotreds-2m-b DONE (helper; push 4f251c4b2; 28eb53644, no build): 1 PASS (ONEWAYLAND) / 16 FAIL / 0 NO VERDICT - verified by WORKER-5 from run.log (every shard; all 61 FAIL rows in summary)
- newcards-5-b DONE (helper; push 4307baa5c + WORKER-5's 8d2e2e1c9; a1d3db5e0 built): 32 PASS / 5 FAIL (TAKEOFF, TAXICLEAR sh0-2, UNIFY all 4, REALBAND dc3r/archaeo/c172v2, WINGFLEX arch chinook 1.12 %) / 0 NO VERDICT; DERIVED 123,124 PASS - verified from run.log; its summary lacked most FAIL rows -> WORKER-5 added fail_rows.txt (all FAIL rows)
- wingflex-m1 DONE (here; push 5344070b3; master 8dec759d6, committed build): GATE WINGFLEX: FAIL (1) - FAIL arch chinook: 1 g - park 1.12 % of the semispan within the braced band (<= 1 %)  [NEW]; 18 KNOWN; --selftest GATE WINGFLEX: PASS
- realband-dry-1 DONE (helper; push aa978804d; 86206e6c4 built): line 1 --write wrote 24 figures (pa18f 15, petrel42 9), no GATE line, exit 0; line 2 GATE REALBAND: PASS (18 planes, 0 FAIL rows); baseline diff 61+/26- - verified from the logs
- boom-bisect-1 DONE (here; push 3fab1f7d0): culprit 4ab3c819d HULL-B50 composite recalibration (carbon k x0.55, lin x0.45; src/core/60_gen_spec.js); parent d8e59d31c GOOD 2.83, culprit BAD 4.20, twice each; stale cores built in the throwaway worktree (noted)
- reds-full8d-5 DONE (helper; push 2419eb839 + WORKER-5's d8ad00872; 8dec759d6 no build): 70 PASS / 13 FAIL / 0 NO VERDICT; DERIVED 8/8 PASS. FAIL: DMGLOOK, SCENERYED, DMGTYRE, DMGDAMP, PREMRASTER, DESIGNCHECK, PHONETAP*, DMGSETTLE, SKISARDENT, ALTIPORT, DESTTO, ARCHETYPES, PILOTPAGE*. *browser: PHONETAP on SwiftShader (not a real GPU), PILOTPAGE 'no page target' - FAIL by their GATE lines, no game verdict here
- dc3v3-rb3 DONE (here; push cfa6d5300; 13aab4ff0 built fe1d18ca0c0d): real_check dc3r --quick twice, both exit 0; JSONs differ only in stamp/wall times and shape.drawn.points 132457 vs 132456
- wingflex-bisect-1 DONE (helper; push 502d8de95): culprit bb769870b 'ARCHETYPES: the stock Chinook re-imported verbatim from its corrected file' (tools/_cage_page5.js + _arch_check.js; no src/core): arch chinook 0.62 -> 1.12 % in one step (parent bab27dd1d 0.62), twice each; lead 00251b5d2 does not cross (0.62 both sides); gate's row bakes the ARCHETYPE - verified from steps/probes
- dc3v3-rb4 DONE (here; push 59f07f06e; 123b8cd79 built fe1d18ca0c0d): PLANELISTS/MEDIA/PLANEFICHE PASS, REALBAND FAIL (pa18f, petrel42 moved, core 3fce4451 -> 0db1318a: the rows realband-dry-1 re-took on 3b); dc3r not red
- wingflex-ck-1: CANCELLED by * Planes before start (A0: WINGFLEX stays red); nothing run
- reds-jp5-2 DONE (here; push 40b2a8152; 8dec759d6): page twinFloats exit 0 (fixture rewritten, 21+/17-), then GATE JOINPARITY: 3 FAIL (metal Cessna node=page; twin floatplane float station x 1.21968/page 1.29226; metal Cessna engine nodes)
- heat-impact-1 DONE (here; 48db50ba8 built): HEATNET PASS; heat_impact exit 0, PASS->FAIL 45, FAIL->PASS 0, of 120 rows (dart40_side_scoops row included)
- thrplate-2 DONE (here; 0581d7de0 built 0757f4c44ae9): COMMITHYGIENE PASS, CREWSKIN FAIL (selftest 'edCtl moved 8 mm outboard is found out (nothing found)'), BUILT PASS; master+files: row 1 FAIL (10 out), selftest ok - branch NOT as expected
- thrplate-3 DONE (here; bd1b477c2 built 0757f4c44ae9): COMMITHYGIENE PASS, CREWSKIN FAIL (selftest on edFloor 0.3 mm: moved 8 mm -> 3.6 mm out, row FAIL), BUILT PASS; master+files: row 1 FAIL (10 out), selftest ok - branch NOT as expected
- thrplate-4 DONE (here; 0685954b4 built 0757f4c44ae9): COMMITHYGIENE/CREWSKIN/BUILT PASS (selftest edFloor 8.3 mm found); master+files row 1 FAIL (10 out), selftest ok - as expected
- ws526-sea-1: replaced by ws526-sea-2 before start; nothing run
- pilotreds-7-b DONE (helper 2110474ac + my compare commit): e6c51762e 4 PASS (TAKEOFF, ONEWAYLAND, DESTTO, APSMOOTH) / 13 FAIL / 0 NV; vs 2m-b: TAKEOFF, DESTTO, APSMOOTH turned green; fail rows both 31, only 7-b 7, only 2m-b 30
- ws526-to-1 DONE (here; 4ba02bc41 + 20ff3f286 rerun commit): master: 61, 110, 22, 29, 31 take off from HOME; 6 & 122 'stuck on the hump' at Greywater Dock; 97 LS4 NO VERDICT (cut 900 s and 1800 s, no output). 66f09c7e2: 110, 22 take off; 61 NO VERDICT (cut twice)
- gliders-ls4 DONE (here; e6f265cf7): cartow LIFT-OFF then CRASHED tail member at 41.5 s; winch released 374 m then CRASHED wing member at 38.3 s; push LIFT-OFF 25.7 s then rc=124 (1500 s cap)
- gliders-hang DONE (here; 8dec759d6): as sent rc=0 rejected-takeoff at 8 s (no hang, no report); rerun 120 s same; + --world jolene: hangs, empty output, no USR2 report, killed 330 s; --prof 150 s: busy in step/substep/giveWay/aeroPass (runTrace)
- gliders-trace1: dropped (replaced by gliders-trace2 before it started); nothing run
- gliders-archae DONE (here; e6f265cf7): self rejected-takeoff at 8 s; cartow released 364 m, rc=124 (1500 s); winch released 444 m, fus member broke at 454 s on landing roll; push stopped still 87 m
- gliders-fix1 DONE (here; 17fccfe2a, as sent STALE CORE -> built c16962583c22 in worktree): ls4 cartow tail break 41.5 s; ls4 winch wing break 43.4 s; ls4 push COMPLETED (landing OFF); archae cartow weak link 1.6 s + tail break; archae winch tail break 5.3 s; archae push stopped still
- gliders-trace2 DONE (here; 74ec64bad no build): ls4 cartow tail break 41.5 s; winch released 374 m, wing break 38.3 s
- gliders-fix2 DONE (here; 53180ab72 built 87b59284fab6 in worktree): ls4 cartow tail break 41.5 s (same as trace2); winch released 363 m, NO break, ends in GLIDE
- heat-impact-2 DONE (here; 8bfdaf0e7 built): HEATNET PASS; heat_impact exit 0, PASS->FAIL 45, FAIL->PASS 0, of 120 rows
- derived106-1 DONE (helper 95d945130; verified by WORKER-5): branch 6c4aa071b 8 PASS (DERIVED NO VERDICT on shard 8 in the battery -> rerun alone PASS 18/18); master 8dec759d6 DERIVED FAIL only shard 17 'FAIL list:106 Spitfire (WIP)'; branch list:106 ok; PAINT no gate id
- gliders-rest-base DONE (here; a0f4dff6c no build): archae rc=0 (pusher eppg 331 N, V 0.02 m/s at full thrust over 12 s), ls4 rc=0 (engine none)
- gliders-rest-wip DONE (here; f2c1109c1 built a0daa5065748): archae rc=0 (same as base, 331 N, V 0.02 m/s); ls4 rc=0, mass 525 kg (base 482), at 10 s wing nodes WB touch/sink up to 0.058 m below ground, skid 108 at -0.012
