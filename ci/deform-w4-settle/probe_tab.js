const fs=require('fs');const [,,file,cid,want]=process.argv;
const txt=fs.readFileSync(file,'utf8').split('\n');
const R=JSON.parse(txt.find(l=>l.startsWith('RESULT ')).slice(7)), D=JSON.parse(txt.find(l=>l.startsWith('DIAG ')).slice(5));
const c=R.cases.find(x=>x.id===cid); console.log(`[repro] ${R.key} ${cid} end t=${c.end.t}: `+c.end.pieces.map(p=>`${p.core?'CORE':'#'+p.label} n=${p.n} node=${(p.node*100).toFixed(1)}cm cover=${p.cover==null?'-':(p.cover*100).toFixed(1)}cm v=${p.v}`).join(' | '));
const d=D[cid]; console.log(`[diag at t=${d.t}]`);
for(const p of d.pieces){ if(want&&!want.split(',').includes(p.core?'CORE':String(p.label)))continue;
 console.log(`piece ${p.core?'CORE':'#'+p.label} (pc id ${p.q}, ${p.n} nodes, ${p.nverts} live skin vertices attributed by R.vp); fastest nodes: `+p.fast.map(f=>`${f.tag} ${f.sp} m/s y=${f.y}`).join(', '));
 console.log('  rank | vertex (rep) | y over ground (cm) | section:layer | cls | held | nodes ridden: tag(w2) piece brokenAdjMembers angle(NF.q,NF.PQ[piece]) deg, node y (m)');
 p.low.forEach((x,i)=>console.log(`  ${String(i+1).padStart(2)} | v${x.u} | ${(x.y*100).toFixed(1).padStart(6)} | ${x.sec} | ${x.cls} | ${x.held?'Y':'n'} | `+x.nodes.map(n=>`${n.tag}#${n.i}(${n.w}) pc${n.pc} brk${n.brk} ${n.ang}° y${n.ny}`).join('; ')));
}
