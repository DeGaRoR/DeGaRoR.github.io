// SCRATCH (* Planes · fleet fixes, 9 Dec, never for master): every archetype and builds/*.json drawn with the box AND the
// arch dash - a hash of each sheet's vertices and dash faces, one line each (the dash fold fix's byte-for-byte proof)
const path=require('path'),fs=require('fs'),crypto=require('crypto'),T=__dirname;
const SH=require(path.join(T,'_scene_headless.js')),BJ=require(path.join(T,'_bake_joined.js'));
const D=BJ.loadPanel().D,ws=(s,st)=>Object.assign(JSON.parse(JSON.stringify(s)),{cage:Object.assign({},s.cage,{dashStyle:st,dashV:1})});
const L=D.ARCHETYPES.map(a=>['arch:'+a.key,()=>D.designBake(a.sel,a.over)]);
for(const f of fs.readdirSync(path.join(T,'..','builds')).filter(f=>/\.json$/.test(f)))L.push(['file:'+f,()=>SH.loadFixture('builds/'+f).spec]);
for(const [nm,mk] of L)for(const st of [0,1]){try{const s=mk();if(!s||!s.cage){console.log(nm,st,'-');continue}const sh=SH.sceneBuild(ws(s,st),{}).built.sheet;
 console.log(nm,'style'+st,crypto.createHash('md5').update(JSON.stringify([sh.V,sh.F.filter(f=>/^dash/.test(f.m))])).digest('hex').slice(0,12))}catch(e){console.log(nm,st,'ERR',String(e.message).slice(0,80))}}
