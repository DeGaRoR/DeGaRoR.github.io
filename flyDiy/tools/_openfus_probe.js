// WS-009 probe: does the round body's front follow the reference section? usage: node probe1.js <flyDiy>
const path=require('path'),fs=require('fs'),R=path.resolve(process.argv[2]||path.join(__dirname,".."));process.chdir(R);
const BJ=require(path.join(R,'tools/_bake_joined.js')),LB=require(path.join(R,'tools/_load_build.js'));BJ.loadPanel();const C2=global.window.CAGE2;
const spec=rel=>{const d=JSON.parse(fs.readFileSync(path.join(R,rel),'utf8'));const s0=d.spec||d;return LB.gameSpecFull({v:s0.v,birth:1,spec:s0}).spec};
const CARDS=['builds/candidates/tigermoth_2026-10.json','builds/candidates/stearman_2026-10.json','builds/candidates/camel_2026-10.json','builds/candidates/roadster_2026-11.json','builds/player/minimax_2026-12-04.json'];
const slice=(sh,z0,z1)=>{let w=0,yt=-9,yb=9,n=0;for(const v of sh.V)if(v[2]>=z0&&v[2]<=z1){n++;w=Math.max(w,Math.abs(v[0]));yt=Math.max(yt,v[1]);yb=Math.min(yb,v[1])}return n?[w,yt,yb]:null};
for(const c of CARDS){const s=spec(c);const cage=C2.cageFromSpec(s);
 const keys=['halfW','roofHalfW','roofY','keelY','waistY','aeroNose','aeroWsLen','aeroLen','aeroTipW','aeroTipH','noseLen','cpOpen','paxOpen1'];
 console.log('\n'+path.basename(c),keys.map(k=>k+'='+(cage[k]==null?'-':(+cage[k]).toFixed(3))).join(' '));
 const sh0=C2.cageSheet(cage).mesh;let zs=sh0.V.map(v=>v[2]);const zmin=Math.min(...zs),zmax=Math.max(...zs);
 const rings=(sh0.rings||[]).map(r=>r.name);if(rings.length)console.log('  rings',rings.join(','));
 for(const [k,d] of [['halfW',0.1],['roofY',0.1],['keelY',-0.1],['roofHalfW',0.08]]){const P=Object.assign({},cage);P[k]=+P[k]+d;const sh=C2.cageSheet(P).mesh;
  const out=[];for(let f=0.5;f<=1.001;f+=0.1){const z=zmin+(zmax-zmin)*f;const a=slice(sh0,z-0.03,z+0.03),b=slice(sh,z-0.03,z+0.03);if(a&&b)out.push(z.toFixed(2)+':'+[(b[0]-a[0]),(b[1]-a[1]),(b[2]-a[2])].map(x=>x.toFixed(3)).join('/'))}
  console.log('  '+k+(d>0?'+':'')+d+'  z: dW/dTop/dBot  '+out.join('  '))}}
