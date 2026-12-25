'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(path.join(__dirname,'../src/viewer/parked.js'),'utf8');
const fn=name=>{const a=src.indexOf('  function '+name+'(');assert(a>=0,name);const b=src.indexOf('\n  }',a);return src.slice(a,b+4);};
const queued=[],ctx={STATIC_TRIO:true,TRIO_KEYS:['list:1','list:50','list:2'],TRIO_STANDIN:{'list:8':'list:2'},REC:{},
 canon:k=>({'arch:cub':'list:1','arch:chinook':'list:8'})[k]||k,   // 25_airfield.js parkedKey, the legacy alias (ARCHETYPES RETIRED)
 enqueue:k=>queued.push(k),canCapture:()=>{throw Error('live capture forbidden');},W:{FLYDIY_FLEET:true},Math,String};
vm.createContext(ctx);vm.runInContext(fn('staticKey')+'\n'+fn('capture'),ctx);
for(const key of ['mine:My Cub','mine:cessna','mine:My dear jodel','mine:birdman','arch:chinook','list:8','list:97','stock:other']){
 const k=ctx.staticKey(key);assert(ctx.TRIO_KEYS.includes(k));assert.equal(ctx.staticKey(k),k);assert.equal(ctx.capture(key),null);assert.equal(queued.at(-1),k);
}
assert.equal(ctx.staticKey('arch:chinook'),'list:2');assert.equal(ctx.staticKey('arch:cub'),'list:1');   // the old keys stand as before
const rec={key:'list:1',cooked:true};ctx.REC['list:1']=rec;assert.equal(ctx.capture('mine:My Cub'),rec);assert.equal(ctx.capture('arch:cub'),rec);
const line=src.split('\n').find(l=>l.includes('const fleetOn ='));assert(line);vm.runInContext(line+'\nglobalThis.testFleetOn=fleetOn;',ctx);
assert.equal(ctx.testFleetOn(),false,'even explicit fleet=true must not enable player bakes in this test');
ctx.STATIC_TRIO=false;assert.equal(ctx.staticKey('mine:My Cub'),'mine:My Cub');assert.equal(ctx.testFleetOn(),true);
console.log('STATIC TRIO: PASS (only three stable prop keys, capture bypass, existing records, fleet override, opt-out)');
