// census of the far terrain (render_world FARLOD): same walk, node only. Usage: node ring_census.js <flyDiy dir> <out.txt>; ends with DONE
const fs=require('fs'),path=require('path');const ROOT=path.resolve(process.argv[2]||path.join(__dirname,'../..'));
const OUT=fs.createWriteStream(process.argv[3]||'ring_census.txt');const log=s=>{console.log(s);OUT.write(s+'\n');};
const {islandWorld}=require(ROOT+'/tools/island_node.js');
const fx=ROOT+'/tools/fixtures/island_jolene.json';
const W=islandWorld('jolene',{premises:fs.existsSync(fx)?fs.readFileSync(fx,'utf8'):null});
const C=require(ROOT+'/tools/flight_core.js'),I=W.island,FH=I.farHeader,P=FH.patch,N=P+1,NN=N*N,INNER=4500;
const TPN=P*P*2+4*P*2,GRID=P*P*2;
log('header side '+FH.side+' patch '+P+' maxDepth '+FH.maxDepth+' x0 '+FH.bounds.x0+' z0 '+FH.bounds.z0+' tris/patch '+TPN);
const H=n=>C.TERRAIN_CODEC?C.TERRAIN_CODEC.heights(n):Float64Array.from(n.q,q=>n.h0+q*n.sc);
const box=n=>{const s=FH.side/(1<<n.d);return[FH.bounds.x0+n.ix*s,FH.bounds.z0+n.iz*s,s];};
const under=(x,z,s)=>x>-INNER+250&&x+s<INNER-250&&z>-INNER+250&&z+s<INNER-250;
const near=(x,z,s)=>x<INNER+250&&x+s>-INNER-250&&z<INNER+250&&z+s>-INNER-250;
let cnt=0,leaves=0;const dep={};
// shipped bound (e) and the true worst error against the leaves (t)
(function m(n,anc){cnt++;const h=H(n);let lo=1e9,hi=-1e9;for(const y of h){if(y<lo)lo=y;if(y>hi)hi=y;}n.lo=lo;n.hi=hi;n.e=0;n.t=0;
 const [ox,oz,s]=box(n);
 if(!n.kids){leaves++;dep[n.d]=(dep[n.d]||0)+1;
  for(const a of anc){const A=a.n,r=1<<(n.d-A.d),qx=n.ix-A.ix*r,qz=n.iz-A.iz*r;let w=0;
   for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=(qx*P+i)/r,v=(qz*P+j)/r,i0=Math.min(P-1,u|0),j0=Math.min(P-1,v|0),fu=u-i0,fv=v-j0,b=j0*N+i0,q=a.h;
    const p=(q[b]*(1-fu)+q[b+1]*fu)*(1-fv)+(q[b+N]*(1-fu)+q[b+N+1]*fu)*fv,d=Math.abs(p-h[j*N+i]);if(d>w)w=d;}
   if(w>A.t)A.t=w;}
  return;}
 const A2=anc.concat({n,h});let e=0;
 for(const c of n.kids){m(c,A2);const qx=c.ix-n.ix*2,qz=c.iz-n.iz*2,ch=H(c);let ec=0;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=(qx*P+i)/2,v=(qz*P+j)/2,i0=Math.min(P-1,u|0),j0=Math.min(P-1,v|0),fu=u-i0,fv=v-j0,b=j0*N+i0;
   const p=(h[b]*(1-fu)+h[b+1]*fu)*(1-fv)+(h[b+N]*(1-fu)+h[b+N+1]*fu)*fv,d=Math.abs(p-ch[j*N+i]);if(d>ec)ec=d;}
  if(ec+c.e>e)e=ec+c.e;}
 n.e=e;})(I.farRoot,[]);
log('nodes '+cnt+' leaves '+leaves+' by depth '+JSON.stringify(dep)+' all leaves '+(leaves*TPN/1e6).toFixed(2)+' M');
const K=1080/(2*Math.tan(46*Math.PI/360));
function cut(E,tol,o){o=o||{};const out=[];(function w(n){const[x,z,s]=box(n);if(under(x,z,s))return;
 if(n.kids){const er=o.t?n.t:n.e;if(n.d<2){n.kids.forEach(w);return;}
  const dx=Math.max(x-E[0],0,E[0]-x-s),dz=Math.max(z-E[2],0,E[2]-z-s),dy=Math.max(n.lo-E[1],0,E[1]-n.hi),d=Math.max(1,Math.hypot(dx,dy,dz));
  const byErr=er*K>tol*d,byRim=!o.norim&&near(x,z,s)&&er>0.5;
  if(byErr||byRim){if(!byErr)n.kids.forEach(k=>{k._r=1;});n.kids.forEach(w);return;}}
 out.push(n);})(I.farRoot);return out;}
const gnd=(x,z)=>Math.max(0,W.terrainH(x,z));
const A=W.aerodromes;log('aerodromes '+A.map(a=>a.id+' '+(a.x|0)+','+(a.z|0)).join(' | '));
const E=[];const at=(n,x,z,a)=>E.push([n,[x,gnd(x,z)+a,z]]);
const hm=A.find(a=>a.id==='HOME')||A[0];at('HOME stand',hm.x,hm.z,3);at('HOME taxi',hm.x+600,hm.z,3);
for(const a of A)if(/tw_ski/.test(a.id))at('tw_ski',a.x,a.z,3);
at('HOME 300 m',hm.x,hm.z,300);
let best=null;for(let x=I.grid.x0+500;x<I.grid.x0+I.grid.w*I.grid.cell;x+=250)for(let z=I.grid.z0+500;z<I.grid.z0+I.grid.h*I.grid.cell;z+=250){const c=I.coastAt(x,z);if(c<-400){const d=Math.hypot(x,z);if(!best||d<best[0])best=[d,x,z];}}
if(best)at('over water 60 m',best[1],best[2],60);
at('air 300 m, 8 km out',8000,0,300);at('air 1000 m',0,0,1000);
// frustum: 46 deg tall, 16:9, level; boxes/spheres tested per heading
const TV=Math.tan(23*Math.PI/180),TH=TV*16/9;
const planes=(E,a)=>{const f=[Math.cos(a),0,Math.sin(a)],r=[-Math.sin(a),0,Math.cos(a)],nl=[],L=(s)=>{const v=[f[0]*TH+s*r[0],0,f[2]*TH+s*r[2]],l=Math.hypot(...v);return[v[0]/l,0,v[2]/l];};
 const U=s=>{const v=[f[0]*TV,s,f[2]*TV],l=Math.hypot(...v);return[v[0]/l,v[1]/l,v[2]/l];};return[L(1),L(-1),U(1),U(-1),f];};
const inBox=(E,ps,x,y0,z,s,y1)=>ps.every(p=>((p[0]>0?x+s:x)-E[0])*p[0]+((p[1]>0?y1:y0)-E[1])*p[1]+((p[2]>0?z+s:z)-E[2])*p[2]>0);
const inSph=(E,ps,c,r)=>ps.every(p=>(c[0]-E[0])*p[0]+(c[1]-E[1])*p[1]+(c[2]-E[2])*p[2]>-r);
const M=t=>(t/1e6).toFixed(2);
// hills: per azimuth column the running max slope of the ground by distance; a patch is hidden when its highest point, at its
// nearest distance, lies under that slope in every column it spans (conservative: patches only partly hidden count as seen)
const NC=1440,DS=[];for(let d=60;d<70000;d*=1.02)DS.push(d);
const horizon=E=>{const R=[];for(let c=0;c<NC;c++){const a=c/NC*2*Math.PI,ca=Math.cos(a),sa=Math.sin(a),r=new Float64Array(DS.length);let m=-1e9;for(let k=0;k<DS.length;k++){const x=E[0]+ca*DS[k],z=E[2]+sa*DS[k];
  if(x>FH.bounds.x0&&x<FH.bounds.x0+FH.side&&z>FH.bounds.z0&&z<FH.bounds.z0+FH.side){const v=(I.terrainH(x,z)-E[1])/DS[k];if(v>m)m=v;}r[k]=m;}R.push(r);}return R;};
const hidden=(R,E,n)=>{const[x,z,s]=box(n),dx=Math.max(x-E[0],0,E[0]-x-s),dz=Math.max(z-E[2],0,E[2]-z-s),d0=Math.hypot(dx,dz);if(d0<200)return false;
  const d1=Math.hypot(Math.max(Math.abs(x-E[0]),Math.abs(x+s-E[0])),Math.max(Math.abs(z-E[2]),Math.abs(z+s-E[2]))),dy=n.hi-E[1],sl=dy>0?dy/d0:dy/d1;
  let k=Math.floor(Math.log(d0/60)/Math.log(1.02))-1;if(k<0)return false;k=Math.min(k,DS.length-1);
  const ac=Math.atan2(z+s/2-E[2],x+s/2-E[0]);let w=0;for(const[X,Z]of[[x,z],[x+s,z],[x,z+s],[x+s,z+s]]){let a=Math.atan2(Z-E[2],X-E[0])-ac;a=Math.atan2(Math.sin(a),Math.cos(a));w=Math.max(w,Math.abs(a));}
  const c0=Math.floor((ac-w)/(2*Math.PI)*NC),c1=Math.ceil((ac+w)/(2*Math.PI)*NC);for(let c=c0;c<=c1;c++)if(R[((c%NC)+NC)%NC][k]<=sl)return false;return true;};const qs=FH.side/4;
function drawn(e,all,div){const cs=FH.side/div,q={};for(const n of all){const[x,z,s]=box(n),k=Math.floor((x+s/2-FH.bounds.x0)/cs)+','+Math.floor((z+s/2-FH.bounds.z0)/cs);const Q=q[k]||(q[k]={n:0,x0:1e9,y0:1e9,z0:1e9,x1:-1e9,y1:-1e9,z1:-1e9});Q.n++;Q.x0=Math.min(Q.x0,x);Q.x1=Math.max(Q.x1,x+s);Q.z0=Math.min(Q.z0,z);Q.z1=Math.max(Q.z1,z+s);Q.y0=Math.min(Q.y0,n.lo-3-2*n.e);Q.y1=Math.max(Q.y1,n.hi);}
 let t=0,d=0,mt=0,md=0;for(let h=0;h<16;h++){const ps=planes(e,h/16*2*Math.PI);let a=0,c=0;for(const k in q){const Q=q[k];if(inSph(e,ps,[(Q.x0+Q.x1)/2,(Q.y0+Q.y1)/2,(Q.z0+Q.z1)/2],Math.hypot(Q.x1-Q.x0,Q.y1-Q.y0,Q.z1-Q.z0)/2)){a+=Q.n;c++;}}t+=a;d+=c;mt=Math.max(mt,a);md=Math.max(md,c);}
 return M(t/16*TPN)+' M (max '+M(mt*TPN)+') in '+(d/16).toFixed(1)+' draws (max '+md+' of '+Object.keys(q).length+')';}
for(const[name,e]of E){log('\n== '+name+' eye '+e.map(v=>v|0).join(','));const HR=horizon(e);
 for(const tol of[6,2,1]){const all=cut(e,tol);const q={};for(const n of all){const[x,z,s]=box(n),k=Math.floor((x+s/2-FH.bounds.x0)/qs)+','+Math.floor((z+s/2-FH.bounds.z0)/qs);const Q=q[k]||(q[k]={n:0,x0:1e9,y0:1e9,z0:1e9,x1:-1e9,y1:-1e9,z1:-1e9});Q.n++;Q.x0=Math.min(Q.x0,x);Q.x1=Math.max(Q.x1,x+s);Q.z0=Math.min(Q.z0,z);Q.z1=Math.max(Q.z1,z+s);Q.y0=Math.min(Q.y0,n.lo-3-2*n.e);Q.y1=Math.max(Q.y1,n.hi);}
  const hid=new Set(all.filter(n=>hidden(HR,e,n)));let vq=0,vn=0,mx=0,vs=0;const HD=16;for(let h=0;h<HD;h++){const ps=planes(e,h/HD*2*Math.PI);let a=0;for(const k in q){const Q=q[k],c=[(Q.x0+Q.x1)/2,(Q.y0+Q.y1)/2,(Q.z0+Q.z1)/2],r=Math.hypot(Q.x1-Q.x0,Q.y1-Q.y0,Q.z1-Q.z0)/2;if(inSph(e,ps,c,r))a+=Q.n;}
   let b=0;for(const n of all){const[x,z,s]=box(n);if(inBox(e,ps,x,n.lo-3-2*n.e,z,s,n.hi)){b++;if(!hid.has(n))vs++;}}vq+=a;vn+=b;mx=Math.max(mx,a);}
  const band=[0,0,0,0,0],lv={};let sea=0;for(const n of all){const[x,z,s]=box(n),d=Math.hypot(Math.max(x-e[0],0,e[0]-x-s),Math.max(z-e[2],0,e[2]-z-s));band[d<3000?0:d<6000?1:d<12000?2:d<24000?3:4]++;lv[n.d]=(lv[n.d]||0)+1;
   let wet=true;for(let j=0;j<=8&&wet;j++)for(let i=0;i<=8;i++)if(I.coastAt(x+i/8*s,z+j/8*s)>-30){wet=false;break;}if(wet)sea++;}
  const nr=cut(e,tol,{norim:1}),tr=cut(e,tol,{t:1}),tn=cut(e,tol,{t:1,norim:1});
  log(' tol '+tol+': built '+M(all.length*TPN)+' M ('+all.length+' patches) | drawn mean '+M(vq/HD*TPN)+' max '+M(mx*TPN)+' | in view '+M(vn/HD*TPN)+' | in view, not behind hills '+M(vs/HD*TPN)+' | hidden by hills, all round '+M(hid.size*TPN)+' | all-sea '+M(sea*TPN)+' | no rim rule '+M(nr.length*TPN)+' | true error '+M(tr.length*TPN)+' | both '+M(tn.length*TPN)+' | skirts '+M(all.length*(TPN-GRID)));
  for(const[nm,set]of[['today',all],['no rim',nr],['true error',tr],['both',tn]])log('   drawn, '+nm+': 4x4 cells '+drawn(e,set,4)+' | 8x8 '+drawn(e,set,8)+' | 16x16 '+drawn(e,set,16));
  log('   by distance <3 / 3-6 / 6-12 / 12-24 / >24 km: '+band.map(b=>M(b*TPN)).join(' / ')+'  depth '+JSON.stringify(lv));}}
log('DONE');OUT.end(()=>process.exit(0));
