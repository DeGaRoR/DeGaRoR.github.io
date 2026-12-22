# HEAT-NET impact table (2026-12-22T22:21)

Each cell: hot-climb margin + limit / taxi margin / cooling cdA m2. Fins' drop per engine (H1c law, at the hot climb's need).

| row | plane | kind | OFF (today) | T1 net, today's openings | T2 net, ring+band | ring m2 | band m2 | units ring/band | flag | T2 openings |
|---|---|---|---|---|---|---|---|---|---|---|
| file | blue_plane_4_2026-12-20 | measured pusher | 1.229 outlet / 1.299 / 0.038 | 0.798 engine / 1.592 / 0.036 | 0.799 engine / 1.596 / 0.036 | 0.013 | 0.000 | 0.013/0.000 | PASS->FAIL | face- scoop+ ring+ gills+ |
| file | dart40_side_scoops | | ERR ENOENT: no such file or directory, open '/tmp/claude-0/s/667929134728/scratchpad/dart40/flyDiy/builds/demo/dart40_side_s | | | | | | | |

PASS->FAIL: 1, FAIL->PASS: 0, of 2 rows.

## Failing on the network (T2), with the cure and the uncertain terms

cure = the smallest extra outlet (one opening) that gives 1.0, and the same area as a lowered-bottom gap; "none" = 0.25 m2 does not (the fins or the inlet bind). Then the margin with the fins' drop x0.8 / ram recovery 0.95 / discharge 0.75.

| row | plane | engine | T2 margin | limit | today | cure m2 | as a gap cm | where | fins x0.8 | ram 0.95 | Cd 0.75 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| file | blue_plane_4_2026-12-20 | Continental IO-550-N | 0.799 | engine | 1.229 | none (0.897) |  |  | 0.866 | 0.828 | 0.827 |
