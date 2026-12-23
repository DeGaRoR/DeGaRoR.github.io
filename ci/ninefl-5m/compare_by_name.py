import re,sys,collections
def parse(p):
    g=None; rows=collections.defaultdict(list); verd=collections.defaultdict(list)
    for ln in open(p,errors='replace'):
        ln=ln.rstrip('\n')
        m=re.match(r'^=== (\S+?) ===',ln)
        if m: g=m.group(1); continue
        m=re.match(r'^GATE (\S+): (.*)$',ln)
        if m: verd[m.group(1)].append(m.group(2)); continue
        if re.match(r'^\s+FAIL\b',ln) and g: rows[g].append(ln.strip())
    return rows,verd
def key(r):
    k=re.split(r'  \(| — ',r,1)[0]
    return k
M,MV=parse(sys.argv[1]); C,CV=parse(sys.argv[2])
for g in ['WS109','NINESTRIPS','STOL','ALTIPORT','PILOT','TAKEOFF']:
    mv='; '.join(MV.get(g,[])) or ('not on master (no such gate id at 8dec759d6)' if g=='NINESTRIPS' else 'NO VERDICT')
    print('%s: master %s | card %s'%(g,mv,'; '.join(CV.get(g,['NO VERDICT']))))
    mk={key(r):r for r in M[g]}; ck={key(r):r for r in C[g]}
    for k in mk:
        if k in ck:
            if mk[k]==ck[k]: print('  on both (identical):\n    '+mk[k])
            else: print('  on both (same check, the detail differs):\n    master: '+mk[k]+'\n    card:   '+ck[k])
    for k in ck:
        if k not in mk: print('  only on the card:\n    '+ck[k])
    for k in mk:
        if k not in ck: print('  only on master:\n    '+mk[k])
