#!/usr/bin/env python3
# usage: rsswall.py OUTFILE cmd args...  - runs cmd, polls the summed RSS of its whole process tree every 0.5 s,
# and writes: exit, wall seconds, peak tree RSS (sum, polled) and max single-process RSS (getrusage of the waited children).
import subprocess, sys, time, os, resource
out=sys.argv[1]; cmd=sys.argv[2:]
def tree_rss(root):
    kids={}; rss={}
    for p in os.listdir('/proc'):
        if not p.isdigit(): continue
        try:
            st=open(f'/proc/{p}/stat').read(); pp=int(st.rsplit(')',1)[1].split()[1])
            kids.setdefault(pp,[]).append(int(p))
            for l in open(f'/proc/{p}/status'):
                if l.startswith('VmRSS:'): rss[int(p)]=int(l.split()[1]); break
        except Exception: pass
    tot=0; todo=[root]
    while todo:
        q=todo.pop(); tot+=rss.get(q,0); todo+=kids.get(q,[])
    return tot
t0=time.time(); pr=subprocess.Popen(cmd); peak=0
while pr.poll() is None:
    peak=max(peak,tree_rss(pr.pid)); time.sleep(0.5)
wall=time.time()-t0; ru=resource.getrusage(resource.RUSAGE_CHILDREN)
open(out,'w').write(f"exit {pr.returncode}\nwall {wall:.1f} s\npeak tree RSS (summed, polled 0.5 s) {peak/1024:.0f} MiB\nmax single-process RSS (getrusage children) {ru.ru_maxrss/1024:.0f} MiB\n")
sys.exit(pr.returncode)
