// _scratch_box_fold.js <flyDiy> <label> (never for master): // the box dash's plate, forward / backward area, for the builds the descending-contour rule changed (tigermoth, two Cessnas, chinook)
const path=require('path'),fs=require('fs'),T=path.join(path.resolve(process.argv[2]),'tools');
const SH=require(path.join(T,'_scene_headless.js')),BJ=require(path.join(T,'_bake_joined.js'));
const D=BJ.loadPanel().D,ws=(s,st)=>Object.assign(JSON.parse(JSON.stringify(s)),{cage:Object.assign({},s.cage,{dashStyle:st,dashV:1})});
const L=[['arch:tigermoth',()=>{const a=D.ARCHETYPES.find(x=>x.key==='tigermoth');return D.designBake(a.sel,a.over)}],['arch:chinook',()=>{const a=D.ARCHETYPES.find(x=>x.key==='chinook');return D.designBake(a.sel,a.over)}],
 ['file:cessna172r',()=>SH.loadFixture('builds/cessna172r_2026-11-08.json').spec],['file:cessna_stol',()=>SH.loadFixture('builds/cessna_stol_2026-12-07.json').spec]];
for(const [nm,mk] of L){const s=mk(),r=SH.sceneBuild(ws(s,0),{}),sh=r.built.sheet,FS=r.FS;let pos=0,neg=0;
 for(const f of sh.F){if(f.m!=='dashFace')continue;const v=f.v.map(i=>sh.V[i]);for(let i=1;i+1<v.length;i++){const c=((v[i][0]-v[0][0])*(v[i+1][1]-v[0][1])-(v[i+1][0]-v[0][0])*(v[i][1]-v[0][1]))/2;if(c<0)neg+=c;else pos+=c}}
 console.log(process.argv[3],nm.padEnd(18),'box plate forward',(pos*FS*FS*1e4).toFixed(2),'cm2 backward',(neg*FS*FS*1e4).toFixed(2),'cm2')}
