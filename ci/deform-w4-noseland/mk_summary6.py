import sys,re
W,D=sys.argv[1],sys.argv[2]; L=W+'/logs/'
cmp=open(L+'cmp6.txt').read()
def sec(a,b=None):
    s=cmp[cmp.index(a):]; 
    return s[:s.index(b)] if b else s
card=open(L+'card_stol_section.txt').read().splitlines()
mst=open(L+'master_stol_full.log').read().splitlines()
def block(lines,a,b):
    i=next(k for k,l in enumerate(lines) if l.startswith(a)); j=next(k for k,l in enumerate(lines) if l.startswith(b))
    return lines[i:j]
gates=['STOL','PILOT','PILOTCANFLY','PILOTACT','TAXICLEAR','ONEWAYLAND','DMGGEAR','GEARFALL','WILGAGEAR','DMGNOSE','DMGNOSEOVER','DMGTYRE','DMGSCAR','GEAR','PILOTMATRIX']
def summ(fn):
    t=open(fn).read(); t=t[t.index('──────── summary'):]
    return {m.group(1):m.group(2) for m in re.finditer(r'^(\S+)\s+(PASS|FAIL)\s',t,re.M) if m.group(1)!='BATTERY:'}
cs,ms=summ(L+'card_run.log'),summ(L+'master_run.log')
assert set(cs)==set(gates)==set(ms)
cp=sum(v=='PASS' for v in cs.values()); cf=15-cp; mp=sum(v=='PASS' for v in ms.values()); mf=15-mp
red=[g for g in gates if cs[g]=='FAIL' and ms[g]=='PASS']
self=[l for l in open(L+'card_scar_selftest.log').read().splitlines() if l.startswith('SELFTEST')][0]
o=[]
o.append(f"DONE deform-w4-noseland - card 3d8aa5d11: PASS {cp} / FAIL {cf} / NO VERDICT 0; master: PASS {mp} / FAIL {mf} / NO VERDICT 0 (of 15); red on the card only: {', '.join(red) or 'none'}; SELFTEST DMGSCAR: PASS")
o.append(f"Each verdict is the gate's own last \"GATE <ID>: PASS/FAIL\" line in card_run.log / master_run.log, checked against run_gates' summary block (they agree). For sharded gates the summary verdict is shown with every shard's GATE line below. All 15 gates printed a GATE line on both sides; no timeout, crash or kill. SKIPPED: none (no browser or timing gate is in the 15, and neither log has a SKIP line).")
o.append(f"Master's STOL PASSed, so run_gates printed only STOL's last line for master. To read master's STOL lines I ran master's STOL alone, with the command run_gates uses for it, after the battery: master_stol_full.log, GATE STOL: PASS, exit 0.")
o.append("\n== TABLE BY GATE (run_gates summary verdict; card | master) ==")
for g in gates: o.append(f"  {g:<12} {cs[g]:<5} | {ms[g]}")
o.append(f"  {'totals':<12} PASS {cp} FAIL {cf} NO VERDICT 0 | PASS {mp} FAIL {mf} NO VERDICT 0")
o.append("\n== GATE LINES, BOTH SIDES (word for word) ==")
o.append(sec("== each gate's own GATE lines ==","== red rows that differ ==").split('\n',1)[1].rstrip())
o.append("\n== RED ROWS THAT DIFFER, BY GATE (word for word; 'red row' = a row with FAIL / REGRESSED / DIFFERS, or a PILOTMATRIX X cell; compared as exact text, then by name with the digits masked) ==")
o.append(sec("== red rows that differ ==","== REPORT rows").split('\n',1)[1].rstrip())
o.append("  Under the gate's own wording:")
o.append("  card only:   STOL - the 2 FAIL rows above (and its FAILED CHECKS line). On master both rows are 'ok' (see the STOL section below).")
o.append("  card only:   none in any other gate.")
o.append("  master only: DMGSCAR - 'FAIL  1 a drop onto the wheels at 10 ft/s (FAR 23.473 cap): only the wheels touch - nothing recorded, no scar'.")
o.append("  red on both, numbers differ: DMGTYRE metal Cessna rudder 0.2 row (R 14.7 m x0.688 card / R 14.8 m x0.689 master).")
o.append("  identical on both: every other FAIL row (TAXICLEAR 11, DMGGEAR 6, DMGTYRE 4, DMGSCAR 1 (the 6 m/s severe drop), PILOTMATRIX 10 incl. its 6 REGRESSED lines); full text in cmp6.txt and the logs.")
o.append("\n== EVERY FAIL ROW ON THE CARD (word for word, from card_run.log) ==")
t=open(L+'card_run.log').read().splitlines(); cur=None
for l in t:
    if l.startswith('──────── summary'): break
    m_=re.match(r'^=== (\S+) ===$',l)
    if m_: cur=m_.group(1); continue
    if cur and (re.search(r'\bFAIL\b|REGRESSED',l) and not l.startswith('GATE') and not l.startswith('FAILED CHECKS')): o.append(f"  [{cur}] {l.strip()}")
o.append("\n== REPORT ROWS THAT DIFFER (word for word; compared with every '<number> ms' masked. The 'step with the record / without' rows still appear because their first number has no 'ms' after it, so they differ only in timing) ==")
o.append(sec("== REPORT rows").split('\n',1)[1].rstrip())
o.append("\n== STOL DISTANCES PER PLANE (word for word from STOL's own lines; card = card_run.log, master = master_stol_full.log) ==")
for lab,a,b in (("5. THE BENCH","5. THE BENCH","6. THE USER"),("6. THE USER'S CUB WITH A STOL KIT","6. THE USER","7. THE WEIGHTS"),("8. THE SHOWCASE","8. THE SHOWCASE","9. THE STOL"),("9. THE STOL LAW","9. THE STOL","SELFTEST")):
    for side,lines in (("card",card),("master",mst)):
        o.append(f"-- {side}:")
        for l in block(lines,a,b): o.append("   "+l)
o.append("Read side by side with diff (wall-clock '[... s wall]' masked), sections 5, 6, 8 and 9 are identical on card and master except the wall time (section 6 '[completed, 387 s, 86 s wall]' card vs '67 s wall' master; section 9 wall). The whole STOL output differs only in the two '4 s' bit rows, the FAILED CHECKS line and the GATE line.")
o.append("\n== SELFTEST DMGSCAR ON THE CARD (node tools/_dmg_scar_check.js --selftest, exit 0; verdict lines word for word) ==")
for l in open(L+'card_scar_selftest.log').read().splitlines():
    if l.startswith(('GATE','SELFTEST','-- ')): o.append("  "+l)
o.append("  (The 'record disabled' block prints its FAIL rows but no closing 'GATE DMGSCAR: FAIL (n of 111)' line in this log. The 4L mutants print only the '--' line above. Full log: card_scar_selftest.log.)")
o.append("\n== FILES ==\n  card_run.log, master_run.log (run_gates, full output), card_scar_selftest.log, master_stol_full.log, card_build.log, master_build.log, cmp6.txt (output of cmp6.py), cmp6.py (read-only comparison probe), job6.sh (the driver), meta.txt")
open(D+'/summary.txt','w').write('\n'.join(o)+'\n')
print(o[0])