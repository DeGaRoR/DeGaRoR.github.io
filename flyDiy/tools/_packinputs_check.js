'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const s=fs.readFileSync(process.env.PACK_SOURCE||path.join(__dirname,'../src/viewer/house_tarr.js'),'utf8');
const a=s.indexOf('    function packOff(px, A, N) {'),b=s.indexOf('    // ---- the materials',a);
assert(a>0&&b>a);
async function check(failedFetch){
  let draws=0,fetches=0,posts=0,revoked=0,terminated=0;
  const image={id:17,width:8,height:8,src:failedFetch?'map.jpg':'',naturalWidth:failedFetch?2:8,naturalHeight:failedFetch?2:8};
  const stats={},mk=[];
  class FakeWorker {
    terminate(){terminated++;}
    postMessage(m,transfer){posts++;assert.strictEqual(new Set(transfer).size,transfer.length,'no duplicate transfers');
      const received=structuredClone(m,{transfer});assert.strictEqual(received.A[0].buffer,received.N[0][0].buffer,'one prepared input shared across roles');
      assert.strictEqual(received.N[0][0].buffer,received.N[1][1].buffer);
      queueMicrotask(()=>this.onmessage({data:{dA:new Uint8Array([17]),dN:new Uint8Array([17])}}));
    }
  }
  const c={stats,window:{location:{search:''}},Worker:FakeWorker,OffscreenCanvas:function(){},createImageBitmap(){},Blob,
    URL:{createObjectURL:()=> 'worker:test',revokeObjectURL(){revoked++;}},document:{},setTimeout,ArrayBuffer,
    now:()=>0,console,PACK_WORKER_SRC:()=>'',packStack:()=>{throw Error('unexpected page fallback');},
    packDrawer:()=>x=>{draws++;return new Uint8ClampedArray([x.id,2,3,255]);},
    fetch:async()=>{fetches++;throw Error('fetch fails once; shared page fallback');}};
  vm.createContext(c);vm.runInContext(s.slice(a,b)+';this.pack=packOff;',c);
  const r=await c.pack(4,[image],[[image,null],[null,image]]);
  assert.strictEqual(draws,1,'same map resized once across all three roles');assert.strictEqual(stats.marks.shared,2);
  assert.strictEqual(fetches,failedFetch?1:0);assert.strictEqual(posts,1);assert.strictEqual(revoked,1);assert.strictEqual(terminated,1);assert.strictEqual(r.dA[0],17);
  await c.pack(4,[image],[[image,null],[null,image]]);assert.strictEqual(draws,2,'no stale cache across separate packs');
}
// WS-866 part 2 (A0 30 Dec): A MAP THE LAYER SHRINKS IS DRAWN ONCE. The same <img> (its src and size kept) is drawn by the first
// pack and every later pack sends a copy of those bytes (0 here-draws); a new src is drawn again; a canvas (no src) and a map
// at most the layer's size are as before (rows above). The pre-draw: wished while the flight is not seen, drawn at once and
// kept; the flight seen, nothing - and after it the pack of a pre-drawn map draws nothing here (hereFlight 0).
// PACK_CONTROL=nokeep: the keep is emptied before each pack (today's code) - rows 2b-2d go red
async function once(){
  const NOKEEP=process.env.PACK_CONTROL==='nokeep';
  let draws=0;const seen=[];
  const big=(id,src)=>({id,width:8,height:8,src,naturalWidth:8,naturalHeight:8});
  const stats={};
  class FakeWorker{terminate(){} postMessage(m,transfer){const r=structuredClone(m,{transfer});seen.push([...r.A[0]]);queueMicrotask(()=>this.onmessage({data:{dA:new Uint8Array([1]),dN:new Uint8Array([1])}}));}}
  const win={location:{search:''}};
  const c={stats,window:win,Worker:FakeWorker,OffscreenCanvas:function(){},createImageBitmap(){},Blob,WeakMap,WeakSet,
    URL:{createObjectURL:()=>'worker:test',revokeObjectURL(){}},document:{},setTimeout,ArrayBuffer,
    now:()=>0,console,PACK_WORKER_SRC:()=>'',packStack:()=>{throw Error('unexpected page fallback');},
    packDrawer:()=>x=>{draws++;return new Uint8ClampedArray([x.id,draws,3,255]);},
    fetch:async()=>{throw Error('a shrunk map is never fetched');}};
  vm.createContext(c);vm.runInContext(s.slice(a,b)+';this.pack=packOff;this.predraw=predraw;',c);
  const pack=async x=>{if(NOKEEP)delete win.__tarrDrawn;await c.pack(4,[x],[[x,null],[null,x]]);};
  const tick=()=>new Promise(r=>setTimeout(r,5));
  const m=big(5,'media/tex/house/x_diff_1k.jpg');
  await pack(m);assert.strictEqual(draws,1,'2a. the first pack draws the shrunk map once');
  await pack(m);assert.strictEqual(draws,1,'2b. the second pack draws 0 here (kept)');assert.strictEqual(stats.marks.kept,1,'2b. the second pack took the kept draw');
  assert.deepStrictEqual(seen[1],seen[0],'2b. the kept bytes are the first draw\'s');
  await pack(m);assert.deepStrictEqual(seen[2],seen[0],'2b. a third pack still sends them (the worker\'s transfer emptied a copy, not the keep)');
  m.src='media/tex/house/x_diff_1k_v2.jpg';await pack(m);assert.strictEqual(draws,2,'2c. a new src is drawn again');
  // the pre-draw, before the flight is seen
  const p=big(9,'media/tex/house/y_nor_gl_1k.jpg');
  c.predraw(4,p);c.predraw(4,p);await tick();assert.strictEqual(draws,3,'2d. the pre-draw drew the wished map once');assert.strictEqual(stats.pre&&stats.pre.drawn,1);
  win.FLYDIY_FLIGHT_SEEN=true;
  await pack(p);assert.strictEqual(draws,3,'2d. after the loading screen: the pre-drawn map is not drawn here');assert.strictEqual(stats.hereFlight||0,0,'2d. no here-draw in flight');
  const q=big(11,'media/tex/house/z_rough_1k.jpg');c.predraw(4,q);await tick();assert.strictEqual(draws,3,'2e. the flight seen: the pre-draw does nothing');
  await pack(q);assert.strictEqual(draws,4);assert.strictEqual(stats.hereFlight,1,'2e. a map first wished in flight is counted (hereFlight)');
  console.log('2. a shrunk map drawn once: 4 draws for 6 packs and 3 pre-draw calls (first, kept, kept, new src; pre-drawn once then kept in flight; the flight seen: no pre-draw, drawn and counted)'+(NOKEEP?' - CONTROL nokeep':''));
}
(async()=>{await check(false);await check(true);await once();console.log('GATE PACKINPUTS: PASS');})().catch(e=>{console.error(e);console.log('  FAIL '+String(e&&e.message||e).split('\n')[0]);console.log('GATE PACKINPUTS: FAIL');process.exitCode=1;});
