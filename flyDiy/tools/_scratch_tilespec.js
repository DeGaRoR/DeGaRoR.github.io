// SCRATCH, never for master (Pilot, 10 Dec 2026). CORE=<flight_core file> swaps the core.
{const p=require('path'),M=require('module'),o=M._resolveFilename;if(process.env.CORE)M._resolveFilename=function(r,...a){const f=o.call(this,r,...a);return f.split(p.sep).join('/').endsWith('/flyDiy/tools/flight_core.js')?p.resolve(process.env.CORE):f;};}
process.env.FLYDIY_STALE_OK='1';
// node tile.js : the Beaver the new-aeroplane TILE makes (Planes' steps, 10 Dec), written to tile_spec.json, with its mass and propeller clearance (965 kg, +0.263 m expected; 1201 and -0.26 = the card)
process.env.FLYDIY_STALE_OK='1';const path=require('path'),fs=require('fs'),T=__dirname;const C=require(path.join(T,'flight_core.js')),J=require(path.join(T,'_load_build.js'));
const NL=require(path.join(T,'_newplane_lib.js'));NL.init();const NP=require(path.join(T,'_new_plane.js')),A=require(path.join(T,'_cage_design.js')).ARCHETYPES.find(q=>q.key==='beaver');
const c=NP.complete(NP.fromArchetype(A));if(c.cleared.length)throw new Error('not a tile, '+c.cleared);const q=NL.judge(c.choices,{hop:false,keepSpec:true});if(!q.spec)throw new Error(q.fails.join(' | '));
const s=J.gameSpecFull({v:q.spec.v,spec:q.spec}).spec,d=C.buildGen(s),m=d.nodes.reduce((a,n)=>a+n.m,0),p=C.genShakedown(d,{corners:false}).propClear;const k=x=>typeof x==='number'?x:x&&(x.v??x.value??x.got);console.log('tile:',m.toFixed(0)+' kg',d.beams.length,'members, prop clearance',JSON.stringify(p),'| judge says',q.fails.join(' | '));
if(!(Math.abs(m-965)<15))throw new Error('not the 965 kg plane');fs.writeFileSync('tile_spec.json',JSON.stringify(s));console.log('written');
