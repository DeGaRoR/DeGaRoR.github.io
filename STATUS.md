2026-12-31T08:49:37Z
RUNNING: gs-rows13 since 08:47Z 31 Dec (A0's A/B; BASE e7faf15733 / BR 3d72cb4324; alone; claude/ci-results-gs-rows13). NOTE for A0: '--rows 13' (and 13,13b) runs NO row 13 in either tree - the check ends any --rows run after row 8 ('if (ROWS) ... process.exit' before row 10: e7faf15733 line 299, 3d72cb4324 line 304); the six such runs printed only 'rows 13,13b alone: 0 failed' in 0.1 s (kept in void/). My call (no gate edit): the same six runs, same order, as the whole check with no flag (~14 min each, ~85 min), rows 13 / 13b read from each; restarted 08:53Z | then: IDLE (kept free) | DONE: groundstore-1 edc5c43de in ci/groundstore-1-3d72/ (PASS 13 / FAIL 1: COVERBLOCKS 13b; control as asked), coverlayers-2 1888aa0d9 (PASS 6 / FAIL 0), coverlayers-1 2d2bd8f30, ws889-3 aba73b952, and earlier (see older STATUS) | PARKED: reds-c2-2 | no helpers
QUEUE PLACES: 1 gs-rows13 (here)

WORKER-5: node v22.23.5, 4 CPUs, 15 GiB RAM, no swap. One heavy job at a time.

Finished jobs:
BROWSER NOTE (reds-full8d-5, 8dec759d6): PHONETAP FAIL (2) = 'page_rig: not on a real GPU' (SwiftShader) and PILOTPAGE FAIL (4) = 'no page target' - the cloud has no GPU; FAIL by their own GATE lines, but no game verdict: they need the GPU box.

(last 36 of 328; every result is on its claude/ci-results-<id> branch)
covr-3
ep2g9-5
cr2-5
ws8592-B
c30tv-5
ws8593-A
wp4-T
c30tv-T2
w862p-T
tsl-1
tsl-2
sgl-1
w8622p-T
tsl-3
sgp-T
c30tv-TR
c30tv-WW
w866-T
w8662-T
w8662p-T
tsl-4
cand-4-WP
vegdesk-1-WP
final-V160-WG
c30f-5
swirlnew-1
swirlnew-2
swirlnew-3
swirlnew-4
swirlnew-6
pilot-swirltry-6
b5f3-rollanim
ws889-3
coverlayers-1
coverlayers-2
groundstore-1-3d72
