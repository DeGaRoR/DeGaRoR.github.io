// _specfix_tw_probe.js - GATE SPECFIX's TAIL-GUARD probe (the user, 21 Dec 2026: "Please check if the PC6 like tailwheel is selected,
// then put back on a blade, isn't there what causes leftovers?"). Run by tools/_load_build.js (FLYDIY_JOIN_PROBE) in the page
// context after the load: a sequence of garage-row changes (FLYDIY_PROBE_SEQ, JSON [{ label, set: { cageRow: value } }]), each made
// as the editor's row makes it - the cage row written through the garage's store, the editor built, the join's export merged
// (app.js BUILD_SYNC: GARAGE_SPEC.update, genSpecMerge) - and a snapshot after each: the spec and the drawn meshes (by the nearest
// named node, material, vertex count). FLYDIY_PROBE_MUT=keepOleo: THE MUTANT - the merge keeps the strut row it should drop (the
// fault TAIL-STRUT d613bef0e fixed): after every merge a twOleo the build had is written back.
const W = this, ST = W.__store, seq = JSON.parse(W.__probeEnv.SEQ || '[]');
if (!ST || typeof W.__rebuild !== 'function') return 'no store or rebuild hook';
if (W.__probeEnv.MUT === 'keepOleo') {
  const up = ST.update;
  ST.update = j => { const had = ST.get().gear && ST.get().gear.twOleo; up(j); if (had && !(ST.get().gear || {}).twOleo) up({ gear: Object.assign({}, ST.get().gear, { twOleo: had }) }); };
}
const drawn = () => { const out = []; W.__scene.traverse(o => { if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (p.visible === false) return;
  let nm = o.name; for (let q = o.parent; !nm && q; q = q.parent) nm = q.name ? q.name + '>' : '';
  const pos = o.geometry && o.geometry.attributes && o.geometry.attributes.position;
  out.push((nm || '?') + '|' + ((o.material && o.material.name) || '') + '|' + (pos ? pos.count : 0)); }); return out.sort(); };
const snaps = [{ label: 'load', spec: ST.get(), drawn: drawn() }];
for (const st of seq) {
  ST.update({ cage: Object.assign({}, ST.get().cage, st.set) });
  W.__rebuild();
  // the layers' late work (the crew layer's cabin floor, G331) drained as _cage_ui.js drains it, in the same task after the build
  { const PG = W.CAGE_PAGE; if (PG && PG.late) for (const fn of PG.late.splice(0)) try { fn(); } catch (e) {} }
  snaps.push({ label: st.label, spec: ST.get(), drawn: drawn() });
}
return snaps;
