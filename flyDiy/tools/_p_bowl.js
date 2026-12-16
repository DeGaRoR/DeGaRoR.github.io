// PROBE ONLY. node _p_bowl.js : does a descending circle, tangent to a short final, fit inside the bowl? Terrain only, no flight.
const path=require('path'),fs=require('fs');const T=__dirname,r=f=>require(path.join(T,f));
const C=r('flight_core.js'),IN=r('island_node.js');
const W=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')});
const g=(x,z)=>Math.max(W.terrainH(x,z),W.waterH?W.waterH(x,z):-1e9)+(W.canopyH?W.canopyH(x,z,10):0);
for(const id of ['w11','w17','w4','mn_strip','w8','w13']){const a=W.aerodromes.find(q=>q.id===id);
 for(const way of [1,-1]){const u=[Math.cos(a.hdg)*way,Math.sin(a.hdg)*way],n=[-u[1],u[0]];
  const aim=[a.x-u[0]*(a.len/2-14),a.z-u[1]*(a.len/2-14)],hA=g(aim[0],aim[1]);
  const P=(d,c)=>[aim[0]-u[0]*d+n[0]*c,aim[1]-u[1]*d+n[1]*c];
  for(const gs of [0.105,0.14]){let dMax=0;for(let d=80;d<=3000;d+=10){let h=-1e9;for(const c of [-12,0,12]){const p=P(d,c);h=Math.max(h,g(p[0],p[1]));}if(hA+gs*d-h<(d<200?3:8))break;dMax=d;}
   const out=[];for(const R of [120,160,200,250,300,400,500]){let best=null;
    for(let d=200;d<=Math.min(dMax,1500);d+=50)for(const sg of [1,-1]){const O=P(d,sg*R),hJ=hA+gs*d;let c=1e9,cl=1e9,top=-1e9;
      for(let k=0;k<48;k++)for(const f of [0.85,1,1.12]){const x=O[0]+R*f*Math.cos(k*Math.PI/24),z=O[1]+R*f*Math.sin(k*Math.PI/24),h=g(x,z);top=Math.max(top,h);
        c=Math.min(c,hJ-h);                                   // level at the join's height all round
        // along the last turn: the arc still to fly to the tangent point, flown along u there (either sense is sg)
        const px=x-O[0],pz=z-O[1],tx=-n[0]*sg,tz=-n[1]*sg;let ang=Math.atan2(px*tz-pz*tx,px*tx+pz*tz);const s=Math.sign((tx*u[1]-tz*u[0]))||1;ang=((ang*s)%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
        cl=Math.min(cl,hJ+0.10*R*ang-h);}
      if(!best||cl>best.cl)best={d,sg,c,cl,top:top-hA};}
    out.push(best?`R${R}: join ${best.d} m ${best.sg>0?'+':'-'} level ${best.c.toFixed(0)} spiral ${best.cl.toFixed(0)} rim ${best.top.toFixed(0)}`:`R${R}: none`);}
   console.log(`${id} ${Math.round(a.len)} m way ${way} gs ${gs} clear final ${dMax} m | ${out.join(' | ')}`);}
 }}
