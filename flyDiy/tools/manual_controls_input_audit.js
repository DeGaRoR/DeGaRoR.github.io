'use strict';
const fs=require('fs'),path=require('path'),A=require('../src/viewer/input.js'),C=require('./flight_core.js');
const pad=x=>[{id:'audit',axes:[x],buttons:[]}], binding={dev:'audit#0',type:'axis',index:0,dead:0,expo:0,gain:1};
const results={movement:[],trim:[],disconnect:[],linkage:[]};
for(const hz of [30,60,120])for(const expo of [0,.5,.7]){
const I=A.make({});I.setBinding('pitch',{...binding,expo});I.seed({de:0,thr:.6});I.update(1/hz,pad(0));for(let n=1;n<=hz;n++)I.update(1/hz,pad(.6*n/hz));results.movement.push({hz,expo,raw:.6,out:I.axis('pitch'),owner:I.state().actions.pitch.owner});
const T=A.make({});T.setBinding('trimPitch',{...binding,expo});T.update(1/hz,pad(0));for(let n=1;n<=hz;n++)T.update(1/hz,pad(.6*n/hz));results.trim.push({hz,expo,raw:.6,trim:T.trim()});
}
for(const action of ['pitch','throttle']){const I=A.make({});I.seed({de:0,thr:.4});I.setBinding(action,{...binding,lo:-1,hi:1});I.update(1/60,pad(.6));const before=I.axis(action);I.update(1/60,[]);results.disconnect.push({action,before,after:I.axis(action)});}
for(const hz of [30,60,120]){const link=C.makeLinkage(.15);let t50=null,t90=null;for(let n=1;n<=hz*2;n++){const y=link.step({de:1},1/hz).de;if(t50===null&&y>=.5)t50=n/hz;if(t90===null&&y>=.9)t90=n/hz;}results.linkage.push({hz,t50,t90});}
const I=A.make({});I.press('Numpad1',true);I.update(1/60,[]);results.trimButtonStep=I.trim();
results.note='Synthetic devices; default stored profile cannot be inferred from the user hardware. Main-axis threshold governs acquisition, not continuously owned-axis resolution. Trim wheel applies only on moved frames.';
fs.writeFileSync(path.join(__dirname,'../reports/evidence/MANUAL-CONTROLS-2026-11-27/input-details.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
