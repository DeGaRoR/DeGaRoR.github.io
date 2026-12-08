// Megan (bush) in the user's Cub HOME>tw_ski, the UNIFY STRIP way: print every fault with its note and time, the leg's record
'use strict';
const fs = require('fs'), path = require('path');
const T = process.argv[2] || __dirname, ROOT = path.join(T, '..');
const prof = process.argv[3] || 'bush';
const PT = require(path.join(T, 'pilot_trace.js')); PT.loadPanel();
const C = require(path.join(T, 'flight_core.js'));
const IN = require(path.join(T, 'island_node.js'));
const TR = require(path.join(T, '_tour_lib.js'));
const SH = require(path.join(ROOT, 'src', 'viewer', 'sim_host.js'));
let HOST = null; const mk0 = SH.makeSimHost;
SH.makeSimHost = function () { const H = mk0.apply(this, arguments); HOST = H; return H; };
const TW = TR.tourWorld(C, IN, fs), W = TW.W;
const CUB = path.join(ROOT, 'builds', 'cub_2026-09-20_corrected.json');
const def = TR.defOf(C, PT, CUB);
const R = TR.flyTour(C, W, def, ['HOME', 'tw_ski'], { game: { profile: prof === 'expert' ? undefined : prof, lineup: true }, roundOK: 'nv_strip', tMax: 1800, log: L => {
  const Rp = HOST && HOST.ap && HOST.ap.report, A = Rp && Rp.appr;
  const o = {}; for (const k of Object.keys(L)) { const v = L[k]; if (typeof v !== 'function' && k !== 'trace') o[k] = v; }
  console.log('LEG', JSON.stringify(o, (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v).slice(0, 4000));
  console.log('APPR', JSON.stringify(A || null).slice(0, 1500));
  console.log('PHASES', JSON.stringify((Rp && Rp.phases) || []).slice(0, 2500));
  console.log('VERDICTS', JSON.stringify((Rp && Rp.verdicts) || []).slice(0, 2500));
} });
