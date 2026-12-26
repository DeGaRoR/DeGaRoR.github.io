// planes-dartgear-1 part 4 (WORKER-4; a file in place of node -e, same code path): the Dart 20 (builds/player/blue_plane_2026-12-20.json)
// through tools/_load_build.js gameSpec, with tw_probe.js's PRESET.twiniv cage writes (copied from tw_probe.js at this tree), then
// C.buildGen(C.genMigrateSpec(spec)); prints the CG (mass-weighted mean of def.nodes, and genShakedown's cgX), the main wheels'
// nodes (def.refs.mains) and the tail contacts (def.refs.tw / tw2 and every node tagged TW*), x and z of def.nodes[i].p = [x, y, z].
const path=require('path'),fs=require('fs');const R=process.cwd();
const C=require(path.join(R,'tools/flight_core.js'));const LB=require(path.join(R,'tools/_load_build.js'));
const src=fs.readFileSync(path.join(R,'tools/tw_probe.js'),'utf8');
const TD=eval('('+src.match(/const TD = (\{[^}]*\})/)[1]+')'); const IV=Object.assign({},TD,eval('('+src.match(/twiniv: Object\.assign\(\{\}, TD, (\{[^}]*\})\)/)[1]+')'));
const r3=v=>Math.round(v*1000)/1000;
function run(label,extra){
  const raw=JSON.parse(fs.readFileSync(path.join(R,'builds/player/blue_plane_2026-12-20.json'),'utf8'));
  const sp=raw.spec||raw; sp.cage=Object.assign({},sp.cage,IV,extra);
  const d=C.buildGen(C.genMigrateSpec(LB.gameSpec(raw)));
  let M=0,X=0,Z=0; for(const n of d.nodes){M+=n.m;X+=n.m*n.p[0];Z+=n.m*n.p[2];}
  let sh=null; try{sh=C.genShakedown(d);}catch(e){}
  const xz=i=>i==null?null:(Array.isArray(i)?i.map(j=>({node:j,tag:d.nodes[j].tag,x:r3(d.nodes[j].p[0]),z:r3(d.nodes[j].p[2])})):{node:i,tag:d.nodes[i].tag,x:r3(d.nodes[i].p[0]),z:r3(d.nodes[i].p[2])});
  const twTagged=d.nodes.map((n,i)=>[n,i]).filter(([n])=>/^TW/.test(n.tag||'')).map(([n,i])=>({node:i,tag:n.tag,x:r3(n.p[0]),z:r3(n.p[2])}));
  console.log(JSON.stringify({case:label,cage:Object.assign({},IV,extra),cg:{nodesMass:r3(M),x:r3(X/M),z:r3(Z/M),shakedownCgX:sh?r3(sh.cgX):null,shakedownMass:sh?r3(sh.mass):null},mains:xz(d.refs.mains),tw:xz(d.refs.tw),tw2:xz(d.refs.tw2),twTaggedNodes:twTagged}));
}
run('twiniv',{}); run('twiniv + s1Z=0.38,s1X=0.66',{s1Z:0.38,s1X:0.66});
