import json, pathlib, math, collections

HERE = pathlib.Path(__file__).resolve().parent
NAMES = ['flydiy-flightlog-20261118T025214-btvn.json', 'flydiy-flightlog-20261118T050718-dwo4.json', 'flydiy-flightlog-20261118T195107-3x3o (1).json']
def stats(a):
    a=sorted(v for v in a if isinstance(v,(int,float)) and math.isfinite(v))
    if not a: return None
    return dict(n=len(a),p50=a[len(a)//2],p99=a[min(len(a)-1,int(len(a)*.99))],max=a[-1],over100=sum(v>100 for v in a),over1000=sum(v>1000 for v in a),sum=round(sum(a),1))
out=[]
for name in NAMES:
    p=pathlib.Path('C:/Users/denis/Downloads')/name
    d=json.loads(p.read_text(encoding='utf-8')); h=d['header']; f=d['frames']; ev=d['events']; n=len(f['t'])
    firstgone=next((e[0] for e in ev if e[1]=='boot' and e[3]=='gone garage'),None)
    groups={}
    for label,choose in [('garage',lambda i: bool(f['flags'][i]&1) and not f['flags'][i]&(16|64|256)),('world',lambda i: not f['flags'][i]&(1|4|16|64|256)),('cockpit',lambda i: f['cam'][i]==3 and not f['flags'][i]&(1|4|16|64|256))]:
        ix=[i for i in range(n) if choose(i)]
        slow=[i for i in ix if f['dt'][i] and f['dt'][i]>1000]
        shader=sum(1 for i in slow if i and (f['shader'][i-1] or 0)>.8*f['dt'][i])
        groups[label]={'intervals':stats([f['dt'][i] for i in ix]),'work':stats([f['work'][i] for i in ix]),'over1s_shaderDominated':shader,'heapMB':stats([f['heap'][i] for i in ix])}
    worst=[]
    for i in sorted(range(n),key=lambda i:f['work'][i] or 0,reverse=True)[:20]:
        worst.append({k:f[k][i] for k in ['t','dt','work','shader','render','scene','world','prem','solver','heap','flags','cam']})
    boot=h.get('boot',{}); bsteps=[e for e in boot.get('log',[]) if e['k'] in ['run','step','ready','gone','fail']]
    benches=[e[3] for e in ev if e[1]=='bench']
    item={'file':name,'build':h['build'],'gpu':h.get('gpu'),'canvas':h.get('canvas'),'gfx':h.get('gfx'),'frames':n,'firstGarageGoneMs':firstgone,'bootT0':boot.get('t0'),'bootSteps':bsteps,'groups':groups,'worstWorkFrames':worst,'linkWaitMs':stats([e[2] for e in ev if e[1]=='linkwait']),'shaderSlowMs':stats([e[2] for e in ev if e[1]=='shaderslow']),'eventCounts':dict(collections.Counter(e[1] for e in ev)),'bench':benches}
    out.append(item)
    print(name,'garageGone',firstgone,'linkwait',item['linkWaitMs'])
    for k,g in groups.items(): print(k,g['intervals'],'shader over1s',g['over1s_shaderDominated'])
(HERE/'playtest-summary.json').write_text(json.dumps(out,indent=2),encoding='utf-8')
