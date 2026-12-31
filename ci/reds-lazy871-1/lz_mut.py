import sys
p=sys.argv[1]; L=open(p).read().split('\n')
idx=[i for i,l in enumerate(L) if l.startswith("      // WS-871: the context's requests")]
assert len(idx)==1, idx
L.insert(idx[0], "        await r.page.evaluate(n => fetch(n).then(x => x.text()), RNAME).catch(() => 0); await sleep(1000);")
open(p,'w').write('\n'.join(L)); print("M1 inserted before line", idx[0]+1)
