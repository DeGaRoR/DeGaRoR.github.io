// JD49 P1 variants: how much each lifts r_taxi_e's PAVEMENT (|off| <= 11 m, every 1 m; along every 0.5 m), against the r39
// tree's record (243825a32). Run from a flyDiy whose git has 243825a32.
const path=require('path'),fs=require('fs'),{execSync}=require('child_process');const T=path.resolve('tools');
const C=require(path.join(T,'flight_core.js'));const IN=require(path.join(T,'island_node.js'));const VI=require(path.resolve('src/vehicle/vehicle_island.js'));
const baseTxt=execSync('git show 243825a32:flyDiy/tools/fixtures/island_jolene.json',{maxBuffer:1<<30}).toString();
let A=null;
const te0=JSON.parse(baseTxt).layers.roads.find(r=>r.id==='r_taxi_e');
const P0=te0.pts[1],P1=te0.pts[2],ul=Math.hypot(P1[0]-P0[0],P1[1]-P0[1]),u=[(P1[0]-P0[0])/ul,(P1[1]-P0[1])/ul],n=[u[1],-u[0]];
const R2=v=>Math.round(v*100)/100;
function variant(o){ // o: {east: m east of jd49 along r_taxi_e, pad: m past the centreline, junction: bool, padR}
  const j=JSON.parse(baseTxt),r=j.layers.roads.find(q=>q.id==='r39');
  const J=[P0[0]+u[0]*o.east,P0[1]+u[1]*o.east],P=s=>[R2(J[0]+n[0]*s),R2(J[1]+n[1]*s)];
  const N0=P(-30),S1=P(o.pad),tn=[R2(n[0]*10),R2(n[1]*10)];
  if(o.cut){r.pts.splice(r.pts.length-1,1,N0);r.tan.splice(r.tan.length-1,1,null);r.nodes.splice(r.nodes.length-1,1,null);return {txt:JSON.stringify(j),J,N0,S1};}
  if(o.junction){r.pts.splice(r.pts.length-1,1,N0,P(0),S1);r.tan.splice(r.tan.length-1,1,tn,tn,null);r.nodes.splice(r.nodes.length-1,1,null,'jd49',null);}
  else{r.pts.splice(r.pts.length-1,1,N0,S1);r.tan.splice(r.tan.length-1,1,tn,null);r.nodes.splice(r.nodes.length-1,1,null,null);}
  const pad={id:'m_turn_r39',poly:[],look:'worn',band:3,yaw:0,z:1};for(let k=0;k<8;k++){const t=Math.PI/8+k*Math.PI/4;pad.poly.push([R2(S1[0]+(o.padR||9)*Math.cos(t)),R2(S1[1]+(o.padR||9)*Math.sin(t))]);}
  j.layers.material.push(pad);return {txt:JSON.stringify(j),J,N0,S1};
}
const H=C.siteOf('HOME');A=IN.islandWorld('jolene',{premises:variant({east:0,pad:42,cut:true}).txt});
function measure(name,o){
  const v=variant(o),B=IN.islandWorld('jolene',{premises:v.txt});
  // the pavement: |off| <= 11 m, s along r_taxi_e's span east of jd49 and the span west, every 0.5 m
  let worst=0,wAt=null,cnt=0,n1=0;const byOff={};const segs=[[te0.pts[0],te0.pts[1]],[te0.pts[1],te0.pts[2]]];
  for(const [a,b] of segs){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L;
    for(let off=-13;off<=13;off++)for(let s=0;s<=L;s+=0.5){const x=a[0]+ux*s-uz*off,z=a[1]+uz*s+ux*off,d=B.terrainH(x,z)-A.terrainH(x,z);cnt++;if(Math.abs(d)>0.01)n1++;if(!(Math.abs(d)<=Math.abs(byOff[off]||0)))byOff[off]=d;if(Math.abs(d)>Math.abs(worst)){worst=d;wAt=[+x.toFixed(1),+z.toFixed(1),off];}}}
  // r39 across: centreline profile every 2 m from N0 to the pad, and the pavement's height on r39's line (B vs A)
  const L2=Math.hypot(v.S1[0]-v.N0[0],v.S1[1]-v.N0[1]),pr=[];
  for(let s=0;s<=L2+1e-6;s+=3){const x=v.N0[0]+n[0]*s,z=v.N0[1]+n[1]*s;pr.push((s-30).toFixed(0)+':'+(B.terrainH(x,z)-A.terrainH(x,z)>=0?'+':'')+((B.terrainH(x,z)-A.terrainH(x,z))*100).toFixed(0));}
  let jn='';try{const I=VI.vehIslandFromWorld(B,{siteOf:C.siteOf,fieldName:C.fieldName,from:[H.stand.x,H.stand.z]});const js=I.report.joins.filter(q=>/r39/.test(q.a+' '+q.b));jn=js.length+' joins on r39 ['+js.map(q=>q.kind+':'+q.a+'x'+q.b).join(' ')+'], all '+I.report.joins.length;
    const G=require(path.resolve('src/vehicle/vehicle_drive.js')).vehRoadGraph(I.spec);jn+=', graph '+G.nodes.length+' vertices';}catch(e){jn='joins: '+e.message;}
  console.log(name.padEnd(28)+' pavement moved > 1 cm at '+n1+' of '+cnt+', the most '+(worst*100).toFixed(1)+' cm at '+JSON.stringify(wAt)+'\n     worst by offset across the taxiway (m: cm) '+Object.keys(byOff).map(Number).sort((a,b)=>a-b).map(o=>o+':'+(byOff[o]*100).toFixed(1)).join(' ')+'\n     r39 line, m from the centreline : cm vs before  '+pr.join(' ')+'\n     '+jn);
}
console.log('REFERENCE: r39 cut back to 30 m north of r_taxi_e (the taxiway graded alone); pavement |off| <= 13 m');
measure('V4 junction jd49, pad 42',{east:0,pad:42,junction:true});
