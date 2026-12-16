// usage: node standdiff.js a.err b.err  -> per line/frame, names whose t count differs
const fs=require('fs');
const get=f=>fs.readFileSync(f,'utf8').split('\n').filter(l=>l.startsWith('ROWS stand ')).map(l=>JSON.parse(l.slice(11)));
const A=get(process.argv[2]),B=get(process.argv[3]);
console.log(`ROWS stand lines: classic ${A.length}, new ${B.length}`);
const tally={};let pairs=0;
for(let i=0;i<Math.min(A.length,B.length);i++)for(let j=0;j<Math.min(A[i].length,B[i].length);j++){pairs++;
 const a=A[i][j],b=B[i][j];const norm=o=>{const r={};for(const[k,v]of Object.entries(o||{})){const n=process.env.NORM?k.replace(/ \[[^\]]*\]/g,""):k;r[n]=(r[n]||0)+v;}return r;};a.t=norm(a.t);b.t=norm(b.t);const names=new Set([...Object.keys(a.t||{}),...Object.keys(b.t||{})]);const d=[];
 for(const n of names){const x=(a.t||{})[n]||0,y=(b.t||{})[n]||0;if(x!==y){d.push(`   ${n}: ${x} -> ${y}`);tally[n]=(tally[n]||0)+1;}}
 console.log(`line ${i+1} frame ${j}: main ${a.main} / ${b.main}, gh ${a.gh} / ${b.gh}; draw names whose count differs (classic, new):`);
 console.log(d.length?d.join('\n'):'   none');}
console.log(`\nframe pairs compared: ${pairs}\nnames that differ, in how many pairs:`);
for(const[n,c]of Object.entries(tally))console.log(`   ${c}  ${n}`);
