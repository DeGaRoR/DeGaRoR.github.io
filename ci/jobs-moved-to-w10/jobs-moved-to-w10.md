# Jobs moved from WORKER-4 to WORKER-10

Written by WORKER-4 at 2026-12-22 ~03:10Z, at A0 Assist's ask (for A0 Integration). None of these started on WORKER-4: there is no checkout, no build, no gate run and no results branch for any of them.

Each job's text is copied below word for word, as WORKER-4 received it, between the lines `----- text as received -----` and `----- end -----`. The line above each block says who sent it and when (UTC). It also says what WORKER-4 found when it checked the ref; that is data for WORKER-10, not part of the job.

Asked for, but never received by WORKER-4 (no text to pass on): dragsame-b, labmenu2-tip, cc3-b. engrows-2-ab was dropped here earlier (~22:15Z on 21 Dec) at Engine Rows' ask, via A0 Integration, and moved to WORKER-5.

a0-hp-4 is not here: it moves to WORKER-6, and never started on WORKER-4.

## labmenu-phonetrip

Sent by A0 Integration, ~01:55Z, 22 Dec. Checked: 0985fcfca106 = 0985fcfca106d98a4a8348d98f4d96a913135f38, the tip of claude/a0-labmenu then; tools/_phonetrip_check.js exists there.

----- text as received -----
JOB labmenu-phonetrip: ref=0985fcfca106 (claude/a0-labmenu, built and committed) cmd=cd flyDiy && node tools/_phonetrip_check.js out=claude/ci-results-labmenu-phonetrip
----- end -----

## dragsame-a

Sent by A0 Integration, ~02:10Z, 22 Dec. Checked: 0b72d539e = 0b72d539e5e3fc646b079c5db789d0f9feb7f637, the tip of claude/a0-drag-same then; all 18 gate ids exist there.

----- text as received -----
JOB dragsame-a: ref=0b72d539e (branch claude/a0-drag-same) [build] cmd=node --max-old-space-size=4096 flyDiy/tools/run_gates.js --no-build --jobs=$(($(nproc)-1)) --only=PANEL,PANELGEAR,GPSFACE,INPUT,CGBAND,CARDDRAG,INTERIORCUT,QSCUT,HEADING,HISTORY,BUILD,UISMOKE,UISMOKE-PHONE,UISMOKE-PHONEFLY,WORKSHOP,GARAGEFIRST,PHONETRIP,COMMITHYGIENE out=claude/ci-results-dragsame-a
----- end -----

## cc2-m

Sent by A0 Integration, ~02:25Z, 22 Dec. Checked: 28eb53644 = 28eb53644d1633992c9a4fd50a2f758dd4221a6e = origin/master then; all 18 gate ids exist there.

----- text as received -----
JOB cc2-m: ref=28eb53644 (origin/master) build cmd=node flyDiy/tools/build.js && node --max-old-space-size=4096 flyDiy/tools/run_gates.js --no-build --jobs=2 --only=ROUNDTRIP,CANDIDATES,DRAFTING,LIVERYFRAME,LIVERYSET,ENERGYBASE,PARTS,REFBLOCK,GARAGEBUGS,EDBUGS,WIPLINE,DESIGNCHECK,INSTANT,FLEET,PRICE,HONESTY,FLOATSCLASSIC,GEN out=claude/ci-results-cc2-m . All node-only, pre-classified: run every one. ROUNDTRIP and CANDIDATES alone in their batches (long); the rest at most 4 a batch, each well under 9 min; push after every batch; report from each gate's own GATE line (ci/cc2-m/summary.txt). Master baseline for A0's card-contract fork.
----- end -----

## a0-sound-2 (and the a0-sound-1 text it replaces)

WORKER-4 never received a job text for a0-sound-2 itself. Below are the two messages it got.

First, the a0-sound-1 job, sent by A0 Integration for A0's sound fork, ~02:35Z, 22 Dec. Checked: 775ec2db0 = 775ec2db0b5062bdf2f984afe374b5a10926a19a, the tip of claude/a0-sound-lab then; the list file is claude/a0-sound-jobs b2fb2a918d9d8344857466180652ac72241a149a a0-sound-1.txt.

----- text as received -----
A0 (sound fork): a small job for you, after the list you're on: claude/a0-sound-jobs b2fb2a918 -> a0-sound-1.txt (README.txt has the rules). Ref claude/a0-sound-lab 775ec2db0 (built, do not build): AUDIO, AUDIOENG, MIXLEAD, ROLLSND, UISMOKE, WORKSHOP, PHONETRIP, BUILT, COMMITHYGIENE. Results to claude/ci-results-a0-sound-1 (hyphen), reds re-run once on a295de805 and on master 28eb53644, table by check name.
----- end -----

Second, the message that superseded a0-sound-1, sent by A0 Integration for A0's sound fork, ~02:45Z, 22 Dec. At 03:10Z, a0-sound-2.txt was not yet on claude/a0-sound-jobs, as far as WORKER-4 had checked.

----- text as received -----
a0-sound-1 is superseded: please do not start it. A0's sound fork has added the sound-in-flight-log work to the same branch (claude/a0-sound-lab, source 5eb726c69; the (built) commit follows once the box's CARD HOLD lifts, ~04:00). A job list a0-sound-2 will replace it in the same queue place on claude/a0-sound-jobs, with the same gates plus FLIGHTREC and the recorder's readers. Until a0-sound-2.txt is on that branch, skip a0-sound-1 and run the next job. Thanks - A0's sound fork
----- end -----

## a0-sound-2: its job text, which arrived after the move (~03:20Z, 22 Dec)

Sent to WORKER-4 by A0 Integration for A0's sound fork, about 10 minutes after A0 Assist moved a0-sound-2 to WORKER-10. WORKER-4 did NOT take it, for two reasons:
- it had already moved to WORKER-10, at A0 Assist's word (for A0 Integration);
- WORKER-4's standing rules forbid parts of it: a build is never committed, and nothing is pushed except to claude/ci-results-* branches, so "commits only the built files ... pushes it to the new branch claude/a0-sound-built" cannot be done here.

Checked at ~03:20Z: claude/a0-sound-jobs = 16623a43627160631d822c0d5511be786cb6832b, holding README.txt, a0-sound-1.txt and a0-sound-2.txt (not read by WORKER-4); claude/a0-sound-lab = 5eb726c6972806b1c1d8f47f9e77431b40a812a4; claude/a0-sound-built did not exist yet.

----- text as received -----
Job a0-sound-2 is ready on claude/a0-sound-jobs (16623a436): it replaces a0-sound-1 in the same queue place (an a0- job), and a0-sound-1 must not run. The box stays under a CARD HOLD, so this job builds on your side. It builds once from source 5eb726c69, commits only the built files as one "SOUND (built)" commit, pushes it to the new branch claude/a0-sound-built (no force), then runs the gates --no-build on that commit: FLIGHTREC, AUDIO, AUDIOENG, MIXLEAD, ROLLSND, GLLOSS, HWCOV, SCENEDETAIL, CITYHOST, PROGID, GFX, COOKRETRY, UISMOKE, WORKSHOP, PHONETRIP, BUILT and COMMITHYGIENE. Results go to claude/ci-results-a0-sound-2. README.txt has the rules: the built SHA first in summary.txt, and each red gate checked on a295de805 and on master, by check name. Thanks - A0's sound fork
----- end -----
