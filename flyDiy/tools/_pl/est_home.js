// est_home.js: HOME's lift-off - which lakes are on the capture's plane, which are in view, which the bare ground lets the eye see; and every other lake in view (they trigger a capture they cannot read)
const P=(require('path').join(__dirname,'..','..').split('\').join('/')+'/');const THREE=require(P+'vendor/three.min.js'),W=require('./w_mirror.js'),M=W.mirror;require(P+'tools/flight_core.js');
const IN=require(P+'tools/island_node.js'),fs=require('fs'),fx=P+'tools/fixtures/island_jolene.json';
const w=IN.islandWorld('jolene',{premises:fs.existsSync(fx)?fs.readFileSync(fx,'utf8'):null}),I=w.island,G=I.grid,F=I.lake,plane=28.65;
for(const L of I.lakes)L.y=I.lakeBed&&I.lakeBed.levelOf?I.lakeBed.levelOf(L):L.level;
const cells=L=>{const o=[];for(let j=Math.max(0,Math.floor((L.z0-G.z0)/G.cell)-1);j<=Math.min(G.h-1,Math.ceil((L.z1-G.z0)/G.cell)+1);j++)for(let i=Math.max(0,Math.floor((L.x0-G.x0)/G.cell)-1);i<=Math.min(G.w-1,Math.ceil((L.x1-G.x0)/G.cell)+1);i++)if(F[j*G.w+i]>128){const x=G.x0+(i+0.5)*G.cell,z=G.z0+(j+0.5)*G.cell;if(w.terrainH(x,z)<L.y+0.05)o.push([x,z]);}return o;};
const on=I.lakes.filter(L=>Math.abs(L.y-plane)<3);for(const L of I.lakes)L.c=null;
console.log('lakes within 3 m of '+plane+':',on.length);
const R=JSON.parse(fs.readFileSync(__dirname+'/roll_small.json'));
const sees=(p,x,y,z)=>{const D=Math.hypot(x-p.x,z-p.z),n=Math.ceil(D/5);for(let k=1;k<n;k++){const t=k/n;if(w.terrainH(p.x+(x-p.x)*t,p.z+(z-p.z)*t)>p.y+(y-p.y)*t+0.02)return false;}return true;};
for(const i of [1266,1300,1350,1400,1500,1583]){const h=R.hdg[i]*Math.PI/180,fx=Math.sin(h),fz=-Math.cos(h),e=new THREE.Vector3(R.x[i]-fx*15.5,R.y[i]+3.5,R.z[i]-fz*15.5),c=new THREE.PerspectiveCamera(46,4160/1271,0.5,100000);c.position.copy(e);c.lookAt(R.x[i],R.y[i]+1,R.z[i]);c.updateMatrixWorld(true);c.updateProjectionMatrix();const v=new THREE.Vector3();
  const inv=(x,y,z)=>{v.set(x,y,z).project(c);return v.z<1&&Math.abs(v.x)<1&&Math.abs(v.y)<1?[Math.round((v.x*0.5+0.5)*4160),Math.round((0.5-v.y*0.5)*1271)]:null;};
  const line=(L)=>{L.c=L.c||cells(L);let n=0,s=0,at=null,d=1e9;for(const [x,z] of L.c){const q=inv(x,L.y,z);if(!q)continue;n++;if(sees(e,x,L.y,z)){s++;const D=Math.hypot(x-e.x,z-e.z);if(D<d){d=D;at=q;}}}return {n,s,at,d};};
  console.log('frame '+i+' eye '+[e.x,e.y,e.z].map(q=>q.toFixed(0)).join(' ')+' agl '+R.agl[i]);let a=0;
  for(const L of on){const q=line(L);if(q.n)console.log('   ON  level '+L.y.toFixed(1)+' box '+[L.x0,L.x1,L.z0,L.z1].map(Math.round).join(' ')+' cells '+L.c.length+' in view '+q.n+' past the bare ground '+q.s+(q.s?' nearest '+Math.round(q.d)+' m at pixel '+q.at:''));else if(Math.hypot((L.x0+L.x1)/2-e.x,(L.z0+L.z1)/2-e.z)<400)console.log('   ON  level '+L.y.toFixed(1)+' box '+[L.x0,L.x1,L.z0,L.z1].map(Math.round).join(' ')+' near, NOT in view');}
  for(const L of I.lakes){if(on.includes(L)||L.y>e.y)continue;if(Math.hypot((L.x0+L.x1)/2-e.x,(L.z0+L.z1)/2-e.z)>6000)continue;const q=line(L);if(q.s)console.log('   OFF level '+L.y.toFixed(1)+' past the bare ground '+q.s+' nearest '+Math.round(q.d)+' m at pixel '+q.at);}
}
