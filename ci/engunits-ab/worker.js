// one card through ONE tree's own load door and core: node worker.js <tree>/flyDiy   (stdin: {file|raw})
const path=require('path'),fs=require('fs'),cr=require('crypto');const R=path.resolve(process.argv[2]);const job=JSON.parse(fs.readFileSync(0,'utf8'));
// (a floatplane's def holds a loop, _keel.P: an object met again is written as the number of its first visit)
const text=o=>{const seen=new Map();return JSON.stringify(o===undefined?null:o,(k,v)=>{if(typeof v==='function')return 'fn';if(typeof v==='number'&&!Number.isFinite(v))return String(v);if(!v||typeof v!=='object')return v;if(seen.has(v))return '#'+seen.get(v);seen.set(v,seen.size);return ArrayBuffer.isView(v)?Array.from(v,x=>Number.isFinite(x)?x:String(x)):v})};
const sha=o=>cr.createHash('sha1').update(text(o)).digest('hex').slice(0,12);let out;
try{const C=require(R+'/tools/flight_core.js'),LB=require(R+'/tools/_load_build.js');
 const r=LB.gameSpecFull(job.raw||JSON.parse(fs.readFileSync(path.join(R,job.file),'utf8')));
 const spec=JSON.stringify(r.spec),def=C.buildGen(JSON.parse(spec)),ap=(def.params&&def.params.ap)||{};
 const g=r.probe;if(!g||typeof g!=='object'||!g.n)throw new Error('no geometry: '+JSON.stringify(g).slice(0,160));
 out={spec:sha(r.spec),def:sha(def),cool:sha(C.genCooling(def.spec,{VClimb:ap.VClimb,VCruise:ap.VCruise})),rows:sha(C.genCoolRows(def)),geom:sha(g.by),n:g.n,tri:g.tri,by:g.by,errors:r.errors||[],nodes:(def.nodes||[]).length}}
catch(e){out={err:String(e&&e.stack||e).slice(0,500)}}
process.stdout.write('\u0001'+JSON.stringify(out));process.exit(0);
