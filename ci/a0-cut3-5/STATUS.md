# a0-cut3-5: STOPPED (dropped by WORKER-7)

Stopped at 2026-12-22T17:13:07Z by WORKER-7d because WORKER-7 dropped this job for this runner ("a0-cut3-5 stays dropped for you") and assigned a0-cut4-5 instead. No DONE line, and the job is incomplete.

Progress at the stop (HEAD 1bcac9b094a611a7f434e84d58b5aa15277133da, checked):
- L1 fetch of master: rc 0. L2: HEAD checked. L3: run_gates_long.js made (not committed).
- L4 ROCKDARK: GATE ROCKDARK: PASS
- L5 mist checks: _mist_default_check.js exit 1 (AssertionError, see L05.log); _mist_scope_check.js exit 0
- L6 CABINFAR: see L06.log (BATTERY: PASS)
- L7, L8 _linkframe_check.js: NO VERDICT (THROW): tools/_linkframe_check.js is not in commit 1bcac9b (MODULE_NOT_FOUND)
- L9 DERIVED per aeroplane: list:41 and list:2 done (see L09.log); list:11 was killed mid-run by the stop
- L10 to L15: not run
