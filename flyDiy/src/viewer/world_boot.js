// world_boot.js - THE WORLD THE BOOT COMPOSES, IN A TASK OF ITS OWN (G999, A5-LOAD, the Jolene playtest's R4)
//
// app.js made the world during its own evaluation: the premises record (the saved copy or the island's fixture),
// the town switch, the island, makeWorld - 0.6-0.8 s of Jolene inside the garage boot's longest task (the island
// loader's promote: app.js's evaluation, 1.3-2.2 s). The composition lives here, moved verbatim, as one function;
// the promote (build.js) runs it in a task of its own right before app.js's and keeps what it made on
// window.FLYDIY_WORLD_MADE, which app.js takes (and clears). Anywhere nothing ran it first (dev.html, a harness),
// app.js calls FLYDIY_WORLD_COMPOSE itself, at the same point as before.
window.FLYDIY_WORLD_COMPOSE = function () {
  'use strict';
  // THE PREMISES (G386): the shipped record (master) composes into the world at boot - since SCENERY VERSIONS never
  // the editor's saved copy (localStorage flydiy.premises.game, below) - or ?premises=<name> for a
  // fixture from tools/fixtures (a test's door; read synchronously because the world is made
  // here, during the script's own evaluation)
  // THE WIP KEY IS THE MAP'S (G434): an island's saved premises must never compose onto the analytic
  // world (nor Skarvik's edits onto the island) now that the GRAPHICS menu swaps maps
  // (G3790: the test field keeps its own, so nothing edited there composes onto the analytic world)
  const TESTFIELD = typeof window !== 'undefined' && window.FLYDIY_WORLD === 'testfield';
  const WIP_KEY = 'flydiy.premises.game' + ((typeof window !== 'undefined' && window.ISLAND_BOOT) ? '.' + window.ISLAND_BOOT.id : TESTFIELD ? '.testfield' : '');
  // SCENERY VERSIONS (ED-2; the user, 24 Oct: "the fact that the game and the player edits can diverge is problematic ... keep some
  // sort of master, so there is no confusion" - and 25 Oct: "the game always loads master. When getting into the scenery editor,
  // there is an option to load a version, and that's the only place where scenery can be loaded"). So THE GAME BOOTS MASTER: the
  // shipped record (tools/fixtures/island_<island>.json; the analytic world's premises_v1_official). The editor's working copy
  // (localStorage WIP_KEY) is never read here and never deleted (the old rev check's removeItem is gone): the scenery editor's
  // FILE > 'load a version' offers it, with master and the named versions of media/scenery/<island>/index.json (SCN.versions).
  // The test doors stay a rig's, never the player's: ?premises=<name> (a premises_v1_ fixture) and the rigs' localStorage
  // 'flydiy.premises.bootWip' = '1' (boot the seeded working copy: rollout_perf's variants, editor_perf's candidate)
  const ISL_ID = (typeof window !== 'undefined' && window.ISLAND_BOOT) ? window.ISLAND_BOOT.id : null;
  // (PICADDR, A0 27 Dec: the versions index and its records through window.FLYDIY_ADDR - an old index with new files is the dangerous one)
  const getSync = url => { try { const x = new XMLHttpRequest(); x.open('GET', url, false); x.send(); return x.status === 200 ? x.responseText : null; } catch (e) { return null; } };
  const SCN = { id: 'master', name: 'Master', island: ISL_ID, master: null,
    // the named versions (the index, read when the editor asks - never at boot) and one version's record text
    versions() { if (!ISL_ID) return []; const t = getSync((window.FLYDIY_ADDR ? window.FLYDIY_ADDR('media/scenery/' + ISL_ID + '/index.json') : 'media/scenery/' + ISL_ID + '/index.json')); try { const J = t ? JSON.parse(t) : null; return J && Array.isArray(J.versions) ? J.versions.map(v => ({ id: v.id, name: v.name || v.id, date: v.date || null, file: v.file })) : []; } catch (e) { return []; } },
    versionText(v) { return v && v.file && ISL_ID ? getSync((window.FLYDIY_ADDR ? window.FLYDIY_ADDR('media/scenery/' + ISL_ID + '/' + v.file) : 'media/scenery/' + ISL_ID + '/' + v.file)) : null; } };
  const premisesAtBoot = (() => {
    try {
      const q = new URLSearchParams(location.search).get('premises');
      if (q) { const t = getSync('tools/fixtures/premises_v1_' + q + '.json'); if (t) { Object.assign(SCN, { id: 'test:' + q, name: 'test ' + q }); return t; } }
      if (q === 'none') { Object.assign(SCN, { id: 'none', name: 'none' }); return null; }
      // G3790 (PHONE-TESTFLIGHT): THE TEST FIELD SHIPS NO PREMISES - the analytic HOME's own strip and hangar on flat
      // ground (20_world.js opts.flat); Skarvik's record is the analytic world's, not this one's
      if (TESTFIELD) { Object.assign(SCN, { id: 'testfield', name: 'Test field' }); return null; }
      // an island brings its own premises: tools/fixtures/island_<island>.json (its own prefix: GATE PREMISES composes every
      // premises_v1_* fixture on the ANALYTIC world). G401: Jolene's old field. G998: the loader fetched it with the island.
      // THE OFFICIAL PREMISES OF THE ANALYTIC WORLD (G398.3): Skarvik, shipped as a fixture and composed at every boot
      const fixture = window.ISLAND_BOOT ? (typeof window.ISLAND_BOOT.premFixture === 'string' ? window.ISLAND_BOOT.premFixture : getSync('tools/fixtures/island_' + window.ISLAND_BOOT.id + '.json'))
        : getSync('tools/fixtures/premises_v1_official.json');
      SCN.master = fixture;
      let rig = false; try { rig = localStorage.getItem('flydiy.premises.bootWip') === '1'; } catch (e) {}
      if (rig) { let t = null; try { t = localStorage.getItem(WIP_KEY); } catch (e) {} if (t) { Object.assign(SCN, { id: 'rig:wip', name: 'the seeded working copy' }); return t; } }
      return fixture;
    } catch (e) { return null; }
  })();
  if (typeof window !== 'undefined') window.FLYDIY_SCENERY = SCN;
  // THE TOWN SWITCH (G590, the 2026-09-26 playtest): Metlakatla (every `mk_` entry of the record) held the Jolene
  // taxi at 12-15 fps, so it is OFF unless the GRAPHICS 'town' row says 'all' or the URL ?town=1 - dropped at load,
  // code and data kept; the editor's autosave puts the cut back (below), so a save made with it off keeps it
  const TOWN = (() => {
    // (METLA-WRAPUP: the seaplane base stands with the town off - PREMISES_GEN.TOWN_OFF, the cook's 'default' variant's)
    const TO = typeof PREMISES_GEN !== 'undefined' && PREMISES_GEN.TOWN_OFF;
    const T = { all: false, off: TO ? TO.drop.slice() : ['mk_'], keep: TO ? TO.keep.slice() : [], cut: null, n: 0 };
    try { const q = new URLSearchParams(location.search).get('town'); const g = window.GFX && window.GFX.get ? window.GFX.get() : null;
      // G1526 (POTATO-DEEP): the row under the build budget's cap - potato / laptop / the software rung never build Metlakatla
      T.all = q !== null ? (q === '1' || q === 'all') : (window.GFX && window.GFX.townAll ? window.GFX.townAll() : !!(g && g.town === 'all'));
      if (q === 'none') { T.off = ['mk_']; T.keep = []; } } catch (e) {}
    return T;
  })();
  let premisesPlaced = (() => {
    if (TOWN.all || !premisesAtBoot || typeof PREMISES_GEN === 'undefined') return premisesAtBoot;
    try { const U = PREMISES_GEN.unwrap(premisesAtBoot), D = PREMISES_GEN.dropPlaces(U.rec, TOWN.off, TOWN.keep);
      if (!D.n) return premisesAtBoot;
      TOWN.cut = D.cut; TOWN.n = D.n;
      return PREMISES_GEN.envelope(U.name, D.rec, U.plaque, U.log); } catch (e) { return premisesAtBoot; }
  })();
  if (typeof window !== 'undefined') window.FLYDIY_TOWN = TOWN;
  // THE STAGES (G2300 STAGES, contract v1.33; 76_stages.js, 27_premises.js stageView): the buildings the career's
  // missions put up. THE SANDBOX stands every track at its max - the record's stageView(null), which is today's island
  // byte for byte (the kits and the construction looks are below the max; GATE STAGES holds it against the island
  // cook's hash). THE DEV CAREER (?career=1, CAREER-WIRE) stands its document's tracks, read here off the same key app.js
  // keeps it under (careerKey('dev')) - a first load (no document yet) is careerNew's: every track 0. The staged record is
  // what the world, the physics worker and the house worker compose (premisesPlaced below); the whole one stays for the
  // roll-out's recompose when a stage advances (app.js 'stages' trip step) and for the editor's save (stageRestore)
  const STAGE = (() => {
    const S = { tracks: null, key: 'sandbox', view: null, text: null };
    try {
      if (!premisesPlaced || typeof PREMISES_GEN === 'undefined' || !PREMISES_GEN.stageView || typeof stageKey !== 'function') return S;
      // G2740 (CAREER-ON): the player's career (the welcome's choice, FLYDIY_MODE 'career') stands ITS tracks, off its own
      // document - G3360 (CAREERS): the one welcome.js chose (FLYDIY_CAREER_ID, app.js's same reading; 'main' without one);
      // a New career has no document yet: every track at 0
      const devC = /[?&]career=1(&|$)/.test(location.search || ''), mainC = !devC && typeof window !== 'undefined' && window.FLYDIY_MODE === 'career';
      if ((devC || mainC) && typeof careerKey === 'function' && typeof stageTracksOf === 'function') {
        const pick = (v => (typeof v === 'string' && /^(main|c[0-9a-z]{1,16})$/.test(v) ? v : 'main'))(typeof window !== 'undefined' ? window.FLYDIY_CAREER_ID : null);
        let doc = null; try { doc = JSON.parse(localStorage.getItem(careerKey(devC ? 'dev' : pick)) || 'null'); } catch (e) {}
        S.tracks = stageTracksOf(doc) || stageTracksOf({ career: { tracks: {} } });
        // the stills' door (tools/stages_shot.js): ?stages=field:1,minedock:3 composes those values over the document's,
        // for this load only (nothing is written; with ?career=1 alone)
        const m = /[?&]stages=([\w:,]+)/.exec(location.search || '');
        if (m) for (const kv of m[1].split(',')) { const q = /^(\w+):(\d+)$/.exec(kv); if (q && q[1] in S.tracks) S.tracks[q[1]] = +q[2]; }
      }
      const U = PREMISES_GEN.unwrap(premisesPlaced);
      S.view = PREMISES_GEN.stageView(U.rec, S.tracks); S.key = stageKey(S.tracks); S.name = U.name; S.plaque = U.plaque; S.log = U.log;
      if (S.view.staged) S.text = PREMISES_GEN.envelope(U.name, S.view.rec, U.plaque, U.log);
    } catch (e) { console.warn('stages: the record is composed whole -', e && e.message); }
    return S;
  })();
  if (typeof window !== 'undefined') window.FLYDIY_STAGE = STAGE;
  const premisesWhole = premisesPlaced;
  premisesPlaced = STAGE.text || premisesPlaced;
  // (G1430, TOWN-COOK) the island loader fetched the raster cells of the variant IT read (build.js FLYDIY_TOWN_VARIANT, this
  // rule before GFX was in): a disagreement is a cook refused (lazy bakes), never a wrong ground - said, not hidden
  try { const v = window.FLYDIY_TOWN_VARIANT; if (v && v !== (TOWN.all ? 'town' : 'default')) console.warn('flyDiy: the loader fetched the ' + v + ' raster cells, the page composes ' + (TOWN.all ? 'town' : 'default') + ' - those cells bake lazily'); } catch (e) {}
  // THE GENERATORS ONLY SOME PLACES NAME (AS1, G909): _sport_gen.js and _marine_gen.js load on demand (build.js
  // MANIFEST.lazy) - asked for here when the placed record names a sport/ or marine/ key (Metlakatla's: the town on),
  // long before the roll-out composes the places (render_world's premises step waits for them)
  // G1190 (METLA-RETURN): both read window.HOUSE_KIT at load, and on index.html this line runs in the promote's composition
  // task, before the world pack's external tags (tools/_house_kit.js among them) are appended - asked for now they ran
  // first and threw ("Cannot destructure property 'clamp' of 'K'"). So they are asked for once HOUSE_KIT is in: at
  // once when it is (dev.html), else from the load event of the script that brings it (a script's load fires right
  // after it runs; the generators are then queued behind the pack's remaining tags, long before the roll-out)
  // (ASSETS-OCT G2909) the navaids' generator the same way: asked for when the record names a navaid/ key
  try { if (typeof premisesPlaced === 'string' && window.FLYDIY_LAZY && /"(sport|marine|navaid|utility|meteo)\//.test(premisesPlaced)) {
    const gens = () => window.FLYDIY_LAZY(['_sport_gen', '_marine_gen'].concat(/"(navaid|utility)\//.test(premisesPlaced) ? ['_navaid_gen'] : [], /"meteo\//.test(premisesPlaced) ? ['_meteo_gen'] : []));   // G3660: the meteo station
    if (window.HOUSE_KIT) gens();
    else { const kit = () => { if (!window.HOUSE_KIT) return; document.removeEventListener('load', kit, true); gens(); };
      document.addEventListener('load', kit, true); }
  } } catch (e) {}
  // AFB-0220: the glider winch as a generated prop (render_premises GEN_PROPS 'gen:winch') - its generator and weathering
  // asked for when the record places one (they carry their own load order: matlib, the gear kit and aeroweather are core)
  try { if (typeof premisesPlaced === 'string' && window.FLYDIY_LAZY && /"gen:winch"/.test(premisesPlaced)) window.FLYDIY_LAZY(['_winch_gen', '_winch_weather']); } catch (e) {}
  // THE SCENERY KIT'S PACKS (ASSETS-OCT G2904): lazy (build.js MANIFEST.lazy, every scenery_* entry, the levels last) -
  // asked for when the record holds prop objects (the user's placed models); the premises step waits for pending ones
  try { if (typeof premisesPlaced === 'string' && window.FLYDIY_LAZY && window.FLYDIY_LAZY_SRC && /"kind":\s*"prop"/.test(premisesPlaced)) {
    // (G3140-G3149: the camping kit's and the infrastructure kit's packs ride the same rule)
    const sc = Object.keys(window.FLYDIY_LAZY_SRC).filter(n => /^scenery_/.test(n) || /^camp_/.test(n) || /^infra_/.test(n));
    if (sc.length) window.FLYDIY_LAZY(sc);
  } } catch (e) {}
  // THE ISLAND (W2): the loader fetched the data world's files when ?world= named one
  // G999: the island loader's promote decoded it in a task of its own (window.ISLAND_MADE, build.js) - taken when it is
  // this boot's island, decoded here otherwise (dev.html, a harness)
  const islandAtBoot = (typeof window !== 'undefined' && window.ISLAND_BOOT && typeof ISLAND_GEN !== 'undefined')
    ? ((window.ISLAND_MADE && window.ISLAND_MADE.boot === window.ISLAND_BOOT && window.ISLAND_MADE.island) || ISLAND_GEN.makeIsland(window.ISLAND_BOOT)) : null;
  if (typeof window !== 'undefined') window.ISLAND_MADE = null;   // the decode's arrays are the world's from here
  // THE BOOT OBJECT KEEPS ONLY WHAT IS READ AFTER THE DECODE (AS1, G906): the two quadtrees' varint payloads and
  // topologies (22.2 + 9.8 MB gunzipped) are the decoded trees now (world.island.root / farRoot), and the premises
  // fixture's text is the record composed below. The grids stay: they ARE the island's (the same arrays), read by
  // the core and the viewer for the session. The physics worker fetches its own boot (sim_host.js simHostFetchBoot).
  if (islandAtBoot) { const B = window.ISLAND_BOOT; B.topo = B.payload = null; if (B.far) B.far.topo = B.far.payload = null; B.premFixture = null; }
  const world = makeWorld(0, { premises: premisesPlaced, island: islandAtBoot, flat: window.FLYDIY_WORLD === 'testfield' });
  // WS-862: the ground's ceiling over the whole world (the glare's horizon cap) worked out HERE, while the world loads, and kept
  // (20_world groundMaxWorld: the island's part once, the premises' part in each later set) - never a 70-140 ms flight frame
  try { const b = world.bounds; if (world.island && b && typeof world.groundMaxRect === 'function') world.groundMaxRect(b.x0, b.z0, b.x1, b.z1); } catch (e) {}
  // THE HOUSES' OWN THREAD (G830, src/viewer/house_worker.js): it makes this same world from the same premises text and
  // the island's own files - its ~5 s beside the garage's boot - so the town step finds it ready to generate
  try { if (window.HOUSE_WORKER && premisesPlaced && window.ISLAND_BOOT) window.HOUSE_WORKER.start({ premises: premisesPlaced, island: window.ISLAND_BOOT.id, hydro: window.ISLAND_BOOT.hydro }); } catch (e) { console.warn('house worker:', e && e.message); }
  // THE TREES THIS MAP CAN REACH (AS1, G908: trees.js treeReachOf): the composed world (the premises' ttype stamps
  // in, the town filter applied) says which species can stand; every tree fetch after this line (the garage's, the
  // roll-out's) asks for those alone. The analytic world answers null: the whole pack, as before
  try { if (typeof treeReach === 'function' && typeof treeReachOf === 'function') treeReach(treeReachOf(world)); } catch (e) { console.warn('trees: the reach', e); }
  return { WIP_KEY, SCN, premisesAtBoot, TOWN, STAGE, premisesWhole, premisesPlaced, islandAtBoot, world };
};
