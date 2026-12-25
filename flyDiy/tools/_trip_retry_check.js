'use strict';
// Exercise the shipped step with its progress monitor. No real-time sleeps.
const fs=require('fs'), assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/../src/viewer/app.js','utf8');
function part(a,b){
  const i=src.indexOf(a), j=src.indexOf(b,i+a.length);
  assert(i>=0&&j>i,a);return src.slice(i,j);
}
function rig(){
  let now=0,key='A',timers=[],warm=0;
  const keys={},jobs=[],deps={
    tripKeys:keys,WF:{},gfxKey:()=>key,renderer:{compileAsync(){},info:{programs:[]}},
    inGarage:false,LAB:{},aa:null,scene:{},gfLive:()=>false,worldSettle(){},BOOT:{shaders(){}},
    window:{},localStorage:{getItem(){},setItem(){warm++}},SHADER_WARM:'test',
    shaderTotalKey:()=>'',shaderTotalGet:()=>0,shaderTotalSet(){},
    performance:{now:()=>now},setTimeout:f=>timers.push(f),
    compilePass:()=>new Promise((resolve,reject)=>jobs.push({resolve,reject})),
    compileDepthVariants:()=>Promise.resolve()
  };
  const entry=part("{ id: 'worldCompile', part:",'\n    } },')+'\n    } }';
  const [run,s,pending]=Function(...Object.keys(deps),[
    part('function tripNeed(', 'function tripPlan('),
    part('function shaderProgress(', 'function compilePass('),
    part('function craftInWorld(fn)', '\n  }\n')+'\n  }',
    'return [tripRun, '+entry+',tripAttempt];'
  ].join('\n'))(...Object.values(deps));
  return {keys,jobs,pending,run,warm:()=>warm,
    trip(k=key){key=k;return run(s,{steps:[],ran:new Set()})},
    advance(ms){now+=ms;const q=timers;timers=[];q.forEach(f=>f());return timers.length}};
}
const flush=()=>new Promise(r=>setImmediate(r));
async function test(){
  {
    const r=rig(), first=r.trip();r.advance(240001);assert.equal(await first,'stall');
    assert.equal(r.warm(),0);assert(!r.keys.worldCompile);
    const second=r.trip();assert.equal(r.jobs.length,1);assert.equal(r.advance(239999),1);
    r.jobs[0].resolve();await second;assert.equal(r.keys.worldCompile,'A');
    for(let i=0;i<5;i++)assert.equal(r.trip(),undefined);
    assert.equal(r.jobs.length,1);assert.equal(r.warm(),1);
  }
  {
    const r=rig(), p=r.trip();r.jobs[0].reject(Error('GPU'));await assert.rejects(p,/GPU/);
    assert(!r.keys.worldCompile);assert.equal(r.warm(),0);
    const q=r.trip();assert.equal(r.jobs.length,2);r.jobs[1].resolve();await q;
    const t={steps:[],ran:new Set()},step={id:'other',key:()=>1,fn(){throw Error('sync')}};
    assert.throws(()=>r.run(step,t),/sync/);assert(!('other' in r.keys));
  }
  {
    const r=rig(),a=r.trip(),b=r.trip('B');assert.equal(r.jobs.length,2);
    r.jobs[1].resolve();await b;r.jobs[0].resolve();await a;
    assert.equal(r.keys.worldCompile,'B');assert.equal(r.warm(),1);
    const c=r.trip('C'),d=r.trip('B');assert.equal(r.jobs.length,4);
    r.jobs[2].reject(Error('old'));await assert.rejects(c,/old/);
    r.jobs[3].resolve();await d;assert.equal(r.keys.worldCompile,'B');
  }
  {
    const r=rig();
    for(let i=0;i<100;i++){
      const p=r.trip();assert.equal(r.advance(240001),0);assert.equal(await p,'stall');
      assert.equal(r.pending.get('worldCompile').listeners.size,0);
    }
    assert.equal(r.jobs.length,1);assert(!r.keys.worldCompile);
    const next=r.trip('B');r.jobs[1].resolve();await next;assert.equal(r.keys.worldCompile,'B');
  }
  for(const fails of [false,true]){
    const r=rig(),p=r.trip();r.advance(240001);await p;
    if(fails)r.jobs[0].reject(Error('late'));else r.jobs[0].resolve();
    await flush();assert(!r.keys.worldCompile);
    const next=r.trip();assert.equal(r.jobs.length,fails?2:1);
    if(fails)r.jobs[1].resolve();await next;assert.equal(r.keys.worldCompile,'A');
  }
  {
    // (A0 25 Dec) three failures on the same key: remembered as failed - the 4th trip runs nothing; a new key runs again
    const r=rig();
    for(let i=0;i<3;i++){const p=r.trip();r.jobs[i].reject(Error('driver'));await assert.rejects(p,/driver/);}
    assert.equal(r.keys.worldCompile,'A');assert.equal(r.trip(),undefined);assert.equal(r.jobs.length,3);
    const q=r.trip('B');assert.equal(r.jobs.length,4);r.jobs[3].resolve();await q;assert.equal(r.keys.worldCompile,'B');
  }
  console.log('PASS stall + fresh join, rejection retry, supersession, never-ending job, late resolution/rejection, three failures remembered');
  console.log('GATE TRIPRETRY: PASS');
}
test().catch(e=>{console.error(e);console.log('GATE TRIPRETRY: FAIL');process.exitCode=1});
