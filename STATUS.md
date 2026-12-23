2026-12-23T03:58:59Z
RUNNING: pl-aero-g1's other 400 core gates (batch 00 of 10, since ~02:33Z, after two container restarts) | beside it: ninefl-js2 gates -> heat-impact-6 heat_impact.js -> gliders-fix7 ls4 x2 + winch card (serial) | gliders-lam1 since 03:57Z (USER-ASKED; card 0b15e0942 then master 8dec759d6; run_gates given --no-build --jobs=2 --verbose: the tree is built by the job's own first step, and run_gates' default is 4 jobs plus a rebuild; the job's 2400 s cap kept) | DISK FULL 03:48-03:57Z (fixed: finished worktrees removed); lam1's first start failed on it and was restarted; the gates that ran then are checked for write errors before any verdict | DONE since: gliders-watch1 6639b6a33, gliders-polar1 d9a0776bb, gliders-watch2 71ac5eac8, gliders-watch3 7bed10118 (all USER-ASKED, * Game) | gliders-fix6: DROPPED (superseded by fix7) | pl-edit-r1: WITHDRAWN (never queued) | ON HELPERS: cards-ma4 ; cards-mb4 ; ws550-1 (pending: start refused for the session limit) | To * Planes: ws550-1 on 8973bf8e4 with FLEET's --selftest lines; its build NOT committed, NOTHING pushed to claude/planes-ws550*
QUEUE PLACES: 1 pl-aero-g1 rest (here) / 2 ninefl-js2 gates / 3 gliders-lam1 / 4 heat-impact-6 rest / 5 gliders-fix7 rest / 6 heads-3 (after pl-aero-g1; A = 5f5348da0) / 7 cards-a4 rerun DERIVED,OPENORDER (after heads-3) / helpers: cards-ma4, cards-mb4, ws550-1

WORKER-5: node v22.23.5, 4 CPUs, 15 GiB RAM, no swap. One heavy job at a time.

Finished jobs:
BROWSER NOTE (reds-full8d-5, 8dec759d6): PHONETAP FAIL (2) = 'page_rig: not on a real GPU' (SwiftShader) and PILOTPAGE FAIL (4) = 'no page target' - the cloud has no GPU; FAIL by their own GATE lines, but no game verdict: they need the GPU box.

(last 36 of 165; every result is on its claude/ci-results-<id> branch)
- heat-impact-2 DONE (here; 8bfdaf0e7 built): HEATNET PASS; heat_impact exit 0, PASS->FAIL 45, FAIL->PASS 0, of 120 rows
- derived106-1 DONE (helper 95d945130; verified by WORKER-5): branch 6c4aa071b 8 PASS (DERIVED NO VERDICT on shard 8 in the battery -> rerun alone PASS 18/18); master 8dec759d6 DERIVED FAIL only shard 17 'FAIL list:106 Spitfire (WIP)'; branch list:106 ok; PAINT no gate id
- gliders-rest-base DONE (here; a0f4dff6c no build): archae rc=0 (pusher eppg 331 N, V 0.02 m/s at full thrust over 12 s), ls4 rc=0 (engine none)
- gliders-rest-wip DONE (here; f2c1109c1 built a0daa5065748): archae rc=0 (same as base, 331 N, V 0.02 m/s); ls4 rc=0, mass 525 kg (base 482), at 10 s wing nodes WB touch/sink up to 0.058 m below ground, skid 108 at -0.012
- gliders-checks1 DONE (here; 77bb2ee55 no build): geardip archae/ls4 rc=0; archae self HOME: rejected-takeoff at 14.7 s (0.08 m/s^2 at V=8.3, 'thrust is going nowhere'), stopped 17.1 s
- gliders-rest-wip2 DONE (here; d443b78c0 built 51b609aee025): launch wheel fitted; archae now rolls under thrust (w23 8.95 m/s / HOME 17.62 m/s at 12 s); cartow: line 0 kN, tail member broke at 5.53 s
- gliders-dolly1 DONE (here; 35a33832b built 9923c3eef9e2): edLaunchWheel drawn at the lowest point; geardip/flown as checks1; rest w23 8.95 m/s at 12 s
- dart40-net-1 DONE (here; 824223dcd built): exit 0; blue_plane_4 PASS->FAIL T2 0.799 engine, cure none (0.897); dart40_side_scoops ERR ENOENT - the file is not in that tree
- gliders-hook1: replaced by gliders-aoa1 before it started (as * Game asked); nothing run
- gliders-a4 DONE (here; ec83a93c5 built): noline/hook2/hook1/card: all crash, tail beam 535 kink at ~5.5 s, no motion; the line is not the cause
- gliders-still-base DONE (here; b377e6554 no build): lineup = centre: banks to ~11 deg onto one wingtip skid, no yields/breaks
- gliders-still-wip DONE (here; 6450ad288 built): x/centre/nolw = base (wingtip, no break); hands: node 133 SK runs away to 35 m/s, tail beam 581 breaks 4.4 s
- gliders-aoa1 DONE (here; a1e436f97 built): rest w2 banks 10.7 deg no break; ls4 cartow no break, 'LIFT-OFF' at 29.5 s but h 1 to the end; ls4 winch released 374 m, glide, no break; geardip hook rows
- gliders-selflw1 NO VERDICT (here; 35a33832b built): pilot_trace w23->w23 rc=124 at 1500 s, empty log; not rerun
- pilotreds-8-a / pilotreds-8-m: DROPPED by * Pilot · reds (running them in its own container); never started; helper sessions archived 22:54Z
- heat-impact-3 DONE (here; 93d2f67ba built): HEATNET PASS; heat_impact exit 0, PASS->FAIL 45, FAIL->PASS 0, of 120 rows
- gliders-fix3 DONE (here; 521198311 built): still --hands: fastest node 5.9 m/s (was 35), tail beam 581 still breaks 4.2 s; archae cartow beam 581 at 6.0 s / winch beam 535 at 5.9 s; ls4 cartow rejected-takeoff (car stopped, released 1 m); ls4 winch released 372 m, COMPLETED
- cards-a4 DONE (helper cfb81b83f; verified + note 'rows complete; DERIVED/OPENORDER incomplete'): PASS 39 / FAIL 12; rerun DERIVED,OPENORDER alone queued here after pl-aero-g1
- cards-b4 DONE (helper b3ed7753a; verified by WORKER-5: 30 verdicts match, 45 FAIL rows all in summary): PASS 21 / FAIL 9 on 123b8cd79 - DMGGEAR, DMGCERTCOST, DMGCLUSTERS, DMGSETTLE, DMGWALL, DMGDAMP (4), DMGTYRE (5), DMGSCAR (2 of 111), DMGDETERMINISM
- ws526-sea-2 DONE (here; run 2 at 3600 s): 6/41/25 airborne (lift-off 23.0/26.0/22.4 s), 25 lands (FLARE/ROLLOUT), 117 rejected-takeoff stuck on the hump at 3.4 m/s, 122 NO VERDICT (cut 3600 s)
- ws526-sea-2 DONE (here; run 2 at 3600 s): 6/41/25 airborne (lift-off 23.0/26.0/22.4 s), 25 lands (FLARE/ROLLOUT), 117 rejected-takeoff stuck on the hump at 3.4 m/s, 122 NO VERDICT (cut 3600 s)
- gliders-fix4 DONE (here; e65e6a2dc built): still --hands NO break; archae cartow lift-off 11.6 s then fus beam 46 breaks at 222 m; archae winch line ~0.1 kN, no motion; ls4 cartow rejected; ls4 winch completed
- cutout-net-1 DONE (here; 3c9903b1b built): HEATNET/COWL/COOL PASS, 0 FAIL rows; plain.md + table.md (row 1)
- heat-impact-4 DONE (here; 9e55308ee built): heat_impact exit 0, PASS->FAIL 45 of 120, second section with the cures
- reds-jp5-3 DONE (here; 8dec759d6): page exit 0; float x 1.292256 repeats; jp5-2 vs jp5-3 differ only in 'at'
- gliders-drive1 DONE (here; 0e8dcc854 built): self x4 throw at t 0 (landRep tdInfo null); ENGID PASS; ENGINEDIALS FAIL 3; JOIN PASS on rerun alone; ENGPAGE no such id
- gliders-prop1 DONE (here; eaa11ccb5 built): glider_prop NO BLADE MESH x4; self throw at t 0 x4; PROP D 0.95 with cw_propD 1.17
- gliders-drive2 DONE (here; ba36ee36e built): emit 54, ENGINEDIALS PASS; self x3 lift off then tail break (beam 536 x2 at ~194 m, beam 582 at 96 m)
- gliders-fix5 DONE (here; 848e68ccb + master built): WINCH card FAIL RUNNER / master FAIL PERF; archae winch completed 61 m; archae cartow fus break 222 m; ls4 cartow released 364 m, winch 370 m
- gliders-prop2 DONE (here; c8e290245 built): clearances D 0.95-1.25 (skid margin 0.134 -> -0.016); self D 0.95 tail breaks; D 1.17 HOME rejected 35.9 s; D 1.17 w23 flies, no break
- gliders-drive3 DONE (here; b28721b8d built): Ruppert preset; self x3 lift off 6.3-10.6 s, 39-64 m, no break, CLIMB at 75 s
- gliders-prop3 DONE (here; 7673cce77 built): 15 prop runs; tail-down margin reaches +0.003 only at engY -0.09 D 0.95
- heat-impact-5 DONE (here; d63be1362 built): HEATNET FAIL 6, COOL PASS; PASS->FAIL 30/119
- reds-jp6-bis-1 DONE (helper; verified): END 0; stage 1 first bad 0b7b349fb, stage 2 first bad 04d475f47 (tools-only commit, same page build both sides - noted)
- ninefl-js DONE (here; p e7f7f0e1b / m 8dec759d6, built): p capsized, m completed
- hbphone-1 DONE (helper; verified e695b3f77): A PASS; B FAIL 3 (lifted, no stuck; chapters 04A/04B not build, not Lab deck; miss showed a chapter); C FAIL 3 (lifted; no chapter / picker next / Lab deck); no rig line on touch emulation
