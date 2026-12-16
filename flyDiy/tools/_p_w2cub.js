// node w2cub.js : nv_strip > w2 > HOME with the user's Cub of GATE TOUR; which way it lands and leaves w2 (T = this file's folder or TT)
const path=require('path'),fs=require('fs');const T=process.env.TT||__dirname;
const PT=require(path.join(T,'pilot_trace.js')),C=require(path.join(T,'flight_core.js')),IN=require(path.join(T,'island_node.js')),TR=require(path.join(T,'_tour_lib.js'));
const b=process.argv[2]||'cub',order=(process.argv[3]||'nv_strip,w2,HOME').split(',');
const B=TR.BUILDS[b],def=TR.defOf(C,PT,B.key),TW=TR.tourWorld(C,IN,fs);const w2=TW.W.aerodromes.find(q=>q.id==='w2');
console.log('w2 hdg',w2.hdg,'takeoffHdg',w2.takeoffHdg,'landHdg',w2.landHdg,'len',w2.len);
const R=TR.flyTour(C,TW.W,def,order,{game:{},log:L=>console.log(TR.fmtLeg(L))});
for(const L of R.legs)console.log('LEG',L.from,'>',L.to,'\n  dep',JSON.stringify(L.dep),'\n  arr',JSON.stringify(L.arr).slice(0,900),'\n  verdicts',JSON.stringify(L.verdicts||[]).slice(0,1200),'\n  warnings',JSON.stringify(L.warnings||[]).slice(0,600));
console.log('END done',R.done);
