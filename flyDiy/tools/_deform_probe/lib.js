// PROBES ONLY, never to land (Deform, WS-370/371). The node world, HOME and one build on a core: CORE env = a flight_core.js path
// (default this tree's tools/flight_core.js). Usage: const {C,W,H,d0}=require('./lib.js')('builds/x.json')
'use strict';const fs=require('fs'),path=require('path'),T=path.join(__dirname,'..');process.chdir(path.join(T,'..'));process.env.FLYDIY_STALE_OK='1';
{const src=fs.readFileSync(path.join(T,'arch_fly.js'),'utf8');eval(src.slice(src.indexOf('function loadPanel()'),src.indexOf('loadPanel();')).replace(/__dirname/g,JSON.stringify(T)).replace('function loadPanel()','global.loadPanel = function ()'));global.loadPanel();}
module.exports=build=>{const C=require(path.resolve(process.env.CORE||path.join(T,'flight_core.js'))),IN=require(T+'/island_node.js'),LB=require(T+'/_load_build.js');
 const W=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')}),H=W.aerodromes.find(a=>a.id==='HOME');
 const d0=C.buildGen(C.genMigrateSpec(LB.loadBuild(path.resolve(build)).spec));return {C,W,H,d0};};
