// node stance_survey.js <flyDiy>: every archetype + plane-list card: gear, CG angle (taildragger, 3-pt) or nose share (tricycle), rest pose, default s1Z?
const path=require('path'),fs=require('fs'),FD=process.argv[2],TD=path.join(FD,'tools');const C=require(path.join(TD,'flight_core.js'));
{ const T = TD, asrc = fs.readFileSync(path.join(TD, 'arch_fly.js'), 'utf8');
  eval(asrc.slice(asrc.indexOf('function loadPanel()'), asrc.indexOf('loadPanel();')).replace(/__dirname/g, JSON.stringify(TD)).replace('function loadPanel()', 'global.loadPanel = function ()')); global.loadPanel(); }
const LB=require(path.join(TD,'_load_build.js')),DS=require(path.join(TD,'_cage_design.js')),PL=JSON.parse(fs.readFileSync(path.join(FD,'builds/lists/plane_lists.json'),'utf8')).planes;
const SIM=!process.env.NOSIM;const rows=[];
function one(id,name,def,tag){
 const M=(def.refs&&def.refs.mains)||[],tw=def.refs?def.refs.tw:null;const gt=(def.parts&&def.parts.gearType)||'';
 let m=0,cx=0,cy=0;for(const n of def.nodes){m+=n.m;cx+=n.p[0]*n.m;cy+=n.p[1]*n.m;}cx/=m;cy/=m;
 if(!M.length||tw==null||tw<0){rows.push({id,name,tag,kind:'no third wheel'});return;}
 const mx=M.reduce((s,i)=>s+def.nodes[i].p[0],0)/M.length,my=M.reduce((s,i)=>s+def.nodes[i].p[1]-def.nodes[i].r,0)/M.length;
 const tx=def.nodes[tw].p[0],ty=def.nodes[tw].p[1]-def.nodes[tw].r;const tail=tx>mx;
 const r={id,name,tag,kind:tail?'tail':'trike',mass:Math.round(m)};
 if(tail){const a3=Math.atan2(my-ty,tx-mx);r.ang=+((Math.atan2(cx-mx,cy-my)-a3)*57.3).toFixed(1);}
 else r.share=+((mx-cx)/(mx-tx)).toFixed(3);
 if(SIM){try{const W=C.makeWorld(),s=C.makeSim(Object.assign({},def,{params:Object.assign({},def.params,{damage:true})}),W);s.reset(0);if(s.stance)s.stance();
  const ax0=s.axes();const p0=-Math.asin(ax0[0][1])*57.3;for(let i=0;i<240;i++){s.ctl.brake=1;s.step(1/60);}const ax=s.axes();r.p0=+p0.toFixed(1);r.pitch=+(-Math.asin(ax[0][1])*57.3).toFixed(1);
  const D=s.damage().drive||[];r.gap=D.map(d=>+d.gapMin.toFixed(2));}catch(e){r.err=e.message.slice(0,60);}}
 rows.push(r);}
for(const a of DS.ARCHETYPES){let def;try{const s0=DS.designBake(a.sel,a.over);def=C.buildGen(C.genMigrateSpec(LB.gameSpecFull({v:s0.v,birth:1,spec:s0}).spec));}catch(e){rows.push({id:a.key,err:'build '+e.message.slice(0,50)});continue;}
 const oc=(a.over&&a.over.cage)||{},lc=(a.over&&a.over.labCage)||{};const tag=(a.blocked?'BLOCKED ':'')+(DS.archInactive&&DS.archInactive(a)?'INACTIVE ':'')+((oc.s1Z==null&&lc.s1Z==null)?'defaultS1Z':'own s1Z');
 one(a.key,a.name,def,tag);}
for(const p of PL){let def;try{def=C.buildGen(C.genMigrateSpec(LB.gameSpecFull(JSON.parse(fs.readFileSync(path.join(FD,p.file),'utf8'))).spec));}catch(e){rows.push({id:'card '+p.n,err:'build '+e.message.slice(0,50)});continue;}
 one('card '+p.n,p.name,def,'card');}
fs.writeFileSync(process.env.OUT||'stance_survey.json',JSON.stringify(rows,null,0));
for(const r of rows)console.log(JSON.stringify(r));
