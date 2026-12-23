pilotreds-1 final gate logs (* Pilot - reds). The ready: claude/ready/pilotreds-1 = 4d4cffe4a1f621f16685a9a577311d3fba471118.
On 4d4cffe4a (the ready itself):
  p8a_1.txt      ROUTE, LINEUP, PILOTMATRIX
  p8a_tour.txt   TOUR (4 shards)
  p8a_rest.txt   TAKEOFF, RADIALDIV, TAXICLEAR, ONEWAYLAND, TAILWHEEL, FLIGHTQ, TOW, DMGTYRE, APSMOOTH, MISSIONFEAS
  destto_a.txt   DESTTO
On cadfbfd6b (its parent minus the two ROUTE commits, whose code runs only on legs both ends drawn):
  route_unify_new.txt  ROUTE (the old reds) + UNIFY
  tour_alt_new.txt     TOUR, ALTIPORT, WS109
  skis_slope_tip.txt   SKISFLY, SLOPE (skis_slope_master.txt: the same on master 28eb53644)
  destto_c.txt, p8m.txt   DESTTO, PILOTMATRIX + LINEUP (the A/B of the ROUTE commits)
Master's rows: pilotreds-2m-b (W5, 28eb53644).
