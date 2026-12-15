// specsha.js <flyDiy dir> <out.json>: the spec and the lattice GATE TOW flies, per glider (its own joinedDef)
const path=require('path'),fs=require('fs'),crypto=require('crypto'),T=path.join(process.argv[2],'tools');
const src=fs.readFileSync(path.join(T,'_tow_check.js'),'utf8').replace(/^#!.*\n/,''),i=src.indexOf('const DEF0 = joinedDef');
if(i<0)throw new Error('gate changed');
const fn=new Function('require','module','exports','__dirname','__filename','process',src.slice(0,i)+'\n;return {C,DS,LB};');
const argv=process.argv.slice();process.argv=[argv[0],path.join(T,'_tow_check.js')];
const {C,DS,LB}=fn(require('module').createRequire(path.join(T,'_tow_check.js')),{exports:{}},{},T,path.join(T,'_tow_check.js'),process);
const sha=x=>crypto.createHash('sha1').update(JSON.stringify(x,(k,v)=>ArrayBuffer.isView(v)?Array.from(v):typeof v==='function'?'fn':v)).digest('hex').slice(0,16),out={};
for(const key of (process.env.KEYS||'caravan,motorglider,archaeopteryx').split(',')){const a=DS.ARCHETYPES.find(x=>x.key===key),s0=DS.designBake(a.sel,a.over),full=LB.gameSpecFull({v:s0.v,birth:1,spec:s0}),sp=C.genMigrateSpec(full.spec),d=C.buildGen(sp);
 out[key]={spec:sp,specSha:sha(sp),defSha:sha(d),nodes:(d.nodes||[]).length,mains:d.refs&&d.refs.mains,errors:(full.errors||[]).length};console.log(key,'spec',out[key].specSha,'lattice',out[key].defSha,'nodes',out[key].nodes,'mains',JSON.stringify(out[key].mains),'errors',out[key].errors);}
for(const k of ['caravan'].filter(k=>out[k])){const a=DS.ARCHETYPES.find(x=>x.key===k),s0=DS.designBake(a.sel,a.over),sp=out[k].spec,p=q=>JSON.stringify({fuel:q.fuel,prop:q.prop,engines:q.engines,power:q.power,batt:q.battery,brakes:q.brakes});console.log('  BAKE  '+p(s0));console.log('  JOINED'+p(sp));}
fs.writeFileSync(argv[3],JSON.stringify(out));process.exit(0);
