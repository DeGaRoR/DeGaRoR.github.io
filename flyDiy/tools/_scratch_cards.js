// scratch, never lands: every ARCHETYPES card and every listed file built on this tree, hashed; run on both sides, then cmp names the ones that move
//   node tools/_scratch_cards.js out.json      |   node tools/_scratch_cards.js cmp m.json a.json
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),R=path.join(__dirname,'..'),[x,y,z]=process.argv.slice(2);
if(x==='cmp'){const m=JSON.parse(fs.readFileSync(y)),a=JSON.parse(fs.readFileSync(z));let same=0;for(const k in a){if(m[k]&&m[k].h===a[k].h&&a[k].h){same++;continue}console.log('MOVED '+k+' '+JSON.stringify(m[k])+' -> '+JSON.stringify(a[k]))}console.log('CARDS '+Object.keys(a).length+' built, '+same+' the same');process.exit(0)}
const BJ=require('./_bake_joined.js'),{D,C}=BJ.loadPanel(),res={};
const H=d=>crypto.createHash('sha1').update(JSON.stringify([d.nodes,d.beams,d.strips,d.params],(k,v)=>typeof v==='function'?undefined:v)).digest('hex').slice(0,16);
const one=(k,f)=>{try{const d=f();if(!d){res[k]={h:null,why:'no build'};return}const L=d.parts&&d.parts.ledger||{},S=d.spec||{};res[k]={h:H(d),gear:+((L.gear&&L.gear.mass)||0).toFixed(2),W0:+(d.parts.designGross||0).toFixed(1),arm:S.fuse&&+(+S.fuse.tailArm).toFixed(3),cabH:S.cab&&+(+S.cab.h).toFixed(3)}}catch(e){res[k]={h:null,why:String(e.message).slice(0,120)}}console.log(k,JSON.stringify(res[k]));fs.writeFileSync(x,JSON.stringify(res,null,1))};
const A=D.ARCHETYPES,keys=Array.isArray(A)?A.map(a=>a.key):Object.keys(A);
for(const k of keys)one('card:'+k,()=>{const b=BJ.bakeCard(k);return b&&C.buildGen(b.spec)});
console.log('CARDS DONE '+Object.keys(res).length);process.exit(0);
