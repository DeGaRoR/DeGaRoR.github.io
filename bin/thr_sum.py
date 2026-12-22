import sys,re,os
D,LIST,RED=sys.argv[1],sys.argv[2].split(','),[x for x in sys.argv[3].split(',') if x]
def rows(f):
    out={}
    if not os.path.exists(f): return out
    cur=None
    for l in open(f):
        l=l.rstrip('\n')
        m=re.match(r'^(\S+) (PASS|FAIL|NO VERDICT|SKIPPED)',l)
        if m and not l.startswith('  '): cur=m.group(1); out[cur]={'v':l,'f':[]}
        elif l.startswith('    ') and cur: out[cur]['f'].append(l.strip())
    return out
b=rows(D+'/branch_summary.txt'); a=rows(D+'/alone_summary.txt'); m=rows(D+'/master_summary.txt')
final={}
for g in LIST:
    r=a.get(g) or b.get(g)
    final[g]=r
cnt={'PASS':0,'FAIL':0,'NO VERDICT':0,'SKIPPED':0}
for g,r in final.items():
    v=r['v'].split(' ')[1] if r else 'NO'
    v='NO VERDICT' if v=='NO' else v
    cnt[v]=cnt.get(v,0)+1
WS=len(sys.argv)>4
print(f"DONE: {cnt['PASS']} PASS, {cnt['FAIL']} FAIL, {cnt['NO VERDICT']} NO VERDICT, {cnt['SKIPPED']} SKIPPED (of {len(LIST)}) on the branch {'34c7780b5' if WS else 'f789f2718'} + build {open(D+'/build_id.txt').read().strip()}")
print("(a gate with no GATE line was run once more alone: its alone verdict counts, both shown)\n")
for g in LIST:
    r=final[g]; line=r['v'] if r else g+' NO VERDICT (no row)'
    if g in a: line+=f"   [first run: {b[g]['v'] if g in b else 'none'}]"
    print(line)
print(f"\nRED ON THE BRANCH (except {'PLANELISTS' if WS else 'CREWSKIN'}) vs plain master 8dec759d6 (committed build), by check name:")
if not RED: print("  none")
for g in RED:
    bf=set((a.get(g) or b.get(g) or {'f':[]})['f']); mr=m.get(g); mf=set(mr['f']) if mr else set()
    print(f"\n{g}: branch {(a.get(g) or b.get(g))['v'].split('|')[0].strip()} | master {mr['v'].split('|')[0].strip() if mr else 'NO ROW'}")
    for f in sorted(bf|mf):
        tag='both' if f in bf and f in mf else ('only branch' if f in bf else 'only master')
        print(f"  [{tag}] {f}")
if WS:
    print("\nPLANELISTS, both outputs whole (branch section from branch.log; master run on 8dec759d6):")
    for side in ('branch','master'):
        print(f"\n----- planelists_{side}.txt -----"); print(open(f"{D}/planelists_{side}.txt").read())
else:
    print("\nCREWSKIN --selftest: branch output in crewskin_branch.txt, master (+ the branch's two new files) in crewskin_master.txt, both whole:")
    for side in ('branch','master'):
        print(f"\n----- crewskin_{side}.txt -----"); print(open(f"{D}/crewskin_{side}.txt").read())
