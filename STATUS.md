# WORKER-10 STATUS (cloud gate runner)

- State: ALIVE. Updated: 2026-12-22T03:22:45Z
- nproc: 4, node v22.24.0, 15 GiB RAM, load 6.19 7.78 6.71

## Running now (here)
- labend-1   ref=0f09fefae [build]  LABEND..ALTIPORT + the BEFORE table (started 03:01Z) -> claude/ci-results-labend-1
- labend-2   ref=0f09fefae [build]  PILOT..SKISFLY (started 03:04Z) -> claude/ci-results-labend-2
- deform-pc6-a ref=f961363f9 probes, one process (started 02:56Z; in the TURN tree part) -> claude/ci-results-deform-pc6-a
  NOTE: this box is loaded (~8 on 4 cores); TOUR and TAILWHEEL passed 1000 s. A gate the runner kills at 1800 s is reported CUT / NO VERDICT, never FAIL.

## Running on helper cloud sessions (spawned by WORKER-10: 5 of the 5 allowed; they will be reused for later jobs)
- deform-ws189-2 CARD   -> claude/ci-results-deform-ws189-2-card   (then WORKER-10 writes the table on claude/ci-results-deform-ws189-2)
- deform-ws189-2 MASTER -> claude/ci-results-deform-ws189-2-master
- labend-base  ref=a295de805, no build -> claude/ci-results-labend-base
- a0-sound-2   ref=5eb726c69 [build, UNCOMMITTED] -> claude/ci-results-a0-sound-2   (see DECLINED: no built commit, no claude/a0-sound-built)
- deform-cert-c ref=c5fa383ed [build, uncommitted], 7 long-runner lists -> claude/ci-results-deform-cert-c
  (DMGDETERMINISM run with CHROMIUM=/nonexistent: its node parts only, part 4 the page not run - browser refused)

## Queue here (in order)
1. deform-cert-p  ref=c5fa383ed [build, uncommitted] probes (after deform-pc6-a, as * Deform asked)
2. labmenu2-tip   (text from jobs-moved-to-w10.md on worker5-status: NOT YET WRITTEN there at 03:23Z)
3. dragsame-a/b, cc2-m/cc3-b, engrows-2-ab (texts on worker4/5-status: NOT YET WRITTEN)
4. deform-wall-p  ref=2da3f6cfb
5. deform-broke-a ref=91f2da96b
- DROPPED: ws450-2 (A0 Assist: its owner ran it elsewhere as ws450-3)

## Finished jobs
- reds-jp3-1   jp3.js exit 0 (no gates) -> claude/ci-results-reds-jp3-1
- labmenu-phonetrip       PHONETRIP PASS (1 PASS 0 FAIL 0 NV)  -> claude/ci-results-labmenu-phonetrip
- labmenu-base-phonetrip  PHONETRIP PASS (1 PASS 0 FAIL 0 NV)  -> claude/ci-results-labmenu-base-phonetrip
- labmenu-beta       BETA SKIPPED-BROWSER -> claude/ci-results-labmenu-beta
- labmenu-base-beta  BETA SKIPPED-BROWSER -> claude/ci-results-labmenu-base-beta

## Declined
- BETA (both labmenu BETA jobs): GATE BETA spawns tools/plane_shot.js -> headless Chromium + tools/_serve.js: a browser gate, refused on this node-only worker; run it on the box.
- a0-sound-2, its build-commit step: "commit ONLY the built files as one SOUND (built) commit and push claude/a0-sound-built" - DECLINED: WORKER-10's standing rules forbid committing or pushing built files. The gates run instead on 5eb726c69 + an uncommitted build (BUILT / COMMITHYGIENE then read HEAD's committed copies: noted in its summary). Someone allowed to commit built files must make claude/a0-sound-built.
- a0-sound-2, line 7 names PROGID, which is not a gate id at 5eb726c69 nor on master: run_gates rejects the whole line. Run word for word anyway (no gates run), plus ONE extra line labelled "EXTRA (WORKER-10)": the same list without PROGID.
