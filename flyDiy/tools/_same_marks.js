// throwaway: every far and near rock mark fingerprinted; never lands
const T=__dirname.replace(/\\/g,'/')+'/',crypto=require('crypto');process.chdir(T+'..');
(async()=>{const {openPage}=require(T+'_page_node.js');const P=await openPage({quiet:true,wip:'default',gfx:{preset:'gamer'}}),W=P.win;
await P.until(()=>W.BOOT&&W.BOOT.state==='gone',900000);await P.frames(30);W.document.getElementById('bGo').click();
await P.until(()=>{const L=W.FLYDIY_TRIPS,t=L&&L[L.length-1];return !!(t&&t.kind==='rollout'&&t.done&&W.BOOT.state==='gone')},900000);await P.frames(30);
const Wd=W.FLIGHT_PROBE.world(),cov=W.TREE_FILL.cover(),C=32;
for(const look of [1,0]){cov.set({rockNew:look});for(const [id,half] of [['mt_strip',1000],['tw_ski',1000],['nv_strip',1000],['HOME',1000]]){const a=Wd.aerodromes.find(a=>a.id===id);if(!a){console.log('no',id);continue}
for(const ref of [false,true]){cov.replant();const n=Math.ceil((ref?500:half)/C),cx=Math.floor(a.x/C),cz=Math.floor(a.z/C),h=crypto.createHash('sha1');let c=0,r=0,t=0;
for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){const t0=performance.now(),L=cov.rockPlan(cx+i,cz+j,ref),d=performance.now()-t0;if(L&&L.length){c++;t+=d;r+=L.length;for(const q of L)h.update(q.p.key+'|'+q.x+'|'+q.z+'|'+q.s+'|'+q.yaw+'|'+(q.col?q.col.join():'-')+'\n')}else h.update(i+','+j+'x')}
console.log('SAME look',look,id,ref?'ring':'far',h.digest('hex').slice(0,16),'cells',c,'marks',r);console.log('TIME look',look,id,ref?'ring':'far',(t/Math.max(1,c)).toFixed(2),'ms')}}}
process.exit(0)})().catch(e=>{console.log('ERR',e.stack);process.exit(1)});
