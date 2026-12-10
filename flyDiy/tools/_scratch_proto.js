// SCRATCH, never for master. A PROTOTYPE of a wing the garage does not have: a carbon spar and D-box under fabric. It stands in fabricAlu's place in this process only:
// carbon's members, fabric's drag and fabric's torsion; the cover's weight is INFERRED (PROTO_COVER, kg/m2: the cloth and a carbon leading edge; the D-tube row has 0.6)
'use strict';
const C = require('./flight_core.js'), M = C.GEN_SURF_MATERIALS, K = M.carbon;
if (process.env.PROTO_COVER) Object.assign(M.fabricAlu, { phys: K.phys, lin: K.lin, refGross: K.refGross, cover: +process.env.PROTO_COVER });
