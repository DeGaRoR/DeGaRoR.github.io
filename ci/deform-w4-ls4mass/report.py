# report.py probe_gw.json probe_master.json - the tables for summary.txt / tables.txt.
# KIND of each ledger row (the ledger's own section names, 61_gen_frame.js sec()): see KIND below.
import json, sys, re
G = json.load(open(sys.argv[1])); M = json.load(open(sys.argv[2]))
KIND = {'wings': 'wing structure', 'bracing': 'wing structure (the bracing row: on the LS4 and the Archaeopteryx the wing box\'s lower WB caps and webs, on the sailPlane its struts)', 'fuselage': 'fuselage structure', 'tail': 'tail',
        'gear': 'gear', 'cabin': 'pilot / crew (payload)', 'water': 'water ballast (payload)', 'fuel': 'fuel / battery (fuel: payload)',
        'vessel': 'fuel / battery (the tanks)', 'elec': 'fuel / battery (electrical: battery, wiring)', 'engines': 'engine + prop (not in Deform\'s list)',
        'panel': 'instruments / other', 'avionics': 'instruments / other', 'outfit': 'instruments / other (fittings)', 'furnish': 'instruments / other (furnishing)',
        'paint': 'instruments / other (paint)', 'cargo': 'instruments / other payload (cargo: payload)', 'podLoad': 'instruments / other payload (pod freight: payload)', 'waterTank': 'water ballast (the tanks, empty)', 'airbrake': 'airbrakes (wing-mounted; kept out of the wing figure)'}
def table(tag, R):
    out = []
    out.append(f"== {tag}: {R['file']} ({R['name']})")
    out.append(f"   empty (genShakedown .empty = sum of the ledger's non-payload rows) {R['empty']:.2f} kg; payload {R['payload']:.2f} kg; all-up (sum of node masses) {R['nodeSum']:.2f} kg")
    out.append(f"   wing area {R['Sw']:.3f} m2 (genShakedown Sw; the wing strips sum {R['SwStrips']:.3f}), span {R['span']} m")
    kinds = {}
    out.append("   ledger row       kg       payload  node kg (GEN_MASS_TRACE)  kind")
    for k, l in R['ledger'].items():
        kd = KIND.get(k, 'UNCLASSIFIED'); kinds.setdefault(kd.split(' (')[0], [0, 0]); kinds[kd.split(' (')[0]][1 if l['payload'] else 0] += l['mass']
        out.append(f"   {k:12s} {l['mass']:9.3f}   {str(l['payload']):7s}  {l['nodeKg']:9.3f}                 {kd}")
    out.append("   by kind (empty kg / payload kg):")
    for kd, (e, p) in kinds.items(): out.append(f"     {kd:28s} {e:8.2f} / {p:7.2f}")
    W = R['ledger'].get('wings', {}).get('mass', 0); B = R['ledger'].get('bracing', {}).get('mass', 0)
    s = R['bySec'].get('wings', {})
    out.append(f"   WING ROW {W:.3f} kg = members {s.get('mem',0):.3f} + skin (cover, {s.get('coverA',0):.2f} m2 billed) {s.get('cover',0):.3f} + point masses {s.get('pt',0):.3f}  (hooked sum {s.get('mem',0)+s.get('cover',0)+s.get('pt',0):.3f})")
    grp = {'spar caps (spanwise WF/WR/WB members)': 0, 'webs / chordwise (WF-WR, WF-WB, ...)': 0, 'root fittings / carry-through (wing node to a fuselage node)': 0, 'other members': 0, 'ribs (point masses, ribM)': 0, 'other point masses': 0}
    for c, v in s.get('wing', {}).items():
        if 'spar caps' in c: grp['spar caps (spanwise WF/WR/WB members)'] += v
        elif c.startswith('chordwise'): grp['webs / chordwise (WF-WR, WF-WB, ...)'] += v
        elif c.startswith('other member') and re.search(r'\bS\d', c): grp['root fittings / carry-through (wing node to a fuselage node)'] += v
        elif c.startswith('other member') or c.startswith('strut'): grp['other members'] += v
        elif c.startswith('point'):
            at = c.split('@')[-1]; line = R.get('ptLines', {}).get(at, '')
            grp['ribs (point masses, ribM)' if 'ribM' in line else 'other point masses'] += v
    for g, v in grp.items(): out.append(f"     {g:62s} {v:8.3f} kg  ({100*v/W if W else 0:5.1f} % of the row)")
    out.append(f"     skin (cover)                                                   {s.get('cover',0):8.3f} kg  ({100*s.get('cover',0)/W if W else 0:5.1f} % of the row)")
    out.append("     every member / point line: " + json.dumps({k: round(v, 3) for k, v in sorted(s.get('wing', {}).items())}))
    out.append(f"   wing structure {W:.2f} kg = {100*W/R['empty']:.1f} % of empty, {W/R['Sw']:.2f} kg/m2" + (f"; with the bracing row ({B:.2f} kg) {W+B:.2f} kg = {100*(W+B)/R['empty']:.1f} %, {(W+B)/R['Sw']:.2f} kg/m2" if B else ''))
    other = [k for k in R['ledger'] if k not in KIND]
    if other: out.append('   UNCLASSIFIED rows: ' + ', '.join(other))
    return out, W, B
lines = []
res = {}
for tag, R in [('LS4 on 47471222e (claude/gliders-wip)', G['builds/candidates/ls4_2026-11.json']), ('LS4 on master 8dec759d6', M['builds/candidates/ls4_2026-11.json']),
               ('sailPlane on master', M['builds/candidates/sailPlane.json']), ('Archaeopteryx on master', M['builds/archaeopteryx_2026-11-10.json'])]:
    o, W, B = table(tag, R); lines += o + ['']; res[tag] = (R, W, B)
print('\n'.join(lines))
json.dump({k: {'empty': v[0]['empty'], 'W': v[1], 'B': v[2], 'Sw': v[0]['Sw'], 'span': v[0]['span'], 'meta': v[0]['spec']['meta']} for k, v in res.items()}, open('/tmp/claude-0/s/516317770612/scratchpad/lm/res.json', 'w'), indent=1)
