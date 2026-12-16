// every vehicle model: the solver's shape against the model's real triangles. node study.js <flyDiy dir> <out.json>
const fs=require('fs'),path=require('path'),vm=require('vm');const FD=path.resolve(process.argv[2]),OUT=process.argv[3];
const {readGeo}=require(FD+'/tools/_media_lib.js');const C=require(FD+'/tools/flight_core.js'),OB=C.OBSTACLES;
const dir=FD+'/src/pier',REG={props:{},order:[]};const sb={registerPropPack:p=>{for(const k of p.order||Object.keys(p.props)){REG.props[k]=p.props[k];REG.order.push(k)}},console};vm.createContext(sb);
for(const f of JSON.parse(fs.readFileSync(dir+'/pier_packs.json','utf8')))vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),sb);
const keys=REG.order.filter(k=>!REG.props[k].lodOf&&REG.props[k].bin&&/^(auto|car|truck|machine|tractor)_/.test(k));
const mesh=k=>{const d=C.decodeProp(REG.props[k],readGeo(REG.props[k].bin));const pos=[],idx=[];let o=0;for(const p of d.parts){for(const v of p.pos)pos.push(v);for(const i of p.idx)idx.push(i+o);o+=p.nv;}return cut({pos,idx})};
// rasterise samples a triangle at most 64 x 64: a panel longer than 32 cells would leave holes. Long triangles are halved first (edges <= 0.6 m)
function cut(M){const P=M.pos.slice(),I=[];const st=[];for(let t=0;t<M.idx.length;t+=3)st.push([M.idx[t],M.idx[t+1],M.idx[t+2]]);const L=(a,b)=>Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]);while(st.length){const[a,b,c]=st.pop(),ab=L(a,b),bc=L(b,c),ca=L(c,a),m=Math.max(ab,bc,ca);if(m<=.6){I.push(a,b,c);continue}const[u,v,w]=m===ab?[a,b,c]:m===bc?[b,c,a]:[c,a,b];const n=P.length/3;P.push((P[u*3]+P[v*3])/2,(P[u*3+1]+P[v*3+1])/2,(P[u*3+2]+P[v*3+2])/2);st.push([u,n,w],[n,v,w])}return{pos:P,idx:I,raw:M}}
// the real surface as points 2 cm apart, hashed at 10 cm: distance from a point to it, out to R
const H=.1,hk=(a,b,c)=>((a+512)*1024+(b+512))*1024+(c+512);
function cloud(M){const m=new Map(),P=M.pos,I=M.idx;let n=0;for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3;const e=(u,v)=>Math.hypot(P[u]-P[v],P[u+1]-P[v+1],P[u+2]-P[v+2]);const N=Math.max(1,Math.ceil(Math.max(e(a,b),e(b,c),e(a,c))/.02));
 for(let u=0;u<=N;u++)for(let v=0;v<=N-u;v++){const f=u/N,g=v/N,h=1-f-g,x=P[a]*h+P[b]*f+P[c]*g,y=P[a+1]*h+P[b+1]*f+P[c+1]*g,z=P[a+2]*h+P[b+2]*f+P[c+2]*g,k=hk(Math.floor(x/H),Math.floor(y/H),Math.floor(z/H));let q=m.get(k);if(!q)m.set(k,q=new Map());const kk=Math.floor(x/.02)*1e6+Math.floor(y/.02)*1e3+Math.floor(z/.02);if(!q.has(kk)){q.set(kk,[x,y,z]);n++}}}
 const M2=new Map();for(const[k,q]of m)M2.set(k,[...q.values()]);return M2}
function dist(CL,x,y,z){const a=Math.floor(x/H),b=Math.floor(y/H),c=Math.floor(z/H);let best=1e9;for(let r=0;r<=9;r++){if(best<=((r-1)*H)**2&&r>0)break;for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(let l=-r;l<=r;l++){if(Math.max(Math.abs(i),Math.abs(j),Math.abs(l))!==r)continue;const q=CL.get(hk(a+i,b+j,c+l));if(q)for(const p of q){const d=(p[0]-x)**2+(p[1]-y)**2+(p[2]-z)**2;if(d<best)best=d}}}return Math.sqrt(best)}
// "inside the car": between the lowest and the highest surface of the 2 cm column under the point (+ its neighbours)
const fine=M=>OB.rasterise(M.pos,M.idx,.02,{pad:2});
const within=(F,x,y,z)=>{const i=Math.floor((x-F.ox)/.02),j=Math.floor((z-F.oz)/.02);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const p=i+a,q=j+b;if(p<0||q<0||p>=F.nx||q>=F.nz)continue;const k=q*F.nx+p;if(F.hi[k]>=F.lo[k]&&y<=F.hi[k]+.02&&y>=F.lo[k]-.02)return true}return false};
const slabs=(M,s)=>{ // convex slabs across the length: each slab the hull of the surface points in it
 const F=OB.rasterise(M.pos,M.idx,.05,{pad:1}),by=new Map();for(let j=0;j<F.nz;j++)for(let i=0;i<F.nx;i++){const k=j*F.nx+i;if(F.hi[k]<F.lo[k])continue;const z0=F.oz+j*.05,sl=Math.floor((z0+1e-6)/s);let q=by.get(sl);if(!q)by.set(sl,q=[]);const x0=F.ox+i*.05;q.push([x0,F.hi[k],F.lo[k]])}
 const list=[];for(const[sl,q]of by){const xs=new Map();for(const[x,h,l]of q){const e=xs.get(x);if(!e)xs.set(x,[h,l]);else{if(h>e[0])e[0]=h;if(l<e[1])e[1]=l}}
  // the section's convex outline (monotone chain) -> the prism's points
  const P=[];for(const[x,[h,l]]of xs)for(const X of[x,x+.05])P.push([X,h],[X,l]);P.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const half=A=>{const r=[];for(const p of A){while(r.length>1&&cr(r[r.length-2],r[r.length-1],p)<=1e-9)r.pop();r.push(p)}r.pop();return r};const O=half(P).concat(half(P.slice().reverse()));if(O.length<3)continue;
  const pts=[];for(const p of O)pts.push([p[0],p[1],sl*s],[p[0],p[1],(sl+1)*s]);
  // planes by hand: the outline's edges + the two ends (hull() on many points is slow)
  const pl=[];for(let i=0;i<O.length;i++){const a=O[i],b=O[(i+1)%O.length],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,nx=dy/L,ny=-dx/L;pl.push(nx,ny,0,nx*a[0]+ny*a[1])}pl.push(0,0,-1,-sl*s,0,0,1,(sl+1)*s);list.push({tag:'s',pts,planes:pl})}
 return OB.pieces(list)};
const rec=S=>({x:0,z:0,yaw:0,c:1,s:0,y0:0,shape:S});
const now=()=>Number(process.hrtime.bigint())/1e6;
const V={r50:M=>OB.rasterise(M.pos,M.idx,.5),r25:M=>OB.rasterise(M.pos,M.idx,.25),r10:M=>OB.rasterise(M.pos,M.idx,.1),r07:M=>OB.rasterise(M.pos,M.idx,.07),r05:M=>OB.rasterise(M.pos,M.idx,.05),slab25:M=>slabs(M,.25),slab10:M=>slabs(M,.1)};
const R={};let warm=0;
for(const k of keys){const M=mesh(k),CL=cloud(M),F=fine(M),bb=REG.props[k].bb,o=R[k]={size:[0,1,2].map(i=>+(bb[i+3]-bb[i]).toFixed(2)),tris:M.raw.idx.length/3};
 // the probes: a 4 cm lattice round the car out to 0.6 m, y from 0 to the top + 0.6
 const Q=[];for(let x=bb[0]-.6;x<=bb[3]+.6;x+=.04)for(let z=bb[2]-.6;z<=bb[5]+.6;z+=.04)for(let y=Math.max(.05,bb[1]);y<=bb[4]+.6;y+=.08)if(!within(F,x,y,z))Q.push([x,y,z]);
 for(const v in V){if(!warm)for(let i=0;i<3;i++)V[v](M);let t=now();const S=V[v](M);const b1=now()-t;const rc=rec(S),out=[0,0,0];let worst=0,at=null,bad=0,n=0,kick=0;
  const hits=[];for(const q of Q){const p=OB.penetration(rc,q[0],q[1],q[2],out,q[1]);if(p){n++;hits.push(q)}}
  for(const q of hits){const d=dist(CL,q[0],q[1],q[2]);if(d>.1)bad++;if(d>worst){worst=d;at=q}}
  // the first push a node gets coming in level at door height from the side, 2 cm steps
  for(const h of[.3,.6,.9])for(let z=bb[2]+.3;z<bb[5]-.3;z+=.2)for(let x=bb[0]-.7;x<0;x+=.02){const p=OB.penetration(rc,x,h,z,out,h);if(p){kick=Math.max(kick,Math.hypot(p[0],p[1],p[2]));break}}
  // what the real surface keeps: points 5 cm inside the car the shape misses
  t=now();let z=0;const step=Math.max(1,Math.floor(Q.length/20000));for(let r=0;r<5;r++)for(let i=0;i<Q.length;i+=step)if(OB.penetration(rc,Q[i][0],Q[i][1],Q[i][2],out,Q[i][1]))z++;const ns=(now()-t)*1e6/(5*Math.ceil(Q.length/step));
  const kb=S.pieces?(S.pieces.reduce((a,p)=>a+p.planes.length*8+48,0)+S.grid.cells.reduce((a,c)=>a+(c?c.length*8:8),0))/1024:(S.nx*S.nz*12)/1024;
  let miss=0,nf=0;for(let j=0;j<F.nz;j+=2)for(let i=0;i<F.nx;i+=2){const kk=j*F.nx+i;if(F.hi[kk]<F.lo[kk])continue;nf++;if(OB.planDist(rc,F.ox+(i+.5)*.02,F.oz+(j+.5)*.02)>.03)miss++}
  o[v]={miss:+(miss/nf).toFixed(4),worst:+worst.toFixed(3),at:at&&at.map(a=>+a.toFixed(2)),over10:n?+(bad/n).toFixed(3):0,contact:n,buildMs:+b1.toFixed(2),ns:+ns.toFixed(0),kb:+kb.toFixed(1),cells:S.cells,kick:+kick.toFixed(2)}}
 warm=1;fs.writeFileSync(OUT,JSON.stringify(R));console.log(k,Object.keys(V).map(v=>v+' '+o[v].worst).join('  '))}
const med=a=>{a=a.slice().sort((x,y)=>x-y);return a[a.length>>1]};console.log('\nvariant | worst of all (model) | median worst | build ms median / max | ns a query median | KB median / max | first push max | missed max');
for(const v in V){const A=Object.entries(R).map(([k,o])=>[k,o[v]]);const w=A.slice().sort((a,b)=>b[1].worst-a[1].worst)[0];console.log(v,w[1].worst,w[0],'|',med(A.map(a=>a[1].worst)),'|',med(A.map(a=>a[1].buildMs)),Math.max(...A.map(a=>a[1].buildMs)),'|',med(A.map(a=>a[1].ns)),'|',med(A.map(a=>a[1].kb)),Math.max(...A.map(a=>a[1].kb)),'|',Math.max(...A.map(a=>a[1].kick)),'|',Math.max(...A.map(a=>a[1].miss)))}
