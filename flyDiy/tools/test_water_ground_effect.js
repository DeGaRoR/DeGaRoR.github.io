'use strict';
// Run after building the physics release. Use the same probe as test_ground_effect.js.
const assert = require('node:assert/strict');
const { buildGen, makeWorld, makeSim } = require('./flight_core.js');
const world = makeWorld(), def = buildGen();
const sea = [-11000,-10500], lake = [-11000,-7500];
for (const [x,z] of [sea,lake,[0,0]]) {
  const bed = world.terrainH(x,z), level = world.waterH(x,z);
  assert.equal(world.aeroSurfaceH(x,z,bed),Math.max(bed,level));
}
assert.equal(world.waterH(...sea),0);
assert(world.waterH(...lake)>world.terrainH(...lake));
assert.equal(world.waterH(0,0),-Infinity);
const a=3*Math.PI/180, velocity=[-25*Math.cos(a),-25*Math.sin(a),0];
function probe(bed,xy,legacy=false){
  // Identical air, attitude and absolute altitude. Only the bed and water change.
  const w=Object.create(world);
  w.terrainH=()=>bed;
  w.wind=()=>[0,0,0];
  let samples=0;
  w.aeroSurfaceH=legacy ? undefined : (x,z,h)=>{
    assert.equal(h,bed);samples++;
    return world.aeroSurfaceH(xy[0],xy[1],h);
  };
  const sim=makeSim(def,w);sim.reset(0);
  let y=0,n=0;
  for(const s of def.strips)if(s.kind==='wing'){
    y+=sim.p[3*s.fIn+1]+sim.p[3*s.fOut+1];n+=2;
  }
  const dy=1.5-y/n;
  for(let i=0;i<sim.n;i++)sim.p[3*i+1]+=dy;
  const r=sim.probe(velocity);
  if(!legacy)assert(samples>0);
  assert(Number.isFinite(r.Fx)&&Number.isFinite(r.Fy));
  return [r.Fx,r.Fy,r.Fz];
}
const dry=probe(0,[0,0]),shallow=probe(-1,sea),deep=probe(-20,sea);
assert.deepEqual(dry,probe(0,[0,0],true));
assert.deepEqual(deep,shallow);assert.deepEqual(deep,dry);
assert.notDeepEqual(deep,probe(-20,sea,true));
// WATER-26b: a surface ABOVE the wing (a phantom box's level, or a sunk wing) is no surface for it - 1 m and 20 m under one,
// the forces are the bed's, exactly as before water-26
function under(bed,dh){
  const w=Object.create(world);
  w.terrainH=()=>bed; w.wind=()=>[0,0,0];
  w.aeroSurfaceH=(x,z,h)=>Math.max(h,1.5+dh);
  const sim=makeSim(def,w);sim.reset(0);
  let y=0,n=0;
  for(const s of def.strips)if(s.kind==='wing'){y+=sim.p[3*s.fIn+1]+sim.p[3*s.fOut+1];n+=2;}
  const dy=1.5-y/n;
  for(let i=0;i<sim.n;i++)sim.p[3*i+1]+=dy;
  const r=sim.probe(velocity);return [r.Fx,r.Fy,r.Fz];
}
const legacyBed=probe(-20,sea,true);
assert.deepEqual(under(-20,1),legacyBed);assert.deepEqual(under(-20,20),legacyBed);
console.log('PASS dry parity, still sea independent of bed depth, elevated water, legacy control, a surface above the wing ignored',deep);
