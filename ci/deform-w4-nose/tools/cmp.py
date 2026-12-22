# usage: python3 cmp.py card.log master.log cardlabel -> table of FAIL/REPORT rows (word for word)
import sys, re, collections
def rows(fn):
    out=[]; cnt=collections.Counter(); sec='-'
    for ln,l in enumerate(open(fn,encoding='utf-8',errors='replace'),1):
        l=l.rstrip('\n')
        if re.match(r'^[A-Za-z(].*:\s*$',l): sec=l.rstrip(':').strip()
        if re.search(r'\bFAIL\b|\bREPORT\b',l) and not l.startswith('GATE'):
            s=l.strip()
            m=re.match(r'(?:--\s+)?(FAIL|REPORT)\s+(.*)',s)
            body=m.group(2) if m else s
            kind=m.group(1) if m else '?'
            lab=sec+' | '+re.split(r':',body,maxsplit=1)[0]
            k=(kind,lab); cnt[k]+=1
            out.append(((kind,lab,cnt[k]),ln,s))
    return out
c=rows(sys.argv[1]); m=rows(sys.argv[2]); cl=sys.argv[3]
md={k:(ln,s) for k,ln,s in m}; cd={k:(ln,s) for k,ln,s in c}
keys=[k for k,_,_ in c]+[k for k,_,_ in m if k not in cd]
n=collections.Counter()
for k in keys:
    if k in cd and k in md:
        if cd[k][1]==md[k][1]:
            n['both, same text']+=1; print(f"[on both, same text] <{k[1].split(' | ')[0]}> (card l.{cd[k][0]}, master l.{md[k][0]})\n    {cd[k][1]}")
        else:
            n['both, text differs']+=1; print(f"[on both, text differs] <{k[1].split(' | ')[0]}>\n    {cl} l.{cd[k][0]}: {cd[k][1]}\n    master l.{md[k][0]}: {md[k][1]}")
    elif k in cd:
        n['only card']+=1; print(f"[only {cl}] <{k[1].split(' | ')[0]}> l.{cd[k][0]}\n    {cd[k][1]}")
    else:
        n['only master']+=1; print(f"[only master] <{k[1].split(' | ')[0]}> l.{md[k][0]}\n    {md[k][1]}")
print('COUNTS', dict(n))
