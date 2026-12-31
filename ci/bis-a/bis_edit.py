#!/usr/bin/env python3
# bis_edit.py <which> <flyDiy dir>: exact-string replacements on working copies; prints each count; exit 1 (STOP) unless every count is 1
import sys, os
which, D = sys.argv[1], sys.argv[2]
E = {
 'tree-a': [('src/viewer/cover_ring.js', "try { if (/[?&]groundstore=0(?:&|$)/.test(location.search)) GSTORE.on = false; } catch (e) {}", "GSTORE.on = false;")],
 'diag': [
  ('tools/_posetol_check.js', "    T.frames++;", "    T.frames++; if (T.frames >= 144 && T.frames <= 146) { try { for (const n of names) { const s = FP(n).sim(), c = s.cgPos(); console.log('  DIAG f' + T.frames + ' ' + n + ' ' + T.phase + ' cg ' + c.map(x => x.toFixed(4)).join(',') + ' t ' + (s.t != null ? s.t.toFixed(4) : '?')); } } catch (e) { console.log('  DIAG err ' + e.message); } }"),
  ('tools/_dmg_upload_check.js', "let twins = 0, ws = 0; const names = {};", "let twins = 0, ws = 0; const names = {}, desc = {};"),
  ('tools/_dmg_upload_check.js', "const k = o.name || o.type; names[k] = (names[k] || 0) + 1; });", "const k = o.name || o.type; names[k] = (names[k] || 0) + 1; const dk = nameOf(o) + ' | mat ' + (o.material ? (o.material.name || '') + ':' + o.material.type : '-') + ' | verts ' + (o.geometry && o.geometry.attributes && o.geometry.attributes.position ? o.geometry.attributes.position.count : '?'); desc[dk] = (desc[dk] || 0) + 1; });"),
  ('tools/_dmg_upload_check.js', "return { twins, ws, names }; };", "return { twins, ws, names, desc }; };"),
  ('tools/_dmg_upload_check.js', "d.push(k + ' ' + (A.names[k] || 0) + ' -> ' + B.names[k]); return d; };", "d.push(k + ' ' + (A.names[k] || 0) + ' -> ' + B.names[k]); if (d.length && A.desc && B.desc) for (const q in B.desc) if ((B.desc[q] || 0) > (A.desc[q] || 0)) d.push('DIAG ' + q + ' ' + (A.desc[q] || 0) + ' -> ' + B.desc[q]); return d; };"),
 ]}[which]
ok = True
for f, a, b in E:
    p = os.path.join(D, f); s = open(p).read(); n = s.count(a)
    print('%s: count %d %s' % (f, n, 'OK' if n == 1 else 'NOT 1 -> STOP')); ok &= n == 1
if not ok: sys.exit(1)
for f, a, b in E:
    p = os.path.join(D, f); s = open(p).read(); open(p, 'w').write(s.replace(a, b, 1))
print('applied %d replacement(s)' % len(E))
