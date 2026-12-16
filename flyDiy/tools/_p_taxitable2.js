// PROBE ONLY. node _p_taxitable2.js <i/n> : the planes of _p_taxitable.js that REFUSE w11 (strip-too-short), out of HOME to the longest land strip instead, both winds; and the named slow ones again with 900 s
const path=require('path'),fs=require('fs'),cp=require('child_process');const T=__dirname,r=f=>require(path.join(T,f));const C=r('flight_core.js'),J=r('_load_build.js'),IN=r('island_node.js');
const [i,n]=process.argv[2].split('/').map(Number),SLOW=[54];
const P=JSON.parse(fs.readFileSync(path.join(T,'..','builds','lists','plane_lists.json'),'utf8')).planes.filter(p=>['reproduction','story','original','wip'].includes(p.list)&&p.file&&!p.rides&&fs.existsSync(path.join(T,'..',p.file)));
const W=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')}),H=W.aerodromes.find(q=>q.id==='HOME'),w11=W.aerodromes.find(q=>q.id==='w11');
const far=W.aerodromes.filter(a=>a.id!=='HOME'&&!a.water&&a.kind!=='water'&&a.surface!==4&&!a.oneWay).sort((a,b)=>b.len-a.len)[0];console.log('TO '+far.id+' '+far.name+' '+far.len+' m');const todo=[];
for(const p of P){try{const d=C.buildGen(J.loadBuild(path.join(T,'..',p.file)).spec),s=C.makeSim(d,W),A=d.params.ap||{};if(s.hydro||A.rolloutMode==='trike'||(d.params.twSteer||0.5)<0)continue;
 const ap=C.makePilot(s,d,W,{profile:'expert'});ap.departFrom(H,w11,C.siteOf('HOME'));const v=(ap.report.verdicts||[]).find(x=>x.code==='strip-too-short');
 console.log('CARD '+p.n+' '+p.name+' | '+(v?v.note:'goes to w11'));if(v)todo.push([p,far.id]);else if(SLOW.includes(p.n))todo.push([p,'w11']);}catch(e){console.log('CARD '+p.n+' ERROR '+String(e.message).slice(0,120));}}
let m=0;for(const [p,to] of todo)for(const w of ['8/70','8/250']){if(m++%n!==i)continue;const o=cp.spawnSync(process.execPath,['--max-old-space-size=3500',path.join(T,'_p_taxi2.js'),'../'+p.file,'HOME',to,w],{encoding:'utf8',env:{...process.env,TMAX:'900'},maxBuffer:1<<26});
 console.log('=== '+p.n+' '+p.name+' '+w);console.log((o.stdout||'').split('\n').filter(l=>/^(PHASE|SAID|PROP|RESULT)/.test(l)).map(l=>l.slice(0,220)).join('\n'));if(o.status)console.log('EXIT '+o.status+' '+String(o.stderr).slice(-400));}
