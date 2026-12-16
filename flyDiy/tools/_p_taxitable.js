// PROBE ONLY. node _p_taxitable.js <i/n> [kt/deg ...] : every plane the player's list shows that has wheels, a tailwheel and an engine, HOME to lift-off, in each wind
const path=require('path'),fs=require('fs'),cp=require('child_process');const T=__dirname,r=f=>require(path.join(T,f));const C=r('flight_core.js'),J=r('_load_build.js'),IN=r('island_node.js');
const [i,n]=process.argv[2].split('/').map(Number),winds=process.argv.slice(3).length?process.argv.slice(3):['8/70','8/250'];
const P=JSON.parse(fs.readFileSync(path.join(T,'..','builds','lists','plane_lists.json'),'utf8')).planes.filter(p=>['reproduction','story','original','wip'].includes(p.list)&&p.file&&!p.rides&&fs.existsSync(path.join(T,'..',p.file)));
const W=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')});const todo=[];
for(const p of P){let k='';try{const d=C.buildGen(J.loadBuild(path.join(T,'..',p.file)).spec),s=C.makeSim(d,W);const A=d.params.ap||{};
 k=s.hydro?'floats/hull':(A.rolloutMode==='trike'||(d.params.twSteer||0.5)<0)?'nosewheel':'';}catch(e){k='ERROR '+String(e.message).slice(0,120);}
 console.log('CARD '+p.n+' '+p.name+' | '+p.file+' | '+(k||'tailwheel'));if(!k)todo.push(p);}
let m=0;for(const p of todo)for(const w of winds){if(m++%n!==i)continue;
 const o=cp.spawnSync(process.execPath,['--max-old-space-size=3500',path.join(T,'_p_taxi2.js'),'../'+p.file,'HOME','w11',w],{encoding:'utf8',env:{...process.env,TMAX:'600'},maxBuffer:1<<26});
 console.log('=== '+p.n+' '+p.name+' '+w);console.log((o.stdout||'').split('\n').filter(l=>/^(PHASE|SAID|PROP|RESULT)/.test(l)).map(l=>l.slice(0,220)).join('\n'));if(o.status)console.log('EXIT '+o.status+' '+String(o.stderr).slice(-400));}
