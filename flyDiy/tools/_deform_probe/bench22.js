// PROBES ONLY (Deform, WS-505): the bench check (genLoadStatic) on the user's validated set (the 13 Nov rule: every REAL-FIGURES
// card, the Archaeopteryx, the PC-6s, the gates' five). For a BROKE UP: the first member's force in the plain (uncapped) solve
// at that g against its own limit - a member below its limit that is called torn is the false break.
// node bench22.js <core>
'use strict';const fs=require('fs'),path=require('path'),T=path.join(__dirname,'..');process.chdir(path.join(T,'..'));process.env.FLYDIY_STALE_OK='1';
const C=require(path.resolve(process.argv[2])),LB=require(T+'/_load_build.js');
const FILES=["bugReports/cessnaFloatsWOrks.json","builds/archaeopteryx_2026-11-10.json","builds/candidates/build_v7_ultralight_2026-09-05_floats.json","builds/candidates/camel_2026-10.json","builds/candidates/carbon_cub_ss.json","builds/candidates/cub_chord160.json","builds/candidates/dc3_2026-10.json","builds/candidates/electric_trainer.json","builds/candidates/jodel_geo.json","builds/candidates/ls4_2026-11.json","builds/candidates/pa18_floats_chord160.json","builds/candidates/pc6_drafting_2026-11-11.json","builds/candidates/pc6_floats_2026-11-13.json","builds/candidates/ruckus_2026-11-09.json","builds/candidates/ruckus_std_2026-11-09.json","builds/candidates/stearman_2026-10.json","builds/candidates/stol_cub_showcase.json","builds/candidates/superpetrel_V4_2.json","builds/candidates/tigermoth_2026-10.json","builds/cessna172_floats_2026-11.json","builds/cessna172r_2026-11-08.json","builds/cessna172r_floats_2026-11-08.json","builds/chinook_2026-09-21_corrected.json","builds/cub_2026-09-20.json","builds/cub_2026-09-20_corrected.json","builds/jodel_2026-09-20_corrected.json","builds/pa18_floats_2026-10-23.json","tools/fixtures/build_v7_ultralight_2026-09-05.json","tools/fixtures/test_copies/build_v10_birdman_2026-09-18.json","tools/fixtures/test_copies/c172r_wipline2350_stcprop_2026-10-20.json","tools/fixtures/test_copies/cessna172_2026-09-20_corrected.json","tools/fixtures/test_copies/superpetrel_V4_1.json"];
let falses=0;
for(const f of FILES){
  if(!fs.existsSync(f)){console.log(f.padEnd(62)+' | not in this tree');continue;}
  try{
    const def=C.buildGen(LB.loadBuild(f).spec),S0=def.spec||{},cfg={material:(S0.fuselage&&S0.fuselage.material)||undefined,wingMaterial:C.genSurfKey(S0,'wing',0)};
    const t=Date.now(),st=C.genLoadStatic(def,cfg);let extra='';
    if(st.verdict==='BROKE UP'&&st.breakFirst&&st.breakFirst.bi>=0){
      const bi=st.breakFirst.bi,kT=b=>(b.kTrue!=null?b.kTrue:b.k),b0=C.genCertBench(def,0),sub=(def.params.substepsTrue||def.params.substeps)||24;
      let Sy=null;const sys=()=>Sy||(Sy=C.genCertSystem(def,{kOf:kT,sub,pinned:b0.pinned,pos:b0.pos}));
      const fr=C.genCertForces(sys,C.genCertBench(def,st.breakAt).F),DS=C.makeSim(Object.assign({},def,{cert:null,params:Object.assign({},def.params,{damage:true})}),null),d=DS.beams[bi];
      const lim=st.breakFirst.how==='tension'?d.fy0:d.fc0,F=fr?Math.abs(fr[bi]):NaN,fal=F<lim;if(fal)falses++;
      extra=' | #'+bi+' '+st.breakFirst.cls+' '+(st.breakFirst.seam||'')+' '+st.breakFirst.how+' Lb '+(Sy?Sy.Lb[bi].toExponential(2):'?')+' plain '+(F/1e3).toFixed(1)+' kN vs limit '+(lim/1e3).toFixed(1)+' kN'+(fal?' FALSE BREAK?':'');
    }
    console.log(f.padEnd(62)+' | '+st.verdict+(st.breakAt!=null?' at '+st.breakAt+' g':'')+' | ult '+(st.ultYield!=null?st.ultYield.toFixed(0)+' %':'-')+' | '+(Date.now()-t)+' ms'+extra);
  }catch(e){console.log(f.padEnd(62)+' | THROW '+e.message);}
}
console.log('### '+FILES.length+' files, '+falses+' suspected false breaks');
