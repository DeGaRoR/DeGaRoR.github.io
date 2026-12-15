// SCRATCH, never lands: the GAME'S PAGE in node (tools/_page_node.js): a stock card put on the stand as the player's pick does
// (GARAGE_SPEC.set -> loadSpec -> applySpec -> join), then the fuel the aeroplane really has.  --cards=a,b
const D=require('./_cage_design.js'),C=require('./flight_core.js');const cards=(process.argv.find(x=>x.startsWith('--cards='))||'--cards=caravan,beaver,rv,c172').slice(8).split(',');
(async()=>{const P=await require('./_page_node.js').openPage({quiet:true,query:'simw=0'}),W=P.win;
await P.until(()=>W.BOOT&&W.BOOT.state==='gone'&&W.GARAGE_SPEC&&W.CAGE_UI&&W.CAGE_JOIN,900000);await P.frames(20);
const say=(t,s)=>{const v=((s.energy||{}).vessels||[]).map(q=>q.bay+' '+Math.round(q.capacity)+' L');let kg=null;try{kg=C.buildGen(C.genMigrateSpec(JSON.parse(JSON.stringify(s)))).nodes.reduce((a,n)=>a+n.m,0).toFixed(0)}catch(e){kg='threw '+e.message}console.log('  '+t.padEnd(8)+' litres '+(s.fuel&&s.fuel.litres)+' ['+v.join(', ')+'] '+kg+' kg')};
for(const k of cards){const a=D.ARCHETYPES.find(x=>x.key===k);if(!a){console.log('no card',k);continue}const s0=D.designBake(a.sel,a.over);console.log('=== '+k);say('card',s0);
 try{W.GARAGE_SPEC.set(W.JSON.parse(JSON.stringify(s0)));await P.frames(60);await new Promise(r=>setTimeout(r,1500));await P.frames(60);say('in game',JSON.parse(JSON.stringify(W.GARAGE_SPEC.get())))}catch(e){console.log('  THREW '+(e&&e.stack||e))}}
console.log('PAGE DONE');P.close();process.exit(0)})().catch(e=>{console.log('FAIL',e&&e.stack||e);process.exit(1)});
