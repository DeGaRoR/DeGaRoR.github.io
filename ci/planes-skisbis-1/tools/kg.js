// group the differing leaves by path with array indices folded, and list every NON-node leaf in full (cap 40)
const fs=require('fs'),[a,b]=process.argv.slice(2),G={},other=[];
function walk(x,y,p){if(JSON.stringify(x)===JSON.stringify(y))return;
 if(x&&y&&typeof x==='object'&&typeof y==='object'){for(const k of new Set([...Object.keys(x),...Object.keys(y)]))walk(x[k],y[k],p+(Array.isArray(x)?'['+k+']':'.'+k));}
 else{const g=p.replace(/\[\d+\]/g,'[]');G[g]=(G[g]||0)+1;if(!/^\.(nodes|beams|edges|links|tris|springs|members)\[/.test(p))other.push(p+': '+JSON.stringify(x===undefined?'(absent)':x).slice(0,90)+' -> '+JSON.stringify(y===undefined?'(absent)':y).slice(0,90));}}
walk(JSON.parse(fs.readFileSync(a,'utf8')),JSON.parse(fs.readFileSync(b,'utf8')),'');
console.log('by path: '+Object.entries(G).sort((p,q)=>q[1]-p[1]).slice(0,25).map(([k,v])=>k+' x'+v).join(', '));
console.log('the non-node leaves ('+other.length+(other.length>40?', first 40':'')+'):');console.log(other.slice(0,40).join('\n'));
