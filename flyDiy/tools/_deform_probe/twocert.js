// PROBES ONLY (Deform, WS-505): one aeroplane, the game's two load verdicts - the bench check (genLoadStatic, the damage
// layer's own member limits, no certificate) and the fiche's physics page (genFicheLoad: the rig with no member limits;
// genFicheDestroy: the rig to destruction WITH the certificate attached). node twocert.js <core> <build json>
'use strict';const fs=require('fs'),path=require('path'),T=path.join(__dirname,'..');process.chdir(path.join(T,'..'));process.env.FLYDIY_STALE_OK='1';
const C=require(path.resolve(process.argv[2])),LB=require(T+'/_load_build.js');
const def=C.buildGen(C.genMigrateSpec(LB.gameSpecFull(JSON.parse(fs.readFileSync(process.argv[3],'utf8'))).spec)),S=def.spec||{};
const cfg={material:(S.fuselage&&S.fuselage.material)||undefined,wingMaterial:typeof C.genSurfKey==='function'?C.genSurfKey(S,'wing',0):undefined};
const nm=bi=>{if(bi==null||bi<0)return '-';const b=def.beams[bi];return '#'+bi+' '+(b.cls||'?')+' '+(def.nodes[b.a].tag||b.a)+'-'+(def.nodes[b.b].tag||b.b)+(b.seam?' seam '+b.seam:'');};
console.log('== '+process.argv[3]+', '+def.beams.length+' members, damage default '+(typeof C.GEN_DAMAGE_DEFAULT!=='undefined'?C.GEN_DAMAGE_DEFAULT:'?'));
let t=Date.now();const s=C.genLoadStatic(def,cfg);console.log('BENCH genLoadStatic: '+s.verdict+(s.breakAt!=null?' at '+s.breakAt.toFixed(2)+' g':'')+', first '+(s.breakFirst?nm(s.breakFirst.bi)+' '+s.breakFirst.how:'-')+', ultYield '+(s.ultYield!=null?s.ultYield.toFixed(0)+' %':'-')+' ('+s.worstCls+' '+nm(s.worstBeam)+'), '+(Date.now()-t)+' ms; why: '+s.why);
const s2=C.genLoadStatic(Object.assign({},def,{params:Object.assign({},def.params,{damage:true})}),cfg);console.log('BENCH (damage forced on): '+s2.verdict+(s2.breakAt!=null?' at '+s2.breakAt.toFixed(2)+' g':'')+', first '+(s2.breakFirst?nm(s2.breakFirst.bi)+' '+s2.breakFirst.how:'-'));
t=Date.now();const L=C.genFicheLoad(def);console.log('FICHE genFicheLoad: '+L.verdict+', limit '+L.limitPct+' %, worst '+nm(L.worst)+' at '+(L.worstU*100).toFixed(0)+' % of yield, '+(Date.now()-t)+' ms');
t=Date.now();const D=C.genFicheDestroy(def,{});console.log('FICHE genFicheDestroy (cert attached): '+D.verdict+', yieldAt '+D.yieldAt+', breakAt '+D.breakAt+', brokeAt '+D.brokeAt+', firstBreak '+(D.firstBreak?nm(D.firstBreak.beam)+' '+D.firstBreak.how:'-')+', firstYield '+(D.firstYield?nm(D.firstYield.beam):'-')+', groups '+JSON.stringify(D.groups)+', '+(Date.now()-t)+' ms');
// the certificate's stamp on the bench's first member, against the member's own limits
if(s.breakFirst&&s.breakFirst.bi>=0){const bi=s.breakFirst.bi,c=C.genCertify(def,{world:null}),DS=C.makeSim(Object.assign({},def,{cert:null,params:Object.assign({},def.params,{damage:true})}),null),b=DS.beams[bi];
 console.log('  member '+nm(bi)+': own fy0 '+(b.fy0/1e3).toFixed(1)+' kN, fc0 '+(b.fc0/1e3).toFixed(1)+' kN; certificate envelope Ft '+(c.Ft[bi]/1e3).toFixed(1)+' kN, Fc '+(c.Fc[bi]/1e3).toFixed(1)+' kN, held '+(c.held?!!c.held[bi]:'-'));
 const DC=C.makeSim(Object.assign({},def,{cert:c,params:Object.assign({},def.params,{damage:true})}),null),bc=DC.beams[bi];console.log('  with the certificate stamped: fy0 '+(bc.fy0/1e3).toFixed(1)+' kN, fc0 '+(bc.fc0/1e3).toFixed(1)+' kN');}
