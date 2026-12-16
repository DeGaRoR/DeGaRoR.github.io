// PROBE ONLY: the game's own rule for a drawn tree (treeAeroBlocked + the premises' tree excludes + the ground), read beside the strips
const path=require('path'),fs=require('fs');const T=__dirname,r=f=>require(path.join(T,f));const C=r('flight_core.js'),IN=r('island_node.js');
const W=IN.islandWorld('jolene',{premises:fs.readFileSync(path.join(T,'fixtures','island_jolene.json'),'utf8')});const PM=W.premises,S=W.SURFACE;
console.log('rule '+(W.rwyTrees&&W.rwyTrees())+' treeAeroBlocked '+typeof W.treeAeroBlocked+' treeGround '+typeof W.treeGround+' premises '+typeof PM+' treePaveAt '+typeof(PM&&PM.treePaveAt)+' excludeAt '+typeof(PM&&PM.excludeAt));
if(typeof W.treeAeroBlocked!=='function'||typeof W.treeGround!=='function'){console.log('NO RULE TO READ');process.exit(1);}
const ex=(x,z)=>!!(PM&&PM.excludeAt&&PM.excludeAt(x,z,'trees'));
for(const id of ['w11','w17','w4','mn_strip']){const a=W.aerodromes.find(q=>q.id===id),R=C.siteRunway(a),hw=a.wid/2,at=(l,c)=>[R.end0.x+R.dx*l+R.nx*c,R.end0.z+R.dz*l+R.nz*c];
 const on=at(a.len/2,0);console.log(id+' '+a.wid+' m wide; on the strip itself a tree is blocked: '+W.treeAeroBlocked(on[0],on[1]));
 for(const sd of [-1,1]){let aero=[1e9,0],any=[1e9,0],forest=[1e9,0];const by=[];for(let l=0;l<=a.len;l+=1){for(let c=0;c<30;c+=0.25){const p=at(l,sd*c);if(W.treeAeroBlocked(p[0],p[1]))continue;if(c<aero[0])aero=[c,l];if(ex(p[0],p[1]))continue;const g=W.treeGround(p[0],p[1]);if(g!==S.FOREST_FLOOR&&g!==S.GRASS)continue;if(c<any[0])any=[c,l];if(g===S.FOREST_FLOOR&&c<forest[0])forest=[c,l];if(l%20===0)by.push(l+':'+c);break;}}
  const f=q=>q[0]>1e8?'none within 30 m':q[0]+' m from the LINE at '+q[1];console.log('  side '+sd+': the strip rule ends '+f(aero)+'; first place a tree may stand '+f(any)+'; on forest ground '+f(forest)+' | by metres along '+by.join(' '));}}
