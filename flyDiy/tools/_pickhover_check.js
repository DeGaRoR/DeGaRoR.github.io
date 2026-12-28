'use strict';
// GATE PICKHOVER (Astra, codex/cockpit-pick be81245e03; World 28 Dec: ON by default - A0 on pickmeasure-2, the same answer at every aimed
// control point of the C172 and the Cub, the worst hover pick 21.4 -> 2.1 ms): the hover's fast cast gives the stock cast's answer, casts
// the passive meshes only after a control is hit, is the DEFAULT (no query), and ?pickhover=0 is the stock cast.
process.on('uncaughtException',e=>{console.log('  '+String(e&&e.stack||e).split('\n').slice(0,4).join(' | '));console.log('GATE PICKHOVER: FAIL');process.exit(1);});
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8').replace(/\r/g,'');
const source=load('src/viewer/cockpit.js'),ctx={console};
vm.runInNewContext(load('vendor/three.min.js'),ctx);
const T=ctx.THREE;
let casts=0;
const original=T.Mesh.prototype.raycast;
T.Mesh.prototype.raycast=function(...args){casts++;return original.apply(this,args);};
function make(search,text=source){
  const window={};vm.runInNewContext(text,{window,performance,location:{search}});
  const c=window.FLYDIY_COCKPIT.make(T);c.stats=window.COCKPIT_HOVER_STATS;return c;
}
const stock=make('?pickhover=0'),fast=make('?pickhover=1'),dflt=make('');
const camera=new T.PerspectiveCamera(90,1,.05,30);
camera.updateMatrixWorld(true);
const grp=new T.Group(),model={grp,gauges:[],picks:[]};
function plane(parent,x,z,size){
  const o=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({side:T.DoubleSide}));
  parent.add(o);o.position.set(x,0,z);return o;
}
for(let i=0;i<220;i++)plane(grp,0,-6-i*.01,10);
const blocker=plane(grp,0,-1,.3),lever=new T.Group();grp.add(lever);
const knob=plane(lever,0,-2,.4),gps=plane(grp,.8,-2,.4);
gps.material.userData.panelSet='gps2';
model.gauges.push({obj:lever,c:{law:'flap'}});
const read=h=>h?[h.pick,h.obj?.id,h.unit,h.u,h.v]:null;
function check(x=0,y=0){
  grp.updateMatrixWorld(true);
  casts=0;const a=read(stock.pick(camera,x,y,model,true)),before=casts;
  casts=0;const b=read(fast.pick(camera,x,y,model,true)),after=casts;
  assert.deepEqual(b,a);
  casts=0;assert.deepEqual(read(fast.pick(camera,x,y,model)),a);assert.equal(casts,before);
  casts=0;assert.deepEqual(read(dflt.pick(camera,x,y,model,true)),a);assert.equal(casts,after);   // (the default is the fast cast, without stats)
  return {a,before,after};
}
assert.equal(check().a,null);
const miss=check(-.5);
assert.equal(miss.before,223);assert.equal(miss.after,2);
assert.equal(fast.stats.calls,2);assert.equal(fast.stats.castsSaved,221);
assert.equal(stock.stats.fast,false);assert.equal(dflt.stats,undefined);
// the default must be the fast cast: the old opt-in line, or the stats-less path sent to the stock cast, is caught
for(const [what,mut] of [['opt-in only',source.replace("const quickHover = !(typeof location !== 'undefined' && /[?&]pickhover=0(?:&|$)/.test(location.search));","const quickHover = typeof location !== 'undefined' && /[?&]pickhover=1(?:&|$)/.test(location.search);")],
  ['stats-less path stock',source.replace('return pick(camera, x, y, model, hover === true);','return pick(camera, x, y, model, false);')]]){
  assert.notEqual(mut,source,'mutant '+what+' did not apply');const m=make('',mut);casts=0;m.pick(camera,-.5,0,model,true);assert.notEqual(casts,2,'mutant '+what+' not caught');console.log('  mutant caught: '+what+' ('+casts+' casts on the miss)');}
const control=make('?pickhover=0');
control.pick(camera,-.5,0,model,true);
assert.equal(control.stats.calls,1);assert.equal(control.stats.castsSaved,0);
blocker.material.transparent=true;
assert.equal(check().a[0],'flap');
const screen=check(.4).a;assert.equal(screen[2],1);assert(Math.abs(screen[3]-.5)<1e-6);
blocker.material.transparent=false;blocker.position.z=-2;
assert.equal(check().a,null);
blocker.layers.set(1);
assert.equal(check().a[0],'flap');
lever.layers.set(1);
for(let i=-6;i<=6;i++){
  lever.position.x=i*.1;
  for(let j=-10;j<=10;j++)check(j*.05,.03);
}
lever.position.x=0;model.gauges.length=0;model.picks=[{obj:knob,key:'brake'}];
assert.equal(check().a[0],'brake');
model.picks=[];gps.material.userData.panelSet='gps';
assert.equal(check(.4).a[2],0);
const broken=make('?pickhover=1',source.replace("panel !== 'gps' && panel !== 'gps2' && ",""));
assert.throws(()=>assert.deepEqual(read(broken.pick(camera,.4,0,model,true)),check(.4).a),assert.AssertionError);
const fold=new T.Group(),part=new T.Group();
grp.add(fold);model.picks.push({obj:part,key:'trim'});
fold.raycast=(r,h)=>{h.push({object:fold,part,distance:.2});return false;};
assert.equal(check().a[0],'trim');
fold.raycast=()=>{throw Error('interrupted');};
assert.equal(check().a,null);grp.remove(fold);
assert.equal(check(.4).a[0],'gps');
for(const file of ['index.html','lab/index.html']){
  const page=load(file);assert(page.includes(source.trim()));
  assert(page.includes('CK.pick(camera, 0, 0, model, true)'));
}
console.log('Stock mesh casts on a scripted miss',miss.before,'to',miss.after);
console.log('GATE PICKHOVER: PASS');
