import re,json,sys
L=open(sys.argv[1]).read().split('\n')
kv=re.compile(r"(\w+):\s*(-?[\d.]+|'[^']*')")
out=[];st={'f':None,'ctx':[],'m':[],'p':[]}
def rec_name(ctx):
    for l in reversed(ctx):
        m=re.search(r"\b(\w+):\s*\{\s*id:\s*'([^']+)'",l) or re.search(r"id:\s*'([^']+)'",l)
        if m: return m.group(m.lastindex)
    return '?'
def flush():
    for a,b in zip(st['m'],st['p']):
        if a[1:].replace(' ','')==b[1:].replace(' ',''): out.append('WS'); continue
        if re.match(r"^\s*\w+:\s*\{\"v\"",a[1:]):
            ka=a[1:].split(':',1); kb=b[1:].split(':',1)
            ja=json.loads(ka[1].strip().rstrip(',')); jb=json.loads(kb[1].strip().rstrip(','))
            d=[]
            def w(x,y,p):
                if x==y: return
                if isinstance(x,dict) and isinstance(y,dict):
                    for k in sorted(set(x)|set(y)): w(x.get(k),y.get(k),p+'.'+k)
                elif isinstance(x,list) and isinstance(y,list) and len(x)==len(y):
                    for k in range(len(x)): w(x[k],y[k],p+'[%d]'%k)
                else: d.append('%s: %s -> %s'%(p,json.dumps(x)[:60],json.dumps(y)[:60]))
            w(ja,jb,'')
            out.append('FREIGHT_CARDS %s (76_freight.js): %d leaves moved%s'%(ka[0].strip(),len(d),' (first 15)' if len(d)>15 else ''))
            out.extend('    '+x for x in d[:15]); continue
        A=dict(kv.findall(a)); B=dict(kv.findall(b))
        ch=['%s %s -> %s'%(k,A[k],B[k]) for k in A if k in B and A[k]!=B[k]]
        who=re.findall(r"(\w+):\s*PE_\(",b); opt=re.findall(r"(\w+):\s*\{\s*(?:eng|tank|tyre|fit|seats):",b)
        name=(('option '+opt[0]+' ' if opt else '')+('on '+who[0] if who else '')).strip()
        out.append('%s [%s] %s'%(st['f'].split('/')[-1], name or ('design '+rec_name(st['ctx'])), '; '.join(ch)))
    if len(st['m'])!=len(st['p']): out.append('(unpaired lines in %s: -%d/+%d)'%(st['f'],len(st['m']),len(st['p'])))
    st['m']=[];st['p']=[]
for l in L:
    if l.startswith('diff --git'): flush(); st['f']=l.split(' b/')[-1]; st['ctx']=[]; continue
    if l.startswith('@@'): flush(); st['ctx']=[l]; continue
    if l.startswith('---') or l.startswith('+++'): continue
    if l.startswith('-'):
        if st['p']: flush()
        st['m'].append(l); continue
    if l.startswith('+'): st['p'].append(l); continue
    flush(); st['ctx'].append(l)
flush()
print('\n'.join(x for x in out if x!='WS')); print('(%d more line pairs changed only spaces: the writer adds a space inside PE_({ ... }))'%out.count('WS'))
