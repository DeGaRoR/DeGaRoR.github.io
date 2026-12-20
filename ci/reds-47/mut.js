// planted faults in copies of the gates: what still counts must fail, what is parked or only a time must not
const fs=require('fs'),cp=require('child_process');const only=process.argv[2];
const M=[
['premraster_nan','_premraster_check.js',"const d = Math.abs(W.terrainH(x, z) - exact(x, z)); errs.push(d);","const d = errs.length === 777 ? NaN : Math.abs(W.terrainH(x, z) - exact(x, z)); errs.push(d);",1],
['premraster_index','_premraster_check.js',"if (O0.surfaceAt(x, z) !== O0.surfaceAtScan(x, z)) sBad++;","if (O0.surfaceAt(x, z) !== O0.surfaceAtScan(x + 1, z)) sBad++;",1],
['premcook_off7cm','_premcook_check.js',"const d = Math.abs(hc - ha); errs.push(d);","const d = Math.abs(hc - ha) + (!onMicro && n === 5000 ? 0.07 : 0); errs.push(d);",1],
['premcook_bumpy30cm','_premcook_check.js',"const d = Math.abs(hc - ha); errs.push(d);","const d = Math.abs(hc - ha) + (onMicro && !worstM ? 0.3 : 0); errs.push(d);",0],
['story_places','_storypack_check.js',"if (u[k]) used.add(u[k]);","if (u[k] && 0) used.add(u[k]);",1],
['look_slot','_dmg_look_check.js',"m.planMs = Math.max(m.planMs, ms); m.planN++;","m.planMs = Math.max(m.planMs, ms); m.planN++; m.slotBad++;",1,['--only','jodel']],
['look_slow','_dmg_look_check.js',"m.planMs = Math.max(m.planMs, ms); m.planN++;","m.planMs = Math.max(m.planMs, ms + 50); m.planN++;",0,['--only','jodel']]];
for(const [n,f,a,b,red,args] of M){if(only&&!n.includes(only))continue;const s=fs.readFileSync('tools/'+f,'utf8');if(s.split(a).length!==2){console.log('MUT '+n+' ANCHOR '+(s.split(a).length-1));continue;}
 const t='tools/_mut_'+n+'.js';fs.writeFileSync(t,s.replace(a,()=>b));const r=cp.spawnSync(process.execPath,['--max-old-space-size=6144',t,...(args||[])],{encoding:'utf8',maxBuffer:1e9});fs.unlinkSync(t);
 const L=r.stdout.split('\n');console.log('MUT '+n+' exit '+r.status+' wanted '+(red?'red':'green')+' -> '+((r.status!==0)===!!red?'AS WANTED':'NOT AS WANTED')+'\n'+L.filter(l=>/FAIL|PARKED|over 2 ms/.test(l)).slice(0,6).map(l=>'   '+l.slice(0,300)).join('\n')+(r.stderr?'\n   err '+r.stderr.slice(0,300):''));}
