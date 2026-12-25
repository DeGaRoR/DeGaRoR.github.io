# ci-results-route-172r-1

Branch claude/pilotreds-route-172r-1 = a6c3f93471204d68d185b71442be1b3704566c07 (one commit on recut-3 e8771cc69; gate file only, tools/_route_check.js).

- `route_a6c3f9347.log`: `run_gates --only=ROUTE --no-build --jobs 2` -> ROUTE PASS (3 shards, 443.6 s).
- `route_show_model_flymetal.log`: `_route_check.js --show --only model,fly:metal` -> GATE ROUTE: PASS, the rows word for word.
- `commithygiene.log`: GATE COMMITHYGIENE: PASS.

Rows (from the --show log):
- ok fly:metal: the drawn profile is clean for this aeroplane (no conflict, no point it cannot make) (min clearance 66 m, vs 2.4 1.5 -1.0 -0.8 -1.0 (WP1 asks 2.36 m/s of the plan limit +2.55))
- ok ROUTE-172R (a): the flown route (WP1 1727 / -2563 / 168 m) is clean for the real 172R inside its own plan limit (WP1 asks 2.355 m/s of the limit +2.549 (7.6 % under))
- ok ROUTE-172R (b): the 175 m drawing WARNS on the real 172R at drawing time (WP1 asks 2.625 m/s against the limit +2.549: climbs 2.6 m/s, plan limit +2.5)
- ok ROUTE-172R (c): the law removed: (b) red; WP1 back at 175 m: (a) red
- ok PILOT-PROFILE's planner flies the gate route as drawn (168->168 ...)

Base for comparison: recut-2 / brutus-3 ROUTE = FAIL (1): "fly:metal: the drawn profile is clean ... - WP1 climbs 2.6 m/s, plan limit +2.5".
