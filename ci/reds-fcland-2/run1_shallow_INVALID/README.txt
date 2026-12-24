RUN 1 - INVALID AS A BISECT RESULT (kept as evidence). Helper 9, 2026-12-24 00:23:15Z -> 01:45:57Z, the job's literal command, END 0.
Its "stage 1 first bad: 0611353b4 PHONE-LIGHT (built)" is an artifact of the container's SHALLOW clone: .git/shallow (60 lines) lists
0611353b46a332101c2ee79da978d56f0656111d as a shallow boundary, so git saw it as parentless (git log --format=%P printed nothing;
rev-list --first-parent --count 7da4f5836..0611353b4 = 1). Its real parent is 7658a14c2057b98c6619746f3b781e38fbeee44f (git cat-file -p,
and GitHub's commit API). The first-parent walk therefore stopped at it, and the bisect called the oldest commit it could see "first bad".
What the probes themselves show (each probe_<sha>.log, the ROW line from p_fcrow.sh, baseline / now):
  7da4f5836 (hotfix 92)     cub boot/garage:landing/draws.total 12304 12540  -> good (<= 12865)
  0611353b4 0e6cd340a 227d73544 4fbab45ec 790154f72 7ddf3c941 add5fc655 bf4677327: 12304 13189 -> bad
So the bad change is at 0611353b4 or EARLIER on the first-parent line, after 7da4f5836. Re-run in a full-history clone: see run.log.
