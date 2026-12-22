// node mkplan2.js <list.txt> <skip.json> <outDir>  -> outDir/plan.json + outDir/lines.json (skipped gates taken out of their lines)
const fs=require('fs');const [LIST,SK,OUTD]=process.argv.slice(2);const SKIP=JSON.parse(fs.readFileSync(SK,'utf8'));
const L=fs.readFileSync(LIST,'utf8').split('\n').filter(l=>l.trim()&&!l.startsWith('#'));
const order=[],lineOf={},skipped={},run=[];
L.forEach((l,i)=>{const n=i+1;const cmd=l.replace(/\s+#.*$/,'');const m=/--only=(\S+)/.exec(cmd);
 if(!m){run.push({n,cmd,orig:l});return;}
 const ids=m[1].split(',');ids.forEach(id=>{order.push(id);lineOf[id]=n;if(SKIP[id])skipped[id]=SKIP[id];});
 const keep=ids.filter(id=>!SKIP[id]);
 if(!keep.length)run.push({n,cmd:null,orig:l,note:'whole line skipped: '+ids.join(',')});
 else run.push({n,cmd:cmd.replace(m[1],keep.join(',')),orig:l,note:keep.length<ids.length?'dropped: '+ids.filter(id=>SKIP[id]).join(','):''});});
fs.mkdirSync(OUTD,{recursive:true});fs.writeFileSync(OUTD+'/plan.json',JSON.stringify({order,lineOf,skipped},null,1));fs.writeFileSync(OUTD+'/lines.json',JSON.stringify(run,null,1));
console.log(order.length,'gates;',Object.keys(skipped).length,'skipped ('+Object.values(skipped).filter(v=>/^SKIPPED-BROWSER/.test(v)).length+' browser, '+Object.values(skipped).filter(v=>/^SKIPPED-TIMING/.test(v)).length+' timing);',run.length,'lines');
