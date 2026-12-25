# WS-634: the shares, FIXED 25 Dec before any run (A0: "the numbers stand whatever the run says")

PAR.swirlBudget = { wing: 0.5, tail: 1.0 }

- wing 0.5: a tractor's wing behind the disc takes back half the slipstream's rotation.
  - Biermann & Herman, NACA Report 747 (1942): a wing in the slipstream "can be expected to remove about half the race
    rotation". The measured part: a mid-wing gave about half the efficiency gain of dual rotation (conclusion 2).
  - Purser & Spear, NACA TN 1146 (1946), pp. 10-11: the fin's angle taken as half the swirl right behind the propeller, and
    "the wing absorbed 50 percent of the slipstream rotation" as a rolling moment. The tail side force computed this way
    matched the test within 10-15 %.
  - Veldhuis, ICAS 2004-065: vortex-lattice results matched tests only with a swirl recovery factor of about 0.5.
  - Range 0.4-0.6. This is semi-empirical, not a measured angular-momentum budget.
- tail 1.0 = the conservation bound only: fin + stabs never take back more than the swirl that reaches them, (1 - 0.5) Qs.
  - No published tail share was found. TN 1146's method is exactly this: the tail sees the halved swirl and answers through
    its own polar, with no further factor, and that matched the measured side force.
  - Only check, not a tune: the XF6F-4's swirl sidewash at the rudder in a rated-power climb is about 5-6 deg (NACA ARR
    L5H09, 1945, Table IV, idle subtracted).
- Applies where the wash reaches the wing (any wing strip with wash > 0); a pusher or a wing out of the wake takes 0.
- The PDFs are in the session scratchpad (swirl/), private, never committed.
