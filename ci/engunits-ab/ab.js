// THE OFFICIAL PLANES, TWO WHOLE TREES: node ab.js <base>/flyDiy <head>/flyDiy [--jobs=2] [--only=<label part>]
// each tree loads every card with its OWN files; compared: the spec, the built aeroplane the game flies, its cooling, the drawn meshes
const path=require('path'),fs=require('fs'),{spawn}=require('child_process');const A=process.argv.slice(2).filter(a=>!a.startsWith('--')).map(p=>path.resolve(p));
const opt=(k,d)=>{const a=process.argv.find(a=>a.startsWith('--'+k+'='));return a?a.slice(k.length+3):d};const J=+opt('jobs',2),only=opt('only','');
const rd=f=>JSON.parse(fs.readFileSync(f,'utf8'));const L=rd(A[1]+'/builds/lists/plane_lists.json').planes,O=rd(A[1]+'/builds/lists/official_planes.json').rows;
let cards=O.map(n=>L.find(p=>p.n===n)).map((p,i)=>{if(!p||!p.file)throw new Error('official row '+O[i]+' has no file');return{label:'#'+p.n+' '+p.name,file:p.file}});
// the engine layouts on the Cessna floats, as GATE ENGUNITS writes them (read out of the gate, so the two never differ)
const src=fs.readFileSync(A[1]+'/tools/_engunits_check.js','utf8'),i=src.indexOf("  const FLOATS = "),j=src.indexOf("  // the base copies");if(i<0||j<i)throw new Error('the layouts are not where they were');
const SELF=process.argv.includes('--self'),LAY=new Function('fs','path','ROOT',src.slice(i,j)+'\nreturn LAYOUTS;')(fs,path,A[1]);cards=cards.concat(LAY).filter(c=>!only||c.label.includes(only));
// --files=a.json,b.json: these files instead of the official set
const FILES=opt('files','');if(FILES)cards=FILES.split(',').map(f=>({label:path.basename(f,'.json'),file:f}));
// --self: the tool judged before it judges - one tree against itself must be identical, and a 1 mm change must show
if(SELF){const raw=f=>rd(path.join(A[1],f)),mm=(f,k)=>{const j=raw(f),s=j.spec||j;if(!(+s.cage[k]>0))throw new Error('no '+k+' in '+f);s.cage[k]=+s.cage[k]+0.001;return j};const CUB='builds/cub_2026-09-20_corrected.json';A[0]=A[1];
 cards=[['Cub twice',CUB],['Cessna floats twice','bugReports/cessnaFloatsWOrks.json'],['Super Petrel twice','tools/fixtures/test_copies/superpetrel_V4_1.json']].map(([label,file])=>({label,file}));
 cards.push({label:'CONTROL Cub stabiliser span +1 mm (must DIFFER)',raw:raw(CUB),raw2:mm(CUB,'stSpan'),control:1})}
const run=(root,c,second)=>new Promise(res=>{const ch=spawn(process.execPath,['--max-old-space-size=3072',__dirname+'/worker.js',root],{env:Object.assign({},process.env,{FLYDIY_JOIN_PROBE:__dirname+'/probe_geom.js',NODE_OPTIONS:'--require='+__dirname+'/clock.js'},opt('nocache','')?{FLYDIY_JOIN_NOCACHE:'1'}:{}),stdio:['pipe','pipe','pipe']});
 let o='';ch.stdout.on('data',d=>o+=d);ch.stderr.on('data',()=>{});ch.on('close',()=>{try{res(JSON.parse(o.slice(o.indexOf('\u0001')+1)))}catch(e){res({err:'no answer '+o.slice(-200)})}});ch.stdin.end(JSON.stringify({file:c.file,raw:c.raw2&&second?c.raw2:c.raw}))});
(async()=>{const jobs=[];for(const c of cards)for(const r of A)jobs.push([c,r]);const R=[];let k=0;
 const tell=q=>{const a=R[2*q],b=R[2*q+1];if(!a||!b)return;const c=cards[q];if(a.err||b.err){c.bad=1;return console.log('BROKE '+c.label+'  base: '+(a.err||'ok')+'  head: '+(b.err||'ok'))}
  const d=['spec','def','cool','rows','geom'].filter(f=>a[f]!==b[f]);const er=a.errors.join('|')!==b.errors.join('|');
  if(d.length){c.bad=1;const g=d.includes('geom')?[...new Set([...Object.keys(a.by),...Object.keys(b.by)])].filter(m=>String(a.by[m])!==String(b.by[m])).slice(0,8).map(m=>m+' '+(a.by[m]||[0])[0]+'->'+(b.by[m]||[0])[0]).join(', '):'';
   console.log('DIFF  '+c.label+'  '+d.join(' ')+(g?'  meshes: '+g:''))}else console.log('same  '+c.label+'  '+b.n+' meshes, '+Math.round(b.tri)+' triangles, '+b.nodes+' nodes');
  if(er)console.log('      errors, base: '+a.errors.join(' | ')+'  head: '+b.errors.join(' | '))};
 await Promise.all(Array.from({length:J},async()=>{while(k<jobs.length){const i=k++;R[i]=await run(jobs[i][1],jobs[i][0],i&1);tell(i>>1)}}));
 const off=O.length,bad=cards.filter(c=>!!c.bad!==!!c.control);if(SELF){console.log('\nSELF: '+(bad.length?'FAIL, '+bad.map(c=>c.label).join(', '):'PASS, the same plane twice is identical and 1 mm shows'));process.exit(bad.length?1:0)}console.log('\nAB: '+(cards.length-bad.length)+' of '+cards.length+' identical ('+(only||FILES?'a part of the set':off+' official planes + '+LAY.length+' engine layouts')+')'+(bad.length?'; NOT: '+bad.map(c=>c.label).join(', '):''));process.exit(bad.length?1:0)})();
