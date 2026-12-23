import re,sys,collections
def parse(p):
    g=None; rows=collections.defaultdict(list); verd=collections.defaultdict(list)
    for ln in open(p,errors='replace'):
        ln=ln.rstrip('\n')
        m=re.match(r'^=== (\S+?)(?:/\d+)? ===',ln)
        if m: g=m.group(1); continue
        m=re.match(r'^GATE (\S+): (\S+.*)$',ln)
        if m: verd[m.group(1)].append(m.group(2)); continue
        if re.match(r'^\s*FAIL\b',ln) and g: rows[g].append(re.sub(r'\s+',' ',ln.strip()))
    return rows,verd
F,FV=parse(sys.argv[1]); B,BV=parse(sys.argv[2])
gates=['REALBAND','REALREFS','DRAFTING','PLANEFICHE','LOADS','LOAD','BENCH','SAILPLANE','ULTRALIGHT','LIGHTWING','DMGCOMPOSITE','ARCHETYPES','STOL']
for g in gates:
    print('%s: F %s | B %s'%(g,'; '.join(FV.get(g,['NO VERDICT'])),'; '.join(BV.get(g,['NO VERDICT']))))
    fo=[r for r in F[g] if r not in B[g]]; bo=[r for r in B[g] if r not in F[g]]; both=[r for r in F[g] if r in B[g]]
    for r in both: print('   both:   ',r)
    for r in fo: print('   F only: ',r)
    for r in bo: print('   B only: ',r)
