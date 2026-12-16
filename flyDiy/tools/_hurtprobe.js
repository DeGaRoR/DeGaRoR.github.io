// hurtprobe.js <root flyDiy> <card>: trees and drops at several speeds; what the damage rule said against how far the full cabin's parts moved
const fs=require('fs'),path=require('path'),X=process.argv[2].replace(/\/?$/,'/');
(async()=>{const{openPage}=require(X+'tools/_page_node.js');const P=await openPage({quiet:true,storage:{'flydiy.wip':fs.readFileSync(X+process.argv[3],'utf8')},query:'simw=0&damage=1'}),W=P.win;
await P.until(()=>W.BOOT&&W.BOOT.state==='gone',600000);W.document.getElementById('bGo').click();await P.until(()=>{const t=(W.FLYDIY_TRIPS||[]).slice(-1)[0];return !!(t&&t.kind==='rollout'&&t.done&&W.BOOT.state==='gone');},900000);await P.frames(60);
const FP=W.FLIGHT_PROBE,CF=W.CABIN_FAR,DS=()=>W.FLYDIY_DMG_STATE();let args=null;const fr=CF.frame;CF.frame=function(...a){args=a;return fr.apply(this,a);};await P.frames(1);CF.frame=fr;
console.log('==',process.argv[3]);
const cases=[['tree',4,0],['tree',7,0],['tree',10,0],['tree',15,0],['tree',7,2.5],['tree',12,2.5],['tree',20,2.5],['drop',3,0],['drop',5,0],['drop',7,0]];
for(const[how,v,off]of cases){const m=FP.model(),sim=FP.sim(),world=FP.world(),def=args[5],toDef=args[6],F=m.cabinFar;CF.S.force='full';FP.setManual(true);sim.ctl.thr=0;sim.ctl.brake=0;await P.frames(5);
const low=()=>{let y=Infinity;for(let i=1;i<sim.p.length;i+=3)y=Math.min(y,sim.p[i]);return y;},place=async o=>{let ok=false;FP.place(o).then(()=>{ok=true;});await P.until(()=>ok,120000);};
const[xA]=sim.axes(),hl=Math.hypot(xA[0],xA[2]),fx=-xA[0]/hl,fz=-xA[2]/hl,c=sim.cgPos(),g=world.terrainH(c[0],c[2]);
const dv=how==='tree'?[v*fx,0,v*fz]:[0,-v,0];await place({at:[c[0],g+(how==='tree'?0.05:0.4)+c[1]-low(),c[2]],zeroV:true,dv});
if(how==='tree'){const a=sim.cgPos(),D=6,tx=a[0]+fx*D-fz*off,tz=a[2]+fz*D+fx*off,gt=world.terrainH(tx,tz);world.treeHits.set('fill:hurtprobe',[tx,tz,gt,0.25,gt+10]);}
await P.frames(how==='tree'?240:150);
const D=DS(),Z=F.zone||null,br=D?D.br.slice():[],by={},at={};for(const i of br){const b=def.beams[i];by[b.sec]=(by[b.sec]||0)+1;if(Z&&(Z.nodes.has(b.a)||Z.nodes.has(b.b))&&!Z.beams.has(i))at[b.sec]=(at[b.sec]||0)+1;}
// the full cabin's own parts: how far from where they were drawn whole (the group's frame), the dash plate apart; triangles gone
let mv=0,dash=0,gone=0,n2=0;for(const k of Object.keys(m.data.groups)){const o=m.meshes[k];if(!o||!F.live.includes&&!F.live.has||!(F.live.includes?F.live.includes(o):F.live.has(o)))continue;const G=m.data.groups[k].pos,p=o.geometry&&o.geometry.attributes.position&&o.geometry.attributes.position.array;if(!p||p.length!==G.length)continue;
 for(let i=0;i<G.length;i+=3){const d=Math.hypot(p[i]-G[i],p[i+1]-G[i+1],p[i+2]-G[i+2]);if(d>mv)mv=d;if(d>0.02)n2++;if(k==='sdashFace'&&d>dash)dash=d;}
 const ix=o.geometry.index&&o.geometry.index.array;if(ix)for(let i=0;i+2<ix.length;i+=3)if(ix[i]===ix[i+1]&&ix[i+1]===ix[i+2])gone++;}
console.log(JSON.stringify({how,v,off,broken:by,atCabinNotCounted:at,rule:(CF.stats(m)||{}).hurt||'simple stays',parts:{worstCm:+(mv*100).toFixed(1),vertsOver2cm:n2,dashCm:+(dash*100).toFixed(1),trisGone:gone},sS:D&&D.sS,pieces:D&&D.nPc,over:FP.over()}));
if(world.treeHits.drop)world.treeHits.drop('fill:hurtprobe');else world.treeHits.delete('fill:hurtprobe');
CF.S.force=null;if(!FP.over())FP.endFlight('crashed');await P.frames(5);W.document.getElementById('bGo').click();for(let n=0;n<900;n++){await P.frames(1);const d=DS();if(!FP.over()&&!(d&&d.br.length))break;}
await P.frames(60);{let a2=null;CF.frame=function(...a){a2=a;return fr.apply(this,a);};await P.frames(1);CF.frame=fr;if(a2)args=a2;}}
process.exit(0);})().catch(e=>{console.log('THREW',e&&e.stack||e);process.exit(1)});
