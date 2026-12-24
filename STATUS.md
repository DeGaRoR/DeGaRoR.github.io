2026-12-24T16:11:49Z
RUNNING: reds-fch-3 since 16:01Z (* A0 REDS; 4011e0c53) in a pause of reds-fullbr-3b (paused after line 11 of 25); then reds-fch-4 (e4a666e51; the correction came after fch-3 had started, so both run, as told); then 3b resumes | DONE since: reds-pc6ab-1 bf7461491, reds-fch-2 d9e0ea58f, reds-fch-1 3c861cc92, reds-pre-4 3c0b7f9a2, reds-pre-3 bdf736d86, reds-pre-m1 5b7c4b291 | ON HELPERS: perf-garage-2 then 2b (A0 Assist); gliders-gates1m (master a6ee96595)
QUEUE PLACES: 1 reds-fch-3 (here, in the pause) / 2 reds-fch-4 (here, same pause) / 3 reds-fullbr-3b (resumes at line 12) / 4 reds-d58bis-1 (low priority, between the lists) / 5 reds-fullbr-4b / 6 perf-garage-2 + 2b (helper) / 7 gliders-gates1m (helper)

WORKER-5: node v22.23.5, 4 CPUs, 15 GiB RAM, no swap. One heavy job at a time.

Finished jobs:
BROWSER NOTE (reds-full8d-5, 8dec759d6): PHONETAP FAIL (2) = 'page_rig: not on a real GPU' (SwiftShader) and PILOTPAGE FAIL (4) = 'no page target' - the cloud has no GPU; FAIL by their own GATE lines, but no game verdict: they need the GPU box.

(last 36 of 188; every result is on its claude/ci-results-<id> branch)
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
pl-aero-g1 FINAL 4513db745
heads-3 DONE
gliders-size2 132d17437
brutus1-heads
brutus1-engn
reds-ws582-3
ws553-a16
gliders-size3
brutus1-ws554
gliders-size4
reds-fctm-1
reds-fcld-1
gliders-skid1
cards-a4 rerun
gliders-skid2
gliders-skid3
brutus1-ungf
reds-pre-m1
reds-pre-3
reds-pre-4
reds-fch-1
reds-fch-2
reds-pc6ab-1
