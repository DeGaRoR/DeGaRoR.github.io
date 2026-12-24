const fs=require('fs'),[a,b,cap]=process.argv.slice(2),out=[];const CAP=+cap||40;let n=0;
function walk(x,y,p){if(JSON.stringify(x)===JSON.stringify(y))return;
 if(x&&y&&typeof x==='object'&&typeof y==='object'){for(const k of new Set([...Object.keys(x),...Object.keys(y)]))walk(x[k],y[k],p+(Array.isArray(x)?'['+k+']':'.'+k));}
 else{n++;if(out.length<CAP)out.push(p+': '+JSON.stringify(x===undefined?'(absent)':x).slice(0,100)+' -> '+JSON.stringify(y===undefined?'(absent)':y).slice(0,100));}}
walk(JSON.parse(fs.readFileSync(a,'utf8')),JSON.parse(fs.readFileSync(b,'utf8')),'');console.log(n+' differing leaves'+(n>CAP?' (first '+CAP+')':''));console.log(out.join('\n'));
