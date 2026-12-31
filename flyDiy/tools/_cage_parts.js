// CAGE PARTS (G76) — THE DECLARED ASSEMBLY OF THE AEROPLANE.
//
// ROADMAP P8 §4 asks for "a part tree + inspector [that] replaces the flat
// slider tree". This file is the declaration that tree is made of, and it is
// deliberately NOT in the UI: the design handoff's first open question says the
// param -> part mapping "should live beside the spec, not in the UI", because
// four different things read it and none of them is a panel:
//
//   the TREE          which rows exist, nested by parent anchor
//   the INSPECTOR     which rows a part owns, in which groups, in which order
//   the VIEW          which mesh sections are that part (tint, raycast — G79)
//   the BADGES        which rows count toward a part's "changed" dot (P8 §6)
//
// It is a DECLARATION, not a derivation. The panel's own group names (`1 ·
// global`, `3 · nose`, `4b · aft cabin`, `don't touch`, `polycount`) are a
// numbering that grew with the benches; the assembly below is what the
// aeroplane actually is. Where the two disagree the assembly wins, and the
// numbering disappears with the accordion.
//
// GATE PARTS (tools/_parts_check.js) is what keeps it honest: every parameter
// the panel renders lands in exactly one part, every section a real build emits
// is claimed by exactly one part, and every `when` below actually discriminates
// on some buildable aeroplane. A row added to a layer and forgotten here is a
// FAILING GATE, not a slider that quietly went missing from the editor.
//
// ---------------------------------------------------------------------------
// THE ROW FORMAT
//
//   key       stable id. The selection key, the localStorage value, and what
//             `parent` points at. Never renamed once a build has been saved
//             against it (nothing in a save file names a part yet, but the
//             selection restore does).
//   name      what the tree shows. `count(P)` may suffix it — "Passenger bay ×2".
//   parent    null for an ASSEMBLY (the tree's uppercase headings); otherwise
//             the key of the assembly or part this hangs under.
//   when(P)   existence. The discriminators are the ones the panel already
//             carries — mirror, paxCount, boomStyle, taperOn, wingOn, gearOn,
//             s1On/s2On, finOn, stOn, cowlOn, engOn, crewOn — so a part appears
//             and disappears exactly as its rows do today.
//   gate      THE WAY BACK. Which of the part's OWN rows is the switch its
//             `when` reads — the one row that must survive the part being
//             switched off (the user, 2026-09-03: "when unselecting fitted, in
//             this case on the fin, all references to it disappear, and there's
//             no way to get it back... they can simply collapse to the
//             checkbox, but they should remain available").
//
//             It is needed for exactly one shape of `when`: a part gated on a
//             switch THE PART ITSELF CLAIMS. Turn `finOn` off and the fin
//             stopped existing, which took its own `finOn` row off the panel
//             with it — a one-way door, saved into the build and reopenable
//             only from a console. Where the switch is claimed by a part that
//             is always there (`wingOn`, `gearOn`, `crewOn` and `mirror` are
//             `Design & construction`'s rows) nothing is needed and nothing is
//             declared: the way back never left the tree.
//
//             The editor keeps a gated-off part in the tree, dimmed, showing
//             this row and nothing else. GATE PARTS derives which parts NEED a
//             gate rather than trusting the list — see its REACHABLE check —
//             so a new self-gated part cannot be added without one.
//   place     THE COMMON TRUNK (P8 §5's placement strip, widened 2026-09-03 —
//             the user: "identify the common trunk in all the controls and
//             group them appropriately"). The slots, each a param key this
//             part already owns (`type` and `count` may be lists), any absent:
//
//               on            the switch that fits the part      -> `fitted`
//               type, count   the discrete choices that drive the rest, then
//                             how many                           -> `type`
//               fore, out, up fore / aft · in / out · up / down  -> `position`
//               len, wide, high  length · width · height          -> `size`
//               at            the anchor the part is placed against — the
//                             position heading's right-hand meta
//
//             They are shown FIRST, in that order, one quiet heading each, and
//             taken out of the groups below so nothing renders twice. The rows
//             keep their OWN labels — the trunk gives them a consistent heading
//             and order, and a row that IS a fore/aft or a height was relabelled
//             in its layer file to say so ("fore / aft", "up / down",
//             "in / out", "length", "width", "height", the domain word in
//             brackets) — renaming a row in one context and not another is how
//             a glossary rots, so the label lives in one place still.
//   groups    [[name, [param keys…]], …] — the inspector's quiet headings, in
//             order. A key listed here is claimed by this part; the same key
//             may appear TWICE in the panel (the engine page renders `eng_rpm`
//             under both `electric` and `engine geometry`) and both rows follow
//             the one part that claims the key.
//   sections  the mesh material names this part owns. The ~24 names real builds
//             emit are the key set the material system already uses (G67), so
//             the tree and AEROSKIN are two views of one part model.
//   zone      which BODY ZONE of the covering this part is (the user: "the
//             fuselage divides into nose, the pilot cabin, the passenger bays,
//             the boom ... these parts would need to highlight accordingly").
//             The fuselage skin is ONE material end to end — one finish, one
//             livery — so it is claimed once, by the Fuselage assembly, and
//             the sections under it claim STATIONS instead. The station table
//             is `cageBodyZones` in tools/_cage_gen.js and the keys here are
//             its keys; a hit on a ZONED section (below) resolves through
//             this, and the highlight draws that zone's faces only.
//   layer     which THREE group holds this part's geometry: the cage's own
//             mesh, or one of the disjoint layers. G79's raycast resolves a hit
//             to a part through this plus `sections`.
//   panel     A PART THAT IS NOT A SET OF SLIDERS (2026-09-05). Names a global
//             (`window[panel].panel()`) that owns its column whole and hands
//             back one element — the shape refplane.js already has for its
//             root. For a part whose controls are a LIST rather than a fixed
//             set of parameters, which is what a tank is: you add one, you
//             remove one, and each carries its own rows. Such a part claims no
//             parameter and no section, so every coverage rule GATE PARTS
//             holds is about the rows that ARE parameters and stays exactly as
//             it was.
//   order     (G2760) the column's head, in the order given: trunk slots by
//             name ('fitted', 'type', 'position', 'size') and the part's own
//             groups as 'g:<name>'. Whatever it does not name follows in the
//             usual order. Absent = the trunk, then the groups.
//   rename    (G2760) a trunk heading's own words for this part — the fin's
//             trunk 'size' holds two outline POINTS, not the fin's size.
//   up        (WS-021) where a click on the part ALREADY selected steps to, when not its tree parent: a part that
//             covers another (the cowl over the engine) steps to the covered one, which then steps out as usual
//   hidden    (G2760) a part the editor keeps out of the tree and out of
//             the root's column (dev tools); its rows stay claimed.
//   layerHome (G2760) the part a click on an unnamed mesh of its layer
//             lands on, assembly or not (editor.js layerDefault).
//   a group's third field: EXPERT (shown with expert rows on) or HIDDEN
//             (never drawn; the value is carried and saved as ever).
// ---------------------------------------------------------------------------
'use strict';
(function () {

// EXPERT rows, declared per GROUP rather than per row: the `don't touch` folder
// was a name that begged to be ignored, and P1 §2 replaced it with one global
// switch. The groups named here are the frozen constants — they exist and are
// inspectable, but they are not what building an aeroplane is about.
const EXPERT = 'expert';
// HIDDEN rows (G2760, the user's slider review): claimed, carried, saved and
// loaded like any other — a build that holds one keeps its value — but never
// drawn, not even with expert rows on. For a choice the user has RULED
// ("get rid of volume and root loops (always guard pair)"): the row stays a
// parameter so nothing that reads it changes, and stops being a question.
const HIDDEN = 'hidden';

// THE DECLARED FITTINGS, read from GEN_ACCESS itself. `_cage_access.js`
// generates two nudge rows per key; this claims exactly those, from the same
// list, so the two can never drift. Node-side the core is loaded by the gate
// before this file; in the page it is on window. Empty is safe — the group
// simply carries nothing and GATE PARTS' own coverage rule stays true.
const ACC_FIT_KEYS = (function () {
  const T = (typeof GEN_ACCESS !== 'undefined') ? GEN_ACCESS
          : (typeof window !== 'undefined' ? window.GEN_ACCESS : null);
  return T ? Object.keys(T) : [];
})();

// COMMS-SECTION (8 Nov; the user via A0: the aerials "should probably go to COMMUNICATIONS ... prepare for that, for a
// coherent set"): the aerial rows, read off GEN_COMMS (60_gen_spec.js: each radio and the GEN_ACCESS row that is its
// aerial), and the skin beacon (a light) leave Fittings for Communications and Lights. Their keys are unchanged.
const COMMS_SET = (function () {
  const C = (typeof GEN_COMMS !== 'undefined') ? GEN_COMMS : (typeof window !== 'undefined' ? window.GEN_COMMS : null);
  return (C || []).filter(r => r.aerial && !r.later && ACC_FIT_KEYS.includes(r.aerial));
})();
const COMMS_AERIALS = COMMS_SET.map(r => r.aerial);
const ACC_LIGHT_KEYS = ACC_FIT_KEYS.filter(k => k === 'beacon');
const ACC_HOME_KEYS = ACC_FIT_KEYS.filter(k => !COMMS_AERIALS.includes(k) && !ACC_LIGHT_KEYS.includes(k));
const accHand = keys => keys.filter(k => !(typeof GEN_ACCESS !== 'undefined' && GEN_ACCESS[k] && GEN_ACCESS[k].on === 'cowl'))
  .reduce((a2, k) => a2.concat(['acc_' + k + '_z', 'acc_' + k + '_h', 'acc_' + k + '_x']), []);   // (_x: WS-231's "across" row)
const accFine = keys => keys.reduce((a2, k) => a2.concat(['acc_' + k + '_sL', 'acc_' + k + '_lv']), []);

const CAGE_PARTS = [

  // =========================================================================
  // THE ROOT. Selecting it shows EVERY row — the user's own requirement:
  // "we should still have a top layer where everything is visible". The tree
  // narrows the panel; it must never be the only way to see the whole set.
  // =========================================================================
  { key: 'craft', name: 'My Plane', parent: null, root: true },

  // =========================================================================
  // DESIGN & CONSTRUCTION — the discriminators, first under the aeroplane
  // (UI-MODEL section 2.4; ROADMAP P8 section 3's "configure THEN shape",
  // preserved by ORDER rather than enforced by a mode).
  //
  // These rows decide WHAT THE AEROPLANE IS before any of it is shaped: what
  // it is made of, whether it has a boom or a tail cone, a pod or a cabin,
  // where the wing sits and whether it is braced, and which of the big
  // assemblies exist at all. Every one of them was filed under a PART of the
  // aeroplane while deciding something about ALL of it — `intCons` under
  // `Fuselage -> Structure & skin` is the case the user could not find twice
  // ("where is the conception slider?", then "the construction material and
  // type should definitely be in structure, and not in finish").
  //
  // IT IS AN ASSEMBLY WITH NO PARTS UNDER IT, deliberately: it is a top-level
  // row that carries its OWN rows, which is what makes it a peer of Fuselage
  // rather than a heading over one. GATE PARTS' "assembly with no parts under
  // it" rule was widened for exactly this, and only this — an assembly with
  // neither children nor groups is still a part that forgot to say so.
  //
  // NOT HERE, and it is a judgement worth stating: `engPreset`. UI-MODEL lists
  // "powertrain" among the discriminators, but choosing a Rotax 912 does not
  // decide which parts EXIST — it names a model, and a builder looks for it
  // under Engine. The two DERIVED selectors (the nose configuration and the
  // seating starter) DO belong here and are re-pointed in editor.js's DERIVED
  // map, because they write several raw params at once and that is precisely
  // what a discriminator is.
  //
  // REVISED, deliberately (NEW-AIRCRAFT §5.6, 2026-08-31): the DESIGN TILES
  // (tools/_cage_design.js, rendered by design_flow.js when this part is
  // selected) DO offer the engine model — as level 2 under the powertrain
  // FAMILY, "preset (applies once)", filtered by family. That is a second
  // RENDERING of the same engPreset row, not a second home: the slider above
  // keeps its claim here-not-here unchanged, and the paragraph above stays
  // true of the ROWS view it was written about.
  // =========================================================================
  { key: 'design', name: 'Design & construction', parent: null, layer: 'cage',
    groups: [
      ['construction', ['intCons']],
      ['configuration', ['boomStyle', 'mirror', 'canopy', 'canClear', 'certCat']],
      ['wing', ['wgPos', 'wgBrace', 'w2On']],
      ['what it has', ['wingOn', 'gearOn', 'crewOn']],
    ] },


  // =========================================================================
  // FUSELAGE — the cage itself, AND THE THINGS THAT RUN THE WHOLE LENGTH OF
  // IT. The covering (`body`) and the three longerons (`waistband`,
  // `ceilingLoop`, `floorLoop`) are one material each from the firewall to
  // the tail, so the assembly owns them and a CLICK on any of them asks which
  // BAY it struck (CAGE_ZONE_PICK below) — the material answer, "the whole
  // aeroplane", is no answer at all.
  //
  // `Rings & longerons` USED TO SIT UNDER HERE and owned the three rails (the
  // user: "the whole rings and longerons cause an issue. I don't think they
  // should be directly selectable. The longerons should be part of either the
  // cabin, or the passenger bay, or the nose, or the boom towards the tail...
  // The rings are accessed through the part selection menu, under fuselage").
  // It is dissolved: the rails and the WHOLE-SHELL rows are the Fuselage's own
  // — which is what "under fuselage" means, and what selecting the assembly
  // now shows — and the per-STATION ring offsets went to the bays whose rings
  // they move. What was left over was an assembly's rows wearing a part's
  // name.
  //
  // WHAT DID NOT MOVE, and it is a limit worth stating rather than papering
  // over: `waistY`, `bandH`, `ceilInset` and `ringPullIn` are ONE VALUE EACH
  // for the whole aeroplane — there is one waist line, not four — so they
  // cannot be filed under a bay without inventing per-station longeron
  // parameters, which is a change to the cage and not to this table.
  // =========================================================================
  // THE FRAMES (T2.1, 2026-09-21, the user: "for every pillar we should be
  // able to independently set the top height, the bottom height, the waist
  // height, and the top width, the bottom width and the waist width, and
  // finally the top aft/fore, the bottom aft/fore and the waist aft/fore
  // ... under the fuselage section, very high, very clear"). The fuselage's
  // transverse rings ARE this assembly's shape, so the assembly owns them
  // — nose to tail, one group per frame, ahead of everything else — and
  // a row hover lights the frame's band in the view (editor.js, the
  // frameZones the build publishes). The reference section (roofY, keelY,
  // waistY, halfW, roofHalfW) moved here from the cabin: it is what every
  // frame FOLLOWS, not the cabin's own. The boom's aft roof/keel and the
  // tail cone's section rows came here too — they were those frames' rows
  // already, filed under their bays.
  // G1321 (2026-10-03, the user: "map these sections to their respective
  // parts in the editor's tree"): each frame's group now sits under the part
  // it shapes — nose frame -> Nose, windscreen / door-post / cabin frames -> Cabin
  // (G1321.2: the windscreen frame back from Windscreen, the user's call), passenger -> Passenger bay, boom -> Boom, tail -> Tail cone. The
  // reference section stays here (every frame follows it), and selecting
  // Fuselage still shows every frame, part by part (an assembly shows its
  // children's rows).
  // THE FRAMES, BASIC AND EXPERT (G2760, the user's pick of 12 Oct on the
  // FRAMES proposal, option 2 + the bottom height — D:/Dev/flydiy-notes/
  // FRAMES-PROPOSAL-2026-10.md; the user: "My frame thing is too complex. I
  // think we need it, but in advanced controls. What I was really missing
  // was a way to control the height of the different sections, so I could
  // smooth out the top line from fore to aft ... The bottom and top
  // roundness are important parameters that should be at the top of the
  // fuselage section"). Every frame shows THREE basic rows — its top
  // height, its waist half-width, its bottom height — and the rest of it
  // (waist height, top/bottom widths, the fore/aft offsets, the passenger
  // run's profile) is the frame's EXPERT 'detail' group under the same part.
  // The Cabin shows its two frames, windscreen and cabin; the door-post
  // frame stays expert whole. Keys, values and the hover band untouched:
  // a saved build is the same build.
  { key: 'fuselage', name: 'Fuselage', parent: null, layer: 'cage',
    sections: ['body', 'ceilingLoop', 'floorLoop', 'waistband'],
    place: { at: 'the whole shell' },          // (waistY sits in the reference section since T2.2)
    order: ['g:roundness'],
    groups: [
      ['reference section', ['roofY', 'keelY', 'waistY', 'halfW', 'roofHalfW']],
      // (the frames' own rows — nose, windscreen, door-post, cabin,
      // passenger, boom, tail — sit with the part each frame shapes since
      // G1321; selecting Fuselage still shows them all, part by part)
      ['longerons', ['bandH', 'crSill', 'crKeel', 'crCeil', 'ceilInset',
                     'ringPullIn']],
      // G3510: the round body (the aero nose's full rings) is the whole
      // shell's choice, beside the roundness it is shaped by
      ['roundness', ['topRound', 'botRound', 'aeroNose']],
      // the hanging nacelle (the Archaeopteryx study's stage 3): the cabin hung on one mast from the wing
      ['hanging nacelle', ['hangOn', 'hangAt', 'hangLen', 'hangKeels']],
      // HULL-B1: the boat hull's own rows (the shared ones are the frames above)
      ['boat hull', ['hullOn', 'hullBeta', 'hullBetaBow', 'hullBetaA', 'hullSteps', 'hullStepZ', 'hullHs',
                     'hullFlute', 'hullFluteN', 'hullFluteAt', 'hullFluteBow', 'hullFluteAft', 'hullStrakes', 'hullStrakeW', 'hullStrakeLen', 'hullRocker', 'hullSkirt',
                     'hullStep2Z', 'hullHs2', 'hullTips', 'hullTipAt', 'hullTipPlane', 'hullTipLen', 'hullTipKg', 'hullTipY', 'hullAftDeg', 'hullNoseBase', 'hullTubLen', 'hullTubRise', 'hullTubEnd', 'hullTubH', 'hullSpon', 'hullSponX', 'hullSponW', 'hullSponKg', 'hullSponY', 'hullSponC', 'hullSponK', 'hullSponT', 'hullSponTaper', 'hullSponDih']],
      ['section angles', ['topAngCeil', 'topAngRoof'], EXPERT],
      ['creases', ['crPillar', 'crBand', 'crCap', 'crFrame'], EXPERT],
      ['compensation', ['topComp'], EXPERT],
    ] },

  { key: 'nose', name: 'Nose · deck', parent: 'fuselage', layer: 'cage',
    sections: ['pillarFront'],
    zone: 'nose',
    // G2770 (the user's slider review: "for the nose, the length parameter
    // needs to be promoted out of frame and put back into the size. The main
    // option is nose front; either firewall or aerodynamic. this should
    // definitely be one of the main options"): noseLen is the trunk's length,
    // noseFinish its type (a tile, _cage_design.js `noseFrontT`). The engine
    // mount tiles already write it with the mount (a pusher or a wing engine
    // fairs the nose, a nose engine puts the firewall back).
    place: { type: 'noseFinish', up: 'noseDroop', len: 'noseLen',
             wide: 'noseW', high: 'noseH', at: 'forward of the windscreen' },
    groups: [
      // (noseLen is the nose FRAME's deck fore/aft since T2.1)
      // G1321 (the user: "map these sections to their respective parts in
      // the editor's tree"): the frame this part shapes, moved from Fuselage
      // (the nose frame has no waist: its width is the deck's half-width)
      ['nose frame', ['frNoseTopY', 'frNoseTopW', 'frNoseBotY', 'noseLen', 'noseDeck']],
      ['nose frame, detail', ['frNoseBotW', 'frNoseBotZ'], EXPERT],
      ['shape', ['noseW', 'noseH', 'noseDroop', 'noseCrown', 'noseTopRound', 'noseBotRound', 'noseKeelSq',
                 'crSillNose', 'wsBaseLift']],   // (QOL 1, 2 Dec: the roundness, then the corners, then the windscreen's base)
      ['tip', ['noseTip', 'noseTipV', 'crNoseCap', 'crFrontCap']],
      // WHAT THE FRONT IS (2026-09-11, the user: the aero-nose choice
      // "should be associated to the nose section"). `noseFinish` was reached
      // by one derived selector under the ENGINE group and by nothing else;
      // it is the nose's own row now, beside the loft that closes it.
      // THE CAGE'S OWN NOSE CAP (S.config.cowl in _cage_gen.js): how many loops
      // the loft closes with, how it eases and bulges. It exists whether or not
      // the cowl LAYER is fitted, and it lofts THIS part. Filed under Cowl until
      // 2026-09-03, it was the strangest row in the audit: a cage shape control
      // sitting in a layer that can be switched off.
      ['front', ['noseFinish', 'cowlLoops', 'cowlEase', 'cowlEaseBot', 'cowlBulge', 'noseDome']],
      // (WS-006: the round body's front rows are the Front section's own part since 22 Dec, below)
      // THE COWL LOOPS' OWN WIDTHS (the nose ring pair's deck lift and bottom
      // became the nose FRAME's rows, T2.1; the loops are not frames)
      ['cowl loops', ['ringCowl1W', 'ringCowl2W']],
      // T2.3 (134): the nose joint band (the nose frame's band) can be hidden
      ['joint', ['noseJointOn']],
      ['pillar', ['pfW'], EXPERT],
    ] },

  // WS-006 (the user's register: "on cut/open fuselages such as the Tiger Moth, the front section is distinct from the
  // nose. Make it selectable like the nose"): THE ROUND BODY'S FRONT SECTION, its own part - the cockpit ring forward to
  // the face (cageBodyZones 'front'). It had no zone (the round body has no windscreen fold, so no nose zone either): a
  // click on the Tiger Moth's forward decking selected the Cabin, and its rows sat in the Nose's column under a sub-head.
  // The rows are the ones G19 / G3510 wrote (the forward section's length, the cone's length, its tip width and height,
  // the droop, the bottom roundness), moved here whole: keys and values untouched, a saved build is the same build.
  // Shown on a round body only (aeroNose, the Fuselage's roundness row)
  { key: 'front', name: 'Front section', parent: 'fuselage', layer: 'cage',
    when: P => +P.aeroNose > 0,
    sections: [],
    zone: 'front',
    place: { len: 'aeroWsLen', at: 'forward of the cockpit' },
    groups: [
      ['round body front', ['aeroWsLen', 'aeroLen', 'aeroTipW', 'aeroTipH', 'aeroDroop', 'aeroRound']],
    ] },

  { key: 'cabin', name: 'Cabin', parent: 'fuselage', layer: 'cage',
    sections: ['pillarCabin'],
    zone: 'cabin',
    place: { len: 'pilotLen', at: 'aft of the windscreen' },
    groups: [
      // (halfW / roofHalfW / roofY / keelY = the frames' REFERENCE SECTION
      // since T2.1; the cabin pillar pair is the CABIN FRAME there)
      // WS-010 (the user's register, 27 Nov: "floor height appears in several places ... only the Controls slider appears
      // to work. Consolidate to one authoritative control in Cabin"): the cabin FLOOR's height (floorUp, the one that
      // lifts the sills, the boards, the seats and the people) lives here; the boards' fine trim over the sill with it
      // (expert); `floorY` was never the floor - it is the cabin section's bottom corner (the ring's chine), now named so
      ['dimensions', ['pilotLen', 'floorUp']],
      ['floor, detail', ['floorLift'], EXPERT],
      // G1321 (the user: "map these sections to their respective parts in
      // the editor's tree"): the frames this part shapes, moved from Fuselage
      // G1321.2 (the user, 2026-10-03, reversing G1321.1: "the windshield frame
      // should sit under cabin, not windshield"): the cabin's front ring - wsRun /
      // wsTopOff its waist / top fore-aft since T2.1 - first, nose to tail; it
      // stays reachable on a glazeOn=0 build (an open cockpit still has the ring)
      // (wsRun stays basic: it is the screen's own rake, not an offset)
      ['windscreen frame', ['frWinTopY', 'frWinWaistW', 'frWinBotY', 'wsRun']],
      ['windscreen frame, detail', ['frWinWaistY', 'frWinTopW', 'frWinBotW',
                                    'wsTopOff', 'frWinBotZ'], EXPERT],
      ['door-post frame', ['frPostTopY', 'frPostWaistY', 'frPostBotY',
                           'frPostTopW', 'frPostWaistW', 'frPostBotW',
                           'frPostTopZ', 'frPostWaistZ', 'frPostBotZ'], EXPERT],
      ['cabin frame', ['frCabTopY', 'frCabWaistW', 'frCabBotY', 'floorY']],
      ['cabin frame, detail', ['frCabWaistY', 'frCabTopW', 'frCabBotW',
                               'frCabTopZ', 'frCabWaistZ', 'frCabBotZ'], EXPERT],
      // mirror + canopy -> `design`: they decide whether there IS a pod and
      // what kind, which is a configuration question. What is left here is
      // the SHAPE of the one you chose.
      // (the bubble's rows are the WINDSCREEN's since 2026-09-04 — the user:
      // "the bubble sliders should be part of the windshield selection")
      // (the window ring and cabin pillar offsets, and the cabin pillar's
      // lean, are the door-post and cabin FRAMES' rows under Fuselage, T2.1)
      ['pillars', ['pillarW', 'cabPillarW', 'pillarFollow'], EXPERT],
      // G3511: THE PILOT'S SECTION OPEN AT THE TOP, and the rows every
      // opening shares (the coaming is the window joints' strip, the screens
      // are glazing: their sections stay those parts')
      ['opening', ['cpOpen', 'openCut', 'openFore', 'openAft', 'openRim',
                   'openScreen', 'openScreenH', 'openScreenRake', 'openScreenW', 'openScreenRound']],
    ] },

  // the section leaves the design draws under Cabin. Each is a real material
  // group in the mesh, which is what makes them clickable in the view.
  // THE GLAZING (2026-09-04, the user: "cabin -> glazing -> almost all the
  // options but pilot door"): one switch, the glass parts under it
  { key: 'glazing', name: 'Glazing', parent: 'cabin', layer: 'cage',
    when: P => P.glazeOn == null || +P.glazeOn, gate: 'glazeOn',
    groups: [['glazing', ['glazeOn', 'glazeMat']]] },

  { key: 'windscreen', name: 'windscreen', parent: 'glazing', layer: 'cage',
    sections: ['windshield'],
    place: { at: 'on the cabin front ring' },
    groups: [
      // (the windscreen frame is the CABIN's again - G1321.2)
      ['shape', ['wsBaseBow', 'wsCeilBow', 'wsToWaist', 'wsShoulder', 'wsShoulderX', 'wsShoulderTop', 'wsShoulderBase']],
      // the bubble canopy IS the screen's own continuation (2026-09-04)
      ['bubble canopy', ['bubble', 'bubH', 'bubAt', 'bubW',
                         'canLoops', '_viewLoops', 'bubH2', 'bubAt2', 'bubW2', 'bubH3',
                         'bubAt3', 'bubW3']],
      // G2770 (the user: "Arceau fit should always be on, the option should
      // disappear"): the default is on; a saved build keeps its own value
      ['always fitted', ['arcFit'], HIDDEN],
      // (the screen base pair's bottom and width = the windscreen FRAME's)
      ['A-pillars', ['apilW', 'apilPerp'], EXPERT],
    ] },

  // THE DRAWN WINDOWS (T2.2, 2026-09-22; G245's knife): three independent
  // rows of windows cut anywhere on the shell — a part of the glazing, not of
  // the passenger bay, since a row may sit on the taper or the boom. Its
  // section is the panes themselves (`drawnPane`, the knife's material); the
  // passenger bay keeps its BAND glass (`pasengerWindow`), which the knife
  // turns back to skin the moment any row draws.
  { key: 'drawnWin', name: 'drawn windows', parent: 'glazing', layer: 'cage',
    sections: ['drawnPane', 'reveal'],           // the panes and the holes' walls
    place: { count: 'paxWinN', at: 'anywhere on the shell, at their stations' },
    groups: [
      ['row 1', ['paxWinN', 'paxWinShape', 'paxWinZ', 'paxWinPitch', 'paxWinY', 'paxWinW',
                 'paxWinH', 'paxWinTopK', 'paxWinSkew', 'paxWinR', 'paxWinR1', 'paxWinR2',
                 'paxWinR3', 'paxWinR4', 'paxWinDepth', 'paxWinBulge', 'paxWinProj',
                 'paxWinQ1Z', 'paxWinQ1Y', 'paxWinQ2Z', 'paxWinQ2Y', 'paxWinQ3Z', 'paxWinQ3Y', 'paxWinQ4Z', 'paxWinQ4Y', 'paxWinQ5On', 'paxWinQ5Z', 'paxWinQ5Y', 'paxWinR5']],
      ['row 2', ['win2N', 'win2Shape', 'win2Z', 'win2Pitch', 'win2Y', 'win2W', 'win2H',
                 'win2TopK', 'win2Skew', 'win2R', 'win2R1', 'win2R2', 'win2R3', 'win2R4', 'win2Depth', 'win2Bulge', 'win2Proj',
                 'win2Q1Z', 'win2Q1Y', 'win2Q2Z', 'win2Q2Y', 'win2Q3Z', 'win2Q3Y', 'win2Q4Z', 'win2Q4Y', 'win2Q5On', 'win2Q5Z', 'win2Q5Y', 'win2R5']],
      ['row 3', ['win3N', 'win3Shape', 'win3Z', 'win3Pitch', 'win3Y', 'win3W', 'win3H',
                 'win3TopK', 'win3Skew', 'win3R', 'win3R1', 'win3R2', 'win3R3', 'win3R4', 'win3Depth', 'win3Bulge', 'win3Proj',
                 'win3Q1Z', 'win3Q1Y', 'win3Q2Z', 'win3Q2Y', 'win3Q3Z', 'win3Q3Y', 'win3Q4Z', 'win3Q4Y', 'win3Q5On', 'win3Q5Z', 'win3Q5Y', 'win3R5']],
      // (11 Nov: rows 4-6, win4*-win6*, row 3's controls)
      ...[4, 5, 6].map(n => ['row ' + n, ['N', 'Shape', 'Z', 'Pitch', 'Y', 'W', 'H', 'TopK', 'Skew', 'R', 'R1', 'R2', 'R3', 'R4',
        'Depth', 'Bulge', 'Proj', 'Q1Z', 'Q1Y', 'Q2Z', 'Q2Y', 'Q3Z', 'Q3Y', 'Q4Z', 'Q4Y', 'Q5On', 'Q5Z', 'Q5Y', 'R5'].map(k => 'win' + n + k)]),
    ] },

  { key: 'pilotWindow', name: 'pilot window', parent: 'glazing', layer: 'cage',
    sections: ['pilotWindow', 'pillarWindow'],
    place: { up: 'winSillPilot', at: 'in the cabin side' },
    groups: [['glazing', ['winSillPilot', 'winPilotPanel']]] },

  { key: 'skylight', name: 'skylight', parent: 'glazing', layer: 'cage',
    sections: ['skyWindows'],
    place: { type: 'skylight', count: 'skyExt', at: 'in the cabin roof' },
    groups: [
      ['glazing', ['skylight', 'skyExt']],
    ] },

  // the door is CABIN FIT's (2026-09-04, the user)
  // G2770 (the user: "pilot door has no effect in bubble canopy mode. It's
  // good, but then it should be hidden"; "what is deep jamb, and do we need
  // that?"): the part does not exist under a bubble (the canopy is the
  // design part's row, so the way back never leaves the tree), and the deep
  // jamb - the door cut down through the floor band as well as the window
  // bands (_cage_gen.js, `doors.deep`), on by default - is an expert row
  // WS-048 (the user's register, 27 Nov: "when a bubble canopy is fitted, the Pilot Door entry disappears from the
  // editor part list. Restore access to the door's settings; no claim is made about physical door operation"): the
  // part is there under a bubble too (G2770's hiding withdrawn by the user's own later call)
  { key: 'pilotDoor', name: 'pilot door', parent: 'fit', layer: 'cage',
    sections: ['doorSeal'],                 // G214: the door's own rubber seal
    place: { on: 'doorOn', type: ['doorGone'], up: 'doorSill',
             at: 'cut from the cabin side' },
    // THE GAP BELONGS TO THE DOOR, the seal's gauge to the joints. Both were
    // `rimW` before, filed under `joints` — so the one control over how
    // visible a door is did not appear when you selected a door, which is
    // exactly what the user reported as "the door gap is too small".
    groups: [
      ['door', ['doorOn', 'doorSill', 'doorGone']],
      ['the gap', ['doorRim', 'rimDoor', 'doorDepth']],
      ['door depth', ['doorDeep'], EXPERT],
    ] },

  { key: 'joints', name: 'window joints', parent: 'glazing', layer: 'cage',
    sections: ['joint', 'paneEdge'],        // G206.2: the acrylic's edge too
    // the REVEAL is the windows' own: it is what `winFrameW` gates, and it
    // reaches every glazed zone rather than any one part
    // G206: the strip's rise and the pane's step down inside it — the two
    // numbers that make a pane a solid set into a frame rather than a
    // sticker with a line drawn round it
    groups: [['seal', ['rimW', 'rimRise', 'paneInset', 'paneThick', 'rimRivet']],
             ['the reveal', ['winFrameW', 'winDepth']]] },

  // the mirrored pod's aft half. FOREVER-SPLIT (the user's ruling): these are
  // the front's full control set duplicated, not a mirror that tracks.
  { key: 'aftDeck', name: 'Aft deck', parent: 'fuselage', layer: 'cage',
    when: P => +P.mirror,
    zone: 'aftDeck',
    place: { up: 'aftDroop', len: 'aftNoseLen', wide: 'aftNoseW',
             high: 'aftNoseH', at: 'aft of the aft cabin' },
    groups: [
      ['shape', ['aftNoseLen', 'aftNoseW', 'aftNoseH', 'aftDroop',
                 'aftNoseCrown', 'aftWsBaseLift', 'aftCrSillNose']],
      ['end rings', ['aftRingNoseTop', 'aftRingNoseBot', 'aftNoseTip', 'aftNoseTipV',
                     'aftRingCowl1W', 'aftRingCowl2W']],
      ['cowl curve', ['aftCowlLoops', 'aftCowlEase', 'aftCowlEaseBot', 'aftCowlBulge']],
    ] },

  { key: 'aftCabin', name: 'Aft cabin', parent: 'fuselage', layer: 'cage',
    when: P => +P.mirror,
    zone: 'aftCabin',
    place: { len: 'aftPilotLen', at: 'aft of the cabin' },
    groups: [
      ['dimensions', ['aftPilotLen']],
      ['screen', ['aftWsRun', 'aftWsTopOff', 'aftWsBaseBow', 'aftWsCeilBow']],
      ['rings', ['aftRingWinW', 'aftRingScrW']],
    ] },

  { key: 'pax', name: 'Passenger bay', parent: 'fuselage', layer: 'cage',
    sections: ['pasengerWindow', 'pillarPassenger'],
    zone: 'pax',
    count: P => +P.paxCount,
    place: { count: 'paxCount', type: 'doorPax', len: 'paxLen',
             at: 'aft of the cabin' },
    groups: [
      ['bays', ['paxCount', 'paxLen', 'paxLen2', 'paxLen3', 'paxLen4', 'paxLen5', 'paxLen6', 'paxSeatBays', 'paxBay1Empty', 'paxAbreast']],       // T2.3 (132)
      // G3573 (DC3-2): the rows of seats in each bay, their pitch, the aisle and the seat's width
      ['seat layout', ['paxRows', 'paxPitch', 'paxAisle', 'paxSeatW']],
      // G180: who sits in each bay is the BAY's own row — click a bay, seat
      // its passengers (bays counted front to back from the cockpit)
      ['aboard', ['paxOcc1', 'paxOcc2', 'paxOcc3', 'paxOcc4', 'paxOcc5', 'paxOcc6',
                  'paxOcc7', 'paxOcc8', 'paxOcc9', 'paxOcc10', 'paxOcc11', 'paxOcc12']],
      // G3511: each bay open at the top on its own row
      ['opening', ['paxOpen1', 'paxOpen2', 'paxOpen3', 'paxOpen4']],
      // G1321 (the user: "map these sections to their respective parts in
      // the editor's tree"): the frame this part shapes, moved from Fuselage
      ['passenger frame', ['frPaxTopY', 'frPaxWaistW', 'frPaxBotY']],
      ['passenger frame, detail', ['frPaxWaistY', 'frPaxTopW', 'frPaxBotW',
                                   'frPaxTopZ', 'frPaxWaistZ', 'frPaxBotZ',
                                   'frPaxProfile', 'frPaxEase', 'frPaxBias',
                                   'frPaxBulgeH', 'frPaxBulgeW', 'frPaxLoops'], EXPERT],
      // (the aft bulkhead's lean = the passenger FRAME's fore/aft rows, T2.1)
      ['glazing', ['winSillPax']],
      // (the drawn windows are their own part under Glazing since T2.2)
      ['doors', ['doorPax', 'doorPaxFront', 'doorSillPax']],
      ['pillars', ['paxPillarW'], EXPERT],
    ] },

  { key: 'taper', name: 'Taper section (a hull\'s aft float)', parent: 'fuselage', layer: 'cage',
    when: P => +P.taperOn, gate: 'taperOn',
    sections: ['taper', 'pillarTaper', 'taperPanel'],
    zone: 'taper',
    place: { on: 'taperOn', type: 'taperPanels', len: 'taperLen',
             // G189: on a rod the truss is the boom's first stretch, not a
             // section added behind the bay (the anchor is one string: the
             // trunk renderer and GATE PARTS read it as a name, not a rule)
             at: 'aft of the last bay; on a rod, the boom’s first stretch' },
    groups: [
      // (taperW = the boom FRAME's widths since T2.1)
      ['tightening', ['taperOn', 'boomMatch', 'taperLen', 'taperPanels', 'taperRootTopY', 'taperRootBotY', 'hullTailCut', 'tailDrawn']],   // (PETREL-LS: the float's tail cut, on a hull; REAL-CANON: the drawn tail, its row beside boomMatch)
    ] },

  // G267 (the user: "the tail cone options appear under boom, while it has
  // its own entry in the tree ... the twin boom options I discussed should
  // be in the boom, but with a clever switch to only show applicable options
  // according to the type of boom selected"). The rows' own `when`s are the
  // switch — a rod's rows show on a rod, a loft's on a loft, the twin
  // booms' on twin booms — and the inspector drops a heading whose rows all
  // hid; the pod's aero aft is the tail cone's business and lives there.
  // ONE PART, WHATEVER THE COUNT (G271, the user: "there should be a single
  // boom section, but its content is updated according to the single or
  // double boom settings"). G267 had split the twin booms out as their own
  // entry; they are back under Boom. The rod is cage faces (`boomTube`, the
  // body's `boom` zone) and the twin booms are the wing layer's
  // `cageLayer:boom` meshes (`edBoomL/R`, `boomSkin`) — one part claims
  // both, so a click on either lands here and the highlight lights what is
  // drawn. The trunk's slots take lists: the up / down is the rod's height
  // OR the twin booms' offset, whichever the count shows.
  { key: 'boom', name: 'Boom', parent: 'fuselage', layer: 'boom',
    sections: ['boomTube', 'boomSkin'],
    zone: 'boom',
    place: { count: 'boomTwin', up: ['rodY', 'boomDy'], out: 'boomX', fore: 'boomDz',
             len: 'boomLen', wide: 'rodD',
             at: 'aft of the taper; twin, off the wing’s trailing edge' },
    groups: [
      // boomStyle -> `design`; these shape the rod once it is chosen
      ['rod', ['rodOn', 'rodY', 'rodD', 'rodIncl', 'rodHub', 'rodMat', 'rodWallMm', 'rodRootAft', 'rodSocket', 'rodSocketLen', 'rodSocketWall', 'rodSocketGap']],
      ['twin booms', ['boomTwin', 'boomX', 'boomDy', 'boomDz']],
      ['booms on the body (no wing)', ['boomBodyZ', 'boomBodyY']],   // CAR-4
      ['section', ['boomWf', 'boomHf', 'boomWa', 'boomHa', 'boomSquare', 'boomIncl', 'boomCollar']],
      ['wing end', ['boomNoseLen', 'boomNoseK', 'boomNoseCap']],
      ['tail end', ['boomTailLen', 'boomTailK', 'boomTailCap']],
      // (aft roof / keel = the BOOM FRAME under Fuselage, T2.1)
      ['length', ['boomLen']],
      // G1321 (the user: "map these sections to their respective parts in
      // the editor's tree"): the frame this part shapes, moved from Fuselage
      ['boom frame', ['aftRoofY', 'frBoomWaistW', 'aftKeelY']],
      ['boom frame, detail', ['frBoomWaistY', 'aftFloorDy', 'frBoomTopW', 'frBoomBotW',
                              'frBoomTopZ', 'frBoomWaistZ', 'frBoomBotZ'], EXPERT],
      ['pod ring', ['boomMidOn', 'boomMidT', 'boomMidPinch', 'boomMidPinchW']],
    ] },

  // G2770 (the user: "The tail cone ... I think it should be a section of
  // the boom"): a child of the Boom in the tree, its own rows and zone kept
  { key: 'tailcone', name: 'Tail cone', parent: 'boom', layer: 'cage',
    sections: ['pillarTail'],
    zone: 'tail',
    place: { len: 'tailLen', at: 'the aft extremity' },
    groups: [
      // (the cone's half-width / roof / keel = the TAIL FRAME, T2.1)
      ['cone', ['tailLen']],
      // G1321 (the user: "map these sections to their respective parts in
      // the editor's tree"): the frame this part shapes, moved from Fuselage
      ['tail frame', ['tailRoofY', 'tailHalfW', 'tailKeelY']],
      ['cone end', ['tailEndOn', 'tailEndRoofY', 'tailEndKeelY', 'tailEndHalfW']],   // DC3-USER (1 Dec): the cone's end loop on its own
      ['tail frame, detail', ['frTailWaistY', 'frTailTopW', 'frTailBotW',
                              'frTailTopZ', 'frTailWaistZ', 'frTailBotZ'], EXPERT],
      // the pod's aero tail where the pod ends at the bulkhead (a rod boom,
      // twin booms) — moved here from the Boom (G267)
      ['aero aft', ['aeroAftOn', 'aeroAftOver', 'aeroAftLen', 'aeroAftDroop', 'aeroAftTip',
                    'aeroAftShape', 'aeroAftEdge']],   // G339: the shape and its edge
    ] },

  // THE FITTINGS (G81-G83). What GEN_ACCESS says this aeroplane must carry,
  // resolved against the built skin - the AUTO site, and still the default.
  // FITTINGS-MANUAL (2026-10-27, the user: "the auto place messes up; every
  // fitting must be placeable BY HAND ... The move controls should NOT be
  // hidden under expert rows"): a fore/aft and a height row per fitting in the
  // normal panel, each following the auto site until it is taken by hand.
  //
  // Beside them a switch per FAMILY and a fastener density. `layer: 'access'`
  // matches the group _cage_access.js names, so G79's raycast can resolve a
  // hit to it.
  { key: 'access', name: 'Fittings', parent: 'fuselage', layer: 'access',
    when: P => +P.accOn, gate: 'accOn',
    sections: ['accPaint'],
    groups: [
      ['fitted', ['accOn']],
      ['families', ['accFluids', 'accAccess', 'accInstr', 'accHandling']],   // (COMMS-SECTION: accAerials -> Communications, accBeacon -> Lights)
      ['detail', ['accDetail']],
      // FITTINGS-MANUAL: the hand rows, generated as _cage_access.js generates them (the cowl's oil door has none)
      ['placement', accHand(ACC_HOME_KEYS)],
      // THE FINE PLACEMENT (2026-08-31). Two nudges per declared fitting, in
      // GEN_ACCESS's own units — `sL` metres aft of the firewall, `lv` a rail
      // index — GENERATED from the same key list `_cage_access.js` generates
      // its rows from, so a fitting added to the table cannot leave an
      // unclaimed row behind and one removed cannot leave an orphan claim.
      ['fine placement', accFine(ACC_HOME_KEYS), EXPERT],
    ] },

  // THE BELLY POD (G2675, BELLY-POD-2; the user: "it should be a configurable volume from the garage editor"). A
  // PANEL part like the tanks: its rows write the GAME's spec (spec.pod), not the cage's, so it claims no parameter;
  // it claims its own paint section (the mesh _cage_pod.js draws, worn in the body's colour) and its layer's click.
  // No `when`: every aeroplane can take one, and the switch lives in the panel (the way back never leaves the tree).
  { key: 'pod', name: 'Belly pod', parent: 'fuselage', layer: 'pod',
    panel: 'CAGE_POD', sections: ['pod'] },

  { key: 'structure', name: 'Structure & skin', parent: 'fuselage',
    layer: 'cage',
    sections: ['bulkhead', 'bulkTrim', 'baggage', 'firewall', 'fireProof', 'fireSeal', 'tube',
               'plywood', 'woodFrame', 'cloth',
               'composite', 'aluminium', 'toele'],
    groups: [
      ['construction', ['intOn']],   // intCons -> `design` (it decides ALL of it)
      ['covering', ['skinOn', 'skinT', 'shellT']],
      // G214: the skin's screws along the rings and rails
      ['fasteners', ['memFast', 'memPitch', 'memDia', 'memRise']],
      ['members', ['intPillars', 'intFire', 'fireSealW', 'intBulk', 'bulkZ', 'bulkAt']],
      // AFT-BULKHEAD (3 Nov): the aft wall's own rows, absent at default
      ['aft wall', ['bhStep', 'bhShelfY', 'bhShelfD', 'bhBevel', 'bhTwoTone', 'bhRelief', 'bhReliefH', 'bhFast', 'bhNet', 'bhLamp', 'bhLampY', 'bhSling']],
      // CAR-3/4: the rear wall seen from OUTSIDE - its cut windows and its bas-relief (rear doors included)
      ['rear wall (outside)', ['rearWinOn', 'rearWinN', 'rearWinGap', 'rearWinW', 'rearWinH', 'rearWinY', 'rearWinR', 'extRelief', 'extReliefH', 'extDoorTop', 'extDoorOut']],
      // (the 'cutting' group — `cutParts` — retired 2026-09-14: always on)
    ] },

  // =========================================================================
  // WINGS — game-side geometry (src/core/6x_gen_*) imported into the cage at
  // G30, and fully editable here. The design handoff's second open question
  // asked whether these render read-only until P2 finishes; they do not, and
  // never needed to: the layer is in the bundle with its complete param table.
  // =========================================================================
  // THE WING IS THE ASSEMBLY (G2760, the user's slider review: "clicking on
  // wings should lead to wings, not wing panels. No need for wing panels").
  // The panel part's rows, trunk and sections are the assembly's own now —
  // the Fuselage shape: an assembly that carries rows AND heads its parts
  // (struts, control surfaces, the second plane). `layerHome` makes it the
  // answer to a click on an unnamed wing mesh (editor.js layerDefault),
  // which used to skip assemblies and would land on the struts.
  { key: 'wings', name: 'Wings', parent: null, layer: 'wing', layerHome: true,
    when: P => +P.wingOn,
    place: { type: ['wgTip', 'wgCentre', 'wgCons'], count: 'wgPanels',
             fore: 'wgDx', up: ['wgDy', 'wgParaH'], len: 'wgChord', wide: 'wgSpan',
             at: 'on the cabin carry-through' },
    // LAYER sections (AEROSKIN's AERO_SEC), not cage mesh names: the wing's
    // own livery rows, following the fuselage until overridden
    sections: ['wingSkin', 'wingTip', 'wingLongeron', 'wingStol'],   // G2829: the STOL devices' own paint
    // (T2.3 (48): the carry-through beam's switch rides with the centre section)
    groups: [
      ['planform', ['wgSpan', 'wgChord', 'wgChordTip', 'wgTip',
                    'wgCrankAt', 'wgCrankChord', 'wgCrankX', 'wgTipX', 'wgPlan', 'wgPlanAxis', 'wgTipBow', 'wgTipDroop', 'wgTipFull',
                    'wgTipSkid', 'wgTipSkidH', 'wgBrake', 'wgBrakeAt', 'wgBrakeLen', 'wgBrakeH']],
      ['end plate', ['wgPlateProf', 'wgPlateK', 'wgPlateH', 'wgPlateTop', 'wgPlateBot', 'wgPlateFore', 'wgPlateAft']],   // QOL 6 / WS-082
      // wgPos -> `design`
      ['rigging', ['wgDihedral', 'wgDihedralOut', 'wgIncidence',
                   'wgWashout']],
      ['aerofoil', ['wgCamber', 'wgThick']],
      ['structure', ['wgCentre', 'wgCentreW', 'wgBeam', 'wgPanels', 'wgCons']],
      ['placement', ['wgDx', 'wgDy', 'wgParaH']],
      // G2820: the STOL wing's leading-edge and spanwise devices
      ['STOL devices', ['wgSlat', 'wgSlatSpan', 'wgVG', 'wgFence', 'wgCuff', 'wgCuffSpan']],
      // (A0 1 Dec, the user: "we need a wing sub section saying root fillet" - it sat in the lift struts' options, so a
      //  cantilever wing - the Cherokee, the Spitfire - never showed it where one looks for it)
      ['root fillet', ['wgFillet']],
    ] },

  { key: 'struts', name: 'Lift struts', parent: 'wings', layer: 'wing',
    when: P => +P.wingOn,
    sections: ['strut'],
    // G88: the foot is the strut's own place on the fuselage, so it is the
    // strut part's rows and not the wing panel's — the plate, its bolts and
    // both members move together when they move.
    // wgBrace -> `design`: whether the wing is braced at all decides
    // whether this part exists. What is left is where its foot sits.
    place: { fore: 'wgStrutZ', out: 'wgStrutX',
             at: 'the foot, on the fuselage side' },
    groups: [
      ['foot', ['wgStruts', 'wgStrutZ', 'wgStrutX', 'pilSnap', 'wgStrutPil', 'wgStrutSta']],
      ['options', ['wgStrutSec', 'wgJury']],   // STRUT-OPTIONS (the fillet moved to the wing, 1 Dec: 'root fillet' above; STRUT-AXLE 24 Nov's row now the pillar's fifth stop, WS-129)
      // WS-129 (the user, 30 Nov: "another pillar anchor option, not a separate option"): the foot on the main axle is the
      // strut pillar's fifth stop now; the old row is carried for the builds saved with it (_cage_wing strutAxleOf)
      ['the old strut foot', ['wgStrutAxle'], HIDDEN],
    ] },

  // THE WING RADIATORS (27 Oct): a ducted radiator under each wing, or one and an oil cooler - their own layer
  // (`cageLayer:rad`, drawn by the wing layer on its lower skin) and their own livery section
  { key: 'radiators', name: 'Wing radiators', parent: 'wings', layer: 'rad',
    when: P => +P.wingOn,
    sections: ['radSkin'],
    place: { on: 'radMode', out: 'radX', at: 'under the wing, on its lower skin' },
    groups: [
      ['radiators', ['radMode', 'radX', 'radAt', 'radLen', 'radW', 'radH', 'radFlap', 'radOilK']],
    ] },

  { key: 'wingCtl', name: 'Control surfaces', parent: 'wings', layer: 'wing',
    when: P => +P.wingOn,
    sections: ['wingAil', 'wingFlap'],
    place: { type: 'wgFlapType', at: 'along the trailing edge' },
    groups: [
      ['flaps', ['wgFlapType', 'wgFlapSpan', 'wgFlapChord', 'wgFowlerGrow']],
      ['ailerons', ['wgAilOn', 'wgAilSpan', 'wgAilChord', 'wgDroop',
                    ...(((typeof window !== 'undefined' && window.FLYDIY_TRAVEL === 'real') || (typeof location !== 'undefined' && /[?&]travel=real(&|$)/.test(location.search || ''))) ? ['wgAilUp', 'wgAilDn'] : [])]],   // WS-904: their travel (?travel=real only)
    ] },

  // G185: THE CABANE — the struts a parasol wing (and a biplane's upper
  // plane) stands on. Its members are the frame's own root ties, drawn; the
  // brace layer dresses them with the lift strut's plate and clevis. The
  // switch that makes it exist is the wing position (design's), so no gate.
  { key: 'cabane', name: 'Cabane struts', parent: 'wings', layer: 'brace',
    when: P => +P.wingOn && (Math.round(P.wgPos || 0) === 3 || !!+P.w2On),
    sections: ['cabane'],
    place: { type: 'bpCabane', fore: 'bpStrutZ', out: 'bpStrutX',
             at: 'the foot, on the deck' },
    groups: [
      ['cabane', ['bpCabPylon', 'bpCabPyAt', 'bpCabPyLen', 'bpPylonZ', 'bpPylonLen', 'bpCabane', 'bpCabDraw', 'bpStrutK']],
      ['foot', ['bpStrutZ', 'bpStrutX']],
    ] },

  // G185: THE SECOND PLANE — the first's rows, re-prefixed (the wing layer
  // generates them from the same table), with its own position band,
  // cabane height, stagger and nudge as its trunk. Its switch is design's.
  { key: 'wingPanel2', name: 'Second wing panels', parent: 'wings', layer: 'wing2',
    when: P => +P.wingOn && !!+P.w2On,
    place: { type: ['w2Pos', 'w2Tip', 'w2Centre', 'w2Cons'], count: 'w2Panels',
             fore: 'w2Stagger', up: ['w2Dy', 'w2ParaH'], len: 'w2Chord', wide: 'w2Span',
             at: 'off the first wing’s root spars' },
    sections: ['wingSkin2', 'wingTip2'],
    groups: [
      ['planform', ['w2Span', 'w2Chord', 'w2ChordTip', 'w2Tip',
                    'w2CrankAt', 'w2CrankChord', 'w2CrankX', 'w2TipX', 'w2Plan', 'w2PlanAxis']],
      ['rigging', ['w2Dihedral', 'w2DihedralOut', 'w2Incidence', 'w2Washout']],
      ['aerofoil', ['w2Camber', 'w2Thick']],
      ['structure', ['w2Centre', 'w2CentreW', 'w2Beam', 'w2Panels', 'w2Cons']],
      ['placement', ['w2Pos', 'w2Stagger', 'w2Dy', 'w2ParaH']],
    ] },

  { key: 'wingCtl2', name: 'Second wing surfaces', parent: 'wings', layer: 'wing2',
    when: P => +P.wingOn && !!+P.w2On,
    sections: ['wingAil2', 'wingFlap2'],
    place: { type: 'w2FlapType', at: 'along the second wing’s trailing edge' },
    groups: [
      ['flaps', ['w2FlapType', 'w2FlapSpan', 'w2FlapChord']],
      ['ailerons', ['w2AilOn', 'w2AilSpan', 'w2AilChord']],
    ] },

  // the truss between the planes: the interplane struts at their station,
  // and the flying/landing wires — the frame's own members, drawn
  { key: 'interplane', name: 'Interplane struts', parent: 'wings', layer: 'brace',
    when: P => +P.wingOn && !!+P.w2On,
    sections: ['interplane'],
    place: { type: 'bpInter', out: 'bpInterAt', fore: 'bpInterZ',
             at: 'between the two planes, on the spars' },
    groups: [
      ['struts', ['bpInter', 'bpInterAt', 'bpInterZ']],
    ] },

  { key: 'wires', name: 'Bracing wires', parent: 'wings', layer: 'brace',
    when: P => +P.wingOn && !!+P.w2On,
    sections: ['braceWire'],
    place: { type: 'bpWires', at: 'root to strut, both ways' },
    groups: [
      ['wires', ['bpWires', 'bpWireD', 'bpWireSec']],
    ] },

  // =========================================================================
  // TAIL — the two 2D benches (G22/G23), each a sheet drawn from its corners
  // and rows. The design's mock tree has no tail branch; the mock is one
  // aeroplane's tree, not the schema.
  // =========================================================================
  { key: 'tail', name: 'Tail', parent: null, layer: 'fin',
    sections: ['rodSaddle'] },          // G307: the saddles on a tube boom

  // G2760 (the user's slider review, the tail): big buttons for the cut, the
  // keel extension and the leading edge (their tiles take the rows' slots —
  // _cage_design.js `twin`); "get rid of volume and root loops (always guard
  // pair)" — both rows are HIDDEN (the defaults already are solid and the
  // guard pair, and a saved build keeps whatever it carries); "the last size
  // section goes up, straight after type", and the trunk's own size (the two
  // outline points) is renamed and follows it: `order` and `rename` below.
  { key: 'fin', name: 'Fin & rudder', parent: 'tail', layer: 'fin',
    when: P => +P.finOn, gate: 'finOn',
    place: { on: 'finOn',
             type: ['finCut', 'finCons', 'finDorsal', 'finDorsalTube', 'finKeel', 'finRudBelow', 'finProject'],
             len: 'finRootFwd', high: 'finTipY', at: 'on the boom deck' },
    order: ['fitted', 'type', 'g:size', 'size'],
    rename: { size: 'outline points' },
    sections: ['finSkin', 'finRud', 'finVentral'],
    groups: [
      // 'root', not a second 'fitted' heading under the trunk's own: what is
      // left here once the trunk has taken its rows is the root fillet
      ['root', ['finOn', 'finProject', 'finFillet', 'finDorsal', 'finDorsalTube',
                'finKeel', 'finRudBelow']],
      ['ventral', ['finVentralOn', 'finVentralShape', 'finVentralH', 'finVentralC', 'finVentralZ', 'finVentralTip']],
      ['construction', ['finCons']],
      ['cut', ['finCut', 'finCutGap']],
      ...(((typeof window !== 'undefined' && window.FLYDIY_TRAVEL === 'real') || (typeof location !== 'undefined' && /[?&]travel=real(&|$)/.test(location.search || ''))) ? [['travel', ['finRudTravel']]] : []),   // WS-904: the rudder's travel (?travel=real only)
      // `tailRimN` (the rim's facet count, shared with the stab) -> `poly`
      ['thickness', ['finThick', 'finThickTE']],
      ['always solid, guard pair', ['finSolid', 'finRootGuard'], HIDDEN],
      // THE OUTLINE, ONE CORNER PER GROUP (2026-09-03, the user: "the elevator
      // and fin geometry is really difficult to set"). The three free corners
      // each get their two axes side by side, the points that ride WITH a corner
      // (the shoulder under the tip, the top pair's bulge) sit under that
      // corner, and the trunk above lifts out the two numbers a builder reaches
      // for first: the HEIGHT (the tip's up / down) and the ROOT LENGTH (how far
      // forward the root starts).
      // THE MACRO TIER (TAIL CHANTIER 2 P3): what a builder sizes the fin
      // with — the wing's words over the drawn outline
      ['size', ['finHeight', 'finChord', 'finChordTip', 'finSweep', 'finHinge', 'finZ', 'finDorsalFwd', 'finDorsalH']],
      // EXPERT (TAIL CHANTIER 2 P2): the outline's corners, rows, edges and
      // sharpness are the CAGE's own vertices — the tier a builder reaches
      // last (TAIL-ARCHETYPES §3). The trunk keeps the height and the root
      // length; the macro tier above is what a builder sizes the fin with.
      ['tip', ['finTipZ', 'finTipY', 'finShoulderZ', 'finShoulderY',
               'finTopY'], EXPERT],
      ['top-aft corner', ['finAftZ', 'finAftY'], EXPERT],
      ['base corner', ['finBaseZ', 'finBaseY'], EXPERT],
      ['leading edge', ['finRootFwd', 'finLEZ', 'finLEY', 'finCrA',
                        'finCrB'], EXPERT],
      ['rows', ['finMidY', 'finUY'], EXPERT],
      ['trailing edge', ['finTERoot', 'finTEU', 'finTEMid'], EXPERT],
      ['corner sharpness', ['finSharpTip', 'finSharpAft', 'finSharpBase',
                            'finSharpShoulder', 'finSharpLE'], EXPERT],
    ] },

  { key: 'stab', name: 'Stabiliser & elevator', parent: 'tail', layer: 'stab',
    when: P => +P.stOn, gate: 'stOn',
    // G2760: the fin's remarks laid flat — volume and root loops hidden, the
    // cut and the seat as big buttons, the macro size straight after type and
    // the trunk's size (the two outline points) renamed below it
    place: { on: 'stOn', type: ['stCut', 'stCons'],
             fore: 'stZ', out: 'stX', up: 'stY', len: 'stRootFwd',
             wide: 'stTipY', at: 'on the boom keel' },
    order: ['fitted', 'type', 'g:size', 'size', 'position'],
    rename: { size: 'outline points' },
    sections: ['stabSkin', 'stabElev'],
    groups: [
      ['fitted', ['stOn']],
      ['construction', ['stCons']],
      // (the trunk lifts out stX / stY / stZ; what stays is the seat and the
      // two angles — G2760: no second 'position' heading)
      ['seat & angles', ['stInc', 'stMount', 'stX', 'stY', 'stZ', 'stCant', 'stIvDir', 'stIvGap', 'stIvReach']],
      // WS-904 (* Garage 31 Dec): under ?travel=real the travel rows have their own group - the stabilator's two and the
      // elevator's two (one pair shows on any tail); off, the cut keeps the stabilator's as live has them
      ...(((typeof window !== 'undefined' && window.FLYDIY_TRAVEL === 'real') || (typeof location !== 'undefined' && /[?&]travel=real(&|$)/.test(location.search || ''))) ? [['cut', ['stCut', 'stCutGap', 'stAllMove']], ['travel', ['stabUp', 'stabDn', 'stElevUp', 'stElevDn']]]
             : [['cut', ['stCut', 'stCutGap', 'stAllMove', 'stabUp', 'stabDn']]]),
      ['thickness', ['stThick', 'stThickTE']],
      ['always solid, guard pair', ['stSolid', 'stRootGuard'], HIDDEN],
      // the fin's outline laid flat — same corners, same order, "in / out"
      // where the fin says "up / down" (the stab IS the fin model laid flat)
      // the macro tier (P3), the fin's words laid flat
      ['size', ['stSpan', 'stOver', 'stChord', 'stChordTip', 'stSweep', 'stHinge', 'stBrace']],
      // EXPERT (P2), as the fin's: the cage's own vertices
      ['tip', ['stTipZ', 'stTipY', 'stShoulderZ', 'stShoulderY', 'stTopY'], EXPERT],
      ['tip-aft corner', ['stAftZ', 'stAftY'], EXPERT],
      ['root-aft corner', ['stBaseZ', 'stBaseY'], EXPERT],
      ['leading edge', ['stRootFwd', 'stLEZ', 'stLEY'], EXPERT],
      ['rows', ['stMidY', 'stUY'], EXPERT],
      ['trailing edge', ['stTERoot', 'stTEU', 'stTEMid'], EXPERT],
      ['corner sharpness', ['stSharpTip', 'stSharpAft', 'stSharpBase',
                            'stSharpShoulder', 'stSharpLE'], EXPERT],
    ] },

  // =========================================================================
  // CONTROL HARDWARE (G238) — the hinges, horns, pushrods and cables that
  // hang every control surface and move it. Its own assembly rather than a
  // row under each surface, for the reason the fittings are one part: the
  // TABLE decides what each surface gets (GEN_HINGE_KIT), so what a builder
  // chooses is one family, one count and one size for the aeroplane, not
  // seven copies of the same four rows.
  // =========================================================================
  { key: 'ctlhw', name: 'Control hardware', parent: null, layer: 'hinge',
    when: P => +P.hgOn, gate: 'hgOn',
    sections: ['ctlHinge', 'ctlFair'],
    place: { on: 'hgOn', type: 'hgFamily', count: 'hgCount', out: 'hgOut',
             len: 'hgHornLen', wide: 'hgSize', at: 'on every hinge line' },
    groups: [
      ['fitted', ['hgOn']],
      ['type', ['hgFamily', 'hgCount']],
      ['position', ['hgOut', 'hgOutSt', 'hgHornAt']],   // hgOutSt: the elevators' own end inset (C172-CLIP)
      ['size', ['hgHornLen', 'hgSize']],
      ['linkage', ['hgHorn', 'hgLink']],
      ['fairings', ['hgFair']],
      ['doors', ['hgDoor', 'hgDoorEdge', 'doorStop', 'hgDrOff', 'hgDrTilt', 'hgDrSlide', 'hgDrInset']],   // G310; DOOR-HINGES
      ['finish', ['hgFinish']],                  // T2.3 (51)
      ['detail', ['hgDetail']],
    ] },

  // =========================================================================
  // POWERPLANT — the dressed engine (G24/G25), the shell drawn around it
  // (G26/G29) and the propeller. Nose-mount only; pushers and wing nacelles
  // are ROADMAP P7.
  // =========================================================================
  // (the user, 20 Dec: "The global presets for engine mounts go at the powerplant level ... as they relate to the number of
  // engines, and the initial placement setup": the mount presets are this part's, with the list and its "Add an engine")
  { key: 'power', name: 'Powerplant', parent: null, layer: 'eng', solo: true, head: 'CAGE_ENGUNIT_PANEL',
    groups: [['starting layout', ['engOn', 'engMount', 'engAim', 'engFree']]] },

  { key: 'engine', name: 'Engine 1', parent: 'power', layer: 'eng', solo: true, head: 'CAGE_ENGUNIT_PANEL', unit: 0,
    when: P => +P.engOn,
    place: {
             // the TYPE before the engine (2026-09-05, the picker ruling:
             // "picks an existing engine, after choosing the type")
             type: ['engPower', 'eng_arch', 'engPreset',
                    'eng_cyl', 'eng_radialRows', 'eng_inlineAim', 'eng_eStyle',
                    'eng_tStyle'],
             fore: 'engBlockZ', out: 'engNacAt', up: 'engBlockY',
             at: 'on its mount face' },
    // THE ENGINE IS FINISHED IN THREE (G113.4). AERO_HARD still says what
    // every part IS — a plug is chrome, a lead is rubber — but the castings
    // are painted, and the user asked for the block and the covers by name.
    // Without this claim the three sections land in the root's 'unclaimed'
    // bucket, which is a home but not an ANSWER.
    sections: ['engBlock', 'engJug', 'engHead', 'engCover', 'engMount', 'pylon'],   // (PETREL-LS: the faired pylons' own livery section)
    groups: [
      // (G2760: what the trunk leaves here is the thrust line and the mount's
      // own dials — no second 'fitted' heading under the trunk's)
      ['thrust line & mounting', ['spinOn', 'engNacAt', 'engNacAt2', 'engNacOver', 'engNacLift', 'engRotate', 'engPylonH', 'engFinAt', 'engFinFwd', 'engJoin', 'engJoinLen', 'engPylonAt', 'engPylonAft', 'engPylonFwd', 'engPylonForm', 'engPylonFair', 'engPylonTube', 'engSparMount',
                  'engBlockZ', 'engBlockY', 'engTilt', 'engShaftDy', 'engPower', 'engPreset', 'engY']],   // G477: the thrust line's tilt; SPIT-SHAFT: the prop shaft's offset
      // THE STAND FIRST (2026-09-03, the user: "the stand is very important for
      // engine placement"): the mount's stand-off is the engine's fore / aft seat
      // and rides in the trunk; the rest of the mount follows it here, before any
      // of the dressing below.
      ['mount + firewall', ['eng_mount', 'eng_mountX', 'eng_mountGap',
                            'eng_mountR', 'eng_fwSpread']],
      // layout and cylinder count are TYPE rows (the trunk): a builder picks them
      // through the preset and only then reaches for bore and stroke
      ['geometry', ['eng_arch', 'eng_cyl', 'eng_radialRows', 'eng_inlineAim',
                    'eng_vee', 'eng_bore',
                    'eng_stroke', 'eng_rpm', 'eng_stagger']],
      // the blower rows (2026-09-05): what holds the rating, and to where
      ['architecture', ['eng_twoStroke', 'eng_liquid', 'eng_geared',
                        'eng_blower', 'eng_boost', 'eng_critAlt', 'eng_bmepK', 'eng_massK',
                        // ENGINE-DIALS A: the gearbox's ratio, the drive's maximum rpm (ENGINE ROWS, 21 Dec: on every
                        // piston engine; the governed propeller moved to the propeller, propCs)
                        'eng_gearRatio', 'eng_rpmMax']],
      ['electric', ['eng_eStyle', 'eng_canD', 'eng_canL', 'eng_volts',
                    'eng_eFins', 'eng_escOn']],
      // the turboprop's own keys (2026-09-05, TURBOPROP §3), so no row is
      // rendered twice
      ['turbine', ['eng_tStyle', 'eng_tCanD', 'eng_tCanL', 'eng_gearK',
                   'eng_flatK', 'eng_tRpm', 'eng_stackStyle', 'eng_stackOut', 'eng_stackLen', 'eng_stackFlat', 'eng_stackR', 'eng_stackDrop', 'eng_stackSplit']],
      ['cylinder dress', ['eng_finN', 'eng_finR', 'eng_cylK', 'eng_headFins',
                          'eng_rockerW', 'eng_rockerH', 'eng_rockerR',
                          'eng_rockerBoss', 'eng_rockerBossW',
                          'eng_rodPos', 'eng_finShape', 'eng_rockerSpan',
                          'eng_baseFins',
                          // heads-1: the cylinder plates' own shape rows (0 = the shape's own; _eng_mesh.js COVER_REAL)
                          'eng_coverStyle', 'eng_coverW', 'eng_coverH', 'eng_coverD',
                          'eng_coverTop', 'eng_coverScrews']],
      ['induction + exhaust', ['eng_injected', 'eng_airStyle',
                               'eng_airbox', 'eng_intake', 'eng_exStyle',
                               'eng_exDrop', 'eng_exOut', 'eng_exAim',
                               'eng_exOutX', 'eng_exOutY', 'eng_exOutZ', 'eng_exPair']],
      ['ignition + accessories', ['eng_leads', 'eng_leadR', 'eng_mags',
                                  'eng_genOn', 'eng_oilFill']],
      ['radiator', ['eng_radX', 'eng_radY', 'eng_radZ', 'eng_radW',
                    'eng_radH', 'eng_radD']],
      ['engine bay', ['eng_starter', 'eng_oilFilter', 'eng_battOn',
                      'eng_ecuOn']],
      ['services', ['eng_fuelX', 'eng_fuelY', 'eng_thrX', 'eng_thrY',
                    'eng_plumb']],
    ] },

  { key: 'cowl', name: 'Cowl 1', parent: 'engine', layer: 'cowl',
    when: P => +P.cowlOn, gate: 'cowlOn',
    // WS-021 (the user's register: "clicking again on a part moves up the hierarchy. This should allow selection of the
    // engine from the exterior"): the cowl is wrapped round the engine, so its click-again steps IN to what it covers -
    // cowl, the engine, the Powerplant, My Plane - where the tree's parent would skip the engine (`up`, editor.js stepOut)
    up: 'engine',
    // ONLY the fit mode is a TYPE of the cowl (G213): the inlet count, the
    // nose ring and the lip edge were pulled up here too, which put "End"
    // and "Edge" a page away from the rows they switch
    place: { on: 'cowlOn', type: 'fitNose',
             fore: 'cowlGap', len: 'cw_cowlLen', wide: 'cw_aftW',
             high: 'cw_aftH', at: 'wrapped round the engine' },
    sections: ['cowlSkin'],
    // THE GROUPS ARE THE COWL'S ANATOMY (G213), aft to forward — the same
    // table _cowl_rows.js declares, and the vocabulary its head comment
    // defines: firewall (and its folded LIP), barrel, nose bowl, nose ring;
    // the section at each
    // of the three stations; cheeks; inlets and their lip; the chin scoop;
    // the panel joint, the split line, the camlocs, the oil door; and the
    // nacelle tail cone for a cowl standing off the body.
    // THE USER'S FITTING ORDER (G2760, the slider review: "type -> size ->
    // section at the firewall -> nose bowl -> cheeks and cutout -> inlets.
    // The order should probably reflect that. Firewall lip should be expert
    // row"). The trunk gives type and size; the groups follow the method —
    // the waistline, the top and bottom lines and the diamond at the
    // firewall first, then the bowl, the barrel's taper, the cheeks, the
    // inlets. The cowl PRESETS (one per engine type) head the column as
    // tiles (_cage_design.js `cowlPreset`).
    groups: [
      // QOL 1 / WS-024 / WS-023 (2 Dec, the user via A0: GEOMETRY FIRST - placement, then the global size, then the frames,
      // then the detail and the accessories; the fuselage's own words where they mean the same: its 'frames'): the cowl's
      // groups in that order, the 'section at ...' groups named as the fuselage names its sections. The rows are as before
      // `cowlLoops/Ease/Bulge` -> `nose`: they loft the CAGE's nose cap, not this layer
      // (HEAT-NET H1b: cowlBodyGap, the on-body cowl's gap to its firewall, beside the off-body stand-off cowlGap - only one
      // of the two shows for a mount; GATE PARTS: every row the editor renders is claimed by a part)
      ['fitted', ['cowlOn', 'fitNose', 'cowlGap', 'cowlBodyGap']],
      ['length & size', ['cw_cowlLen', 'cw_aftW', 'cw_aftH', 'cw_taperW',
                  'cw_taperH', 'cw_lidRise']],
      ['firewall frame', ['cw_waist', 'cw_deckH', 'cw_keelH',
                                   'cw_sqAftTop', 'cw_sqAftBot',
                                   'cw_wAftTop', 'cw_wAftBot', 'cw_waistF']],   // CABIN-CRAFT: the width by level; PROPER-COWLS: the front's waist
      ['barrel end frame', ['cw_sqFrontTop', 'cw_sqFrontBot']],
      ['nose bowl', ['cw_lidLen', 'cw_lidShoulder', 'cw_lidRound',
                     'cw_faceRise', 'cw_faceRing', 'cw_deckSweep', 'cw_keelSweep', 'cw_keelShoulder', 'cw_keelRound', 'cw_keelLevel', 'cw_deckLevel', 'cw_deckFall', 'cw_deckShoulder', 'cw_deckRound',   // (KEEL/DECK-LEVEL, DECK-FALL: the 172's lines, 16 Nov)
                     'cw_waistSweep', 'cw_lidMode', 'cw_lidR', 'cw_lidGap', 'cw_lidRW', 'cw_lidRTop', 'cw_lidRBot']],
      ['nose ring frame', ['cw_lidSqTop', 'cw_lidSqBot']],
      // the bench's nacelle termination, back (2026-09-04)
      ['nacelle', ['cw_aftMode', 'cw_podFit', 'cw_tailLen', 'cw_tailDrop', 'cw_tailHold']],
      ['cheeks & cut-out', ['cw_lobeN', 'cw_lobeAmp', 'cw_lobeT',
                            'cw_lobeAz', 'cw_lobeSig', 'cw_lobeTSig', 'cw_lobeT2', 'cw_lobeCount', 'cw_lobeStream', 'cw_lobeNose', 'cw_lobeTail',
                            'cw_cylOn', 'cw_cylAz', 'cw_cylOff', 'cw_cylR', 'cw_cylZ0', 'cw_cylZ1', 'cw_cylNose', 'cw_cylTail', 'cw_cylRin', 'cw_cylOffIn', 'cw_cylBlend', 'cw_cylOgive', 'cw_cylProfile', 'cw_cylFront', 'cw_cylInlet', 'cw_cylVert', 'cw_cylSq', 'cw_cylLipT', 'cw_cylDuctLen', 'cw_cylDuctEnd', 'cw_cylDuctBack',
                            'cw_cutSpan', 'cw_cutAz']],
      ['inlets', ['cw_apMode', 'cw_apW', 'cw_apH', 'cw_apSq',
                  'cw_apOffX', 'cw_apOffY', 'cw_apLift', 'cw_pairX', 'cw_pairW',
                  'cw_pairH', 'cw_pairY', 'cw_pairSq']],
      ['inlet lip', ['cw_lipMode', 'cw_lipThick', 'cw_lipDepth',
                     'cw_lipRound', 'cw_lipProtrude', 'cw_lipInset',
                     'cw_ductLen', 'cw_ductFlare']],
      ['chin scoop', ['cw_scoopOn', 'cw_scoopRev', 'cw_scoopTop', 'cw_scoopAft', 'cw_scoopFollow', 'cw_scoopHold', 'cw_scoopWFit', 'cw_scoopTaperH', 'cw_scoopTaperW', 'cw_scoopZ', 'cw_scoopLen', 'cw_scoopW',
                      'cw_scoopH', 'cw_scoopSq', 'cw_scoopDrop', 'cw_scoopDepth',
                      'cw_scoopRake', 'cw_scoopAp', 'cw_scoopLipH',
                      'cw_scoopLipDepth', 'cw_scoopDuct']],
      // WS-518: the side scoops' own group (_cowl_rows.js g_scoop2) - the pair's place and its shape rows
      ['side scoops', ['cw_scoop2On', 'cw_scoop2Rev', 'cw_scoop2Z', 'cw_scoop2Y', 'cw_scoop2Depth', 'cw_scoop2Len', 'cw_scoop2W',
                       'cw_scoop2H', 'cw_scoop2Hold', 'cw_scoop2TaperH', 'cw_scoop2TaperW', 'cw_scoop2Sq', 'cw_scoop2Ap',
                       'cw_scoop2Follow', 'cw_scoop2Rake', 'cw_scoop2LipH', 'cw_scoop2LipDepth', 'cw_scoop2Duct']],
      ['air and exhaust exit', ['cw_exitGap', 'cw_exitHold', 'cw_exitLen', 'cw_exCut', 'cw_exRampH', 'cw_exCutSpan', 'cw_exCutLen', 'cw_exCutAz']],   // PROPER-COWLS
      ['side gills', ['cw_gillOn', 'cw_gillN', 'cw_gillZ', 'cw_gillY', 'cw_gillL', 'cw_gillUp', 'cw_gillH', 'cw_gillSlant', 'cw_gillLip', 'cw_gillT']],   // PROPER-COWLS
      ['cut-outs', ['cw_holeN', 'cw_holeShape', 'cw_holeProj', 'cw_holeZ', 'cw_holePitch', 'cw_holeY', 'cw_holeW', 'cw_holeH', 'cw_holeTopK', 'cw_holeSkew', 'cw_holeR']],   // WS-522
      ['grille & radiator cap', ['cw_grilleOn', 'cw_grilleN', 'cw_grilleBar', 'cw_grilleSet', 'cw_grilleHBar', 'cw_grilleRows', 'cw_grilleNum', 'cw_grilleNumH', 'cw_capOn', 'cw_capR', 'cw_capBack',
                                 'cw_lampOn', 'cw_lampR', 'cw_lampGap', 'cw_lampY', 'cw_lampBack', 'cw_lampIn', 'cw_blinkOn', 'cw_blinkY']],   // CAR-1
      // G3914: the pusher nacelle's air inlet (in the tail cone's tip)
      ['nacelle inlet', ['cw_inletOn', 'cw_inletW', 'cw_inletH', 'cw_inletLip', 'cw_inletBand', 'cw_inletDuct', 'cw_inletY']],
      ['panel joint', ['cw_seamOn', 'cw_seamType', 'cw_seamPos',
                       'cw_seamWidth', 'cw_seamDepth']],
      ['split line', ['cw_partOn', 'cw_partY', 'cw_partW', 'cw_partArc']],
      ['fasteners', ['cw_fastOn', 'cw_fastPitch', 'cw_fastD']],
      ['oil door', ['cw_oilOn', 'cw_oilZ', 'cw_oilW', 'cw_oilL', 'cw_oilSq']],
      ['firewall lip', ['cw_fwLipOn', 'cw_fwLipR', 'cw_fwLipRise',
                        'cw_fwLipIn'], EXPERT],

    ] },

  // the propeller's GEOMETRY is the engine layer's (_cage_eng.js names the
  // spinner and the blades), even though its parameters are the cowl page's
  // 2026-09-04 (the user: "the propeller child of the engine")
  { key: 'prop', name: 'Propeller 1', parent: 'engine', layer: 'eng',
    when: P => +P.propOn, gate: 'propOn',
    place: { on: 'propOn', type: 'cw_material', count: 'cw_bladeN',
             fore: 'cw_noseOff', wide: 'cw_propD',
             at: 'on the crankshaft flange' },
    sections: ['prop', 'spinner'],
    groups: [
      ['fitted', ['propOn']],
      ['nose cone', ['cw_noseOff', 'cw_spinR', 'cw_spinLen',
                     'cw_spinRound', 'cw_bladeStation', 'spinMat']],
      // G2770 (the user: "For the nose cone, put blades and design point
      // under expert"): the trunk keeps the blade count, the diameter and
      // the material; the blade's shape and the design point are expert
      // ENGINE-DIALS B: the pitch (a view of spec.prop.pitch, _cage_eng.js PROP_PITCHES) - physics, on the trunk
      // ENGINE ROWS (the user, 21 Dec: "variable pitch under the propeller items"): the governor beside the pitch
      ['pitch', ['propPitch', 'propCs']],
      ['blades', ['cw_bladeN', 'cw_propD', 'cw_material', 'cw_rootChord',
                  'cw_tipChord', 'cw_chordBulge', 'cw_sweep',
                  'cw_thickRoot', 'cw_thickTip', 'cw_camb', 'cw_tipRound',
                  'cw_cuff', 'cw_shankR'], EXPERT],
      ['design point', ['cw_rpm', 'cw_tas', 'cw_power', 'cw_slip'], EXPERT],
    ] },

  // THE TANKS AND THE PACKS (2026-09-05, the user: "I expect a fuel item in
  // the tree, and the ability to select visually the reservoir"). The energy
  // layer has owned a whole panel since G99 and it was reachable only through
  // `#cgUi`, the leftovers column — which the game hides. So it is a PART, and
  // it lives under the powerplant because a tank is what feeds the engine and
  // that is where a builder looks for it, whatever bay the tank itself is in.
  //
  // NO `when` AND NO `groups`, and both are deliberate. Every aeroplane
  // carries energy of some kind, so there is nothing to discriminate on; and
  // this part owns no PARAMETER — its rows are the energy layer's own, built
  // per vessel, and a vessel is a list entry rather than a slider. `panel`
  // names the global that hands the column its element whole, exactly as the
  // reference plane does for its root (editor.js `rootFor(sel).panel`). That
  // is why GATE PARTS' coverage rules are untouched by it: it claims no
  // parameter, no section and no body zone.
  //
  // `layer` is what makes the CLICK work. app.js's ray reports the group name
  // (`cageLayer:energy`) and editor.js's `layerDefault` turns it into the
  // first part declaring that layer — this one — and then the layer's own mesh
  // names say WHICH vessel, so two tanks are two selections. A tank inside the
  // covering is reached the way the engine and the cockpit already are, with
  // `see inside`: what you can see through, you can click through.
  //
  // TWO DOORS INTO THE SAME GLOBAL (2026-09-05, the user: "we need this wired
  // into the livery UI. Click on tank -> finish -> choose the tank material
  // and tint"). `panel` is the structure column's — the tanks, their bays,
  // their capacity — and `panelFinish` is the finish column's: what the shell
  // is made of and what tints it. A tank takes no livery (it is an object with
  // a material, not covering, so it claims no `sections`), and before this its
  // look rows sat among the placement sliders, which is the same misfiling
  // G108 called a big mistake in the other direction.
  { key: 'energy', name: 'Fuel & energy', parent: 'power', layer: 'energy',
    panel: 'CAGE_ENERGY', panelFinish: 'CAGE_ENERGY' },

  // =========================================================================
  // RUNNING GEAR — the undercarriage bench (G20), two stations and one wheel
  // kit shared between them.
  // =========================================================================
  { key: 'gear', name: 'Running gear', parent: null, layer: 'gear' },
  // CAR (the user, 12 Nov: "mark them as cars ... an option so that we can mark it as car as a player ... a new car
  // section ... with all the controls which are very specific to cars"): the switch, always shown; the rest of the
  // part's rows show with it on. What a car only is lives here; what a plane can use too (rear windows, the outside
  // relief, wingless booms, the tyres and rims) stays with its own part
  { key: 'car', name: 'Car', parent: null, layer: 'gear',
    // (13 Nov: the mud guards and the step wear the body's skin as their own section - clicking one selects the Car)
    sections: ['fenderSkin'],
    groups: [
      ['this build is a car', ['isCar']],
      ['drive', ['carDrive', 'carChassisKg', 'carBeamR']],
      ['wheel arches', ['archOn', 'archGap']],
      ['lamps', ['carTail', 'carTailAt', 'carPlate', 'carTowSign', 'carBeacon', 'carWipers']],
      ['mud guards and step', ['carFender', 'carFenderGap', 'carStep', 'carStepY']],
      ['bumpers and hitch', ['bumpF', 'bumpR', 'bumpY', 'bumpYF', 'bumpGap', 'bumpW', 'bumpH', 'bumpFin', 'bumpGuards', 'bumpStyle', 'hitchOn']],
      ['spare wheel', ['spareOn', 'spareAt', 'spareZ', 'spareSide', 'spareX', 'spareY', 'spareK', 'spareStrap']],
    ] },

  { key: 'mains', name: 'Main gear', parent: 'gear', layer: 'gear',
    // S1 (G451.1): one gear kind — a float build has no wheel stations (a
    // product for the reachability probe, as the floats' own `when`)
    when: P => (+P.gearOn) * (1 - (+P.gearFloats || 0)) > 0, unless: ['gearFloats'],
    place: { on: 's1On',
             type: ['s1Leg', 's1Steer', 's1Brake', 's1Fair', 's1LegFair'],
             fore: 's1Z', out: 's1X', up: 's1Drop', at: 'station 1' },
    // gearLeg dresses EVERY painted leg member (mains, third's castor) —
    // one section, claimed here where most of the legs are
    sections: ['gearLeg'],
    groups: [
      // `s1R`/`s2R` (the wheel radii) -> `wheels` (2026-09-03, the user: "the
      // wheel radius for example is under the main gear and not the wheel")
      ['station', ['s1On', 's1Z', 's1X', 's1Leg', 's1Drop', 's1AxZ', 's1Root', 's1Brake',
                   's1Steer', 's1Sink', 's1Ul', 'towHook']],
      ['fairing', ['s1Fair', 's1FairSkirt', 's1FairTail', 's1FairRake',
                   's1FairW', 's1FairNose', 's1FairH', 's1FairStyle', 's1FairKick', 's1LegFair', 's1LegFairTo']],
      ['blade', ['s1_beamAng', 's1_beamW', 's1_beamT', 's1_beamTaper',
                 's1_beamBow', 's1_beamRake']],
      ['linkage', ['s1_linkAng', 's1_linkSwing', 's1_linkArmW',
                   's1_linkVee', 's1_linkSpread', 's1_linkX',
                   's1_linkPanel', 's1_linkAxle', 's1_linkAxleX']],
      ['shock', ['s1_shockKind', 's1Stiff', 's1_shockAt', 's1_shockZ', 's1_shockAng',
                 's1_bungeeSpan']],
      ['oleo', ['s1_oleoAng', 's1_oleoDia', 's1_oleoCyl', 's1_oleoScissor',
                's1_oleoBrace', 's1_oleoBraceZ']],
      ['castor', ['s1_twSpringLen', 's1_twSpringDrop', 's1_twSpringW',
                  's1_twSpringT', 's1_twLeaves', 's1_twRake', 's1_twTrail',
                  's1_twLegDrop', 's1_twSteer', 's1_twSteerVis',
                  's1_twStyle', 's1_twPostLen', 's1_twPostD', 's1_twGuard', 's1_twNode']],
      // WILGA-GEAR: the trailing-link leg (the Wilga's) and its preview
      ['trailing link', ['s1_lvArm', 's1_lvAng', 's1_lvComp', 's1_lvTop', 's1_lvReach', 's1_lvStat', 's1_lvLegW', 's1_lvRootAng', 's1_lvBoot', 's1_lvJoint',
                         'gearLvPos']],
      // ANGLED-LEG (WS-482): the angled leg's sections, bend and lean (agSusp has no row yet: _gear_page.js)
      ['angled leg', ['s1_agIn', 's1_agOut', 's1_agBend', 's1_agTilt']],
      // RETRACT-1: the retractable gear (a tricycle's; the mains are what it is mostly about)
      ['retraction', ['gearRetract', 'gearRetT', 'gearRetAct', 'gearPos', 'gearRetFrac', 'gearWellCut', 'gearLegDoor', 'gearDoors', 'gearNacFit', 'gearNacPod', 'gearShort', 'gearKneeDoor']],
      // G1: the fold - the mains' preset or custom turns, the nose's
      ['fold', ['gearFold', 'gm1Ax', 'gm1Ang', 'gm2Ax', 'gm2Ang', 'gmTwist']],   // (WS-236: the nose's fold rows are the third wheel's)
      // SKIS (13 Nov): the ski gear on these legs - the kind, the planform (the SS2300's by default), the rig, the finish
      ['skis', ['gearSki', 'skiL', 'skiW', 'skiTip', 'skiAt', 'skiInc', 'skiSkin', 'skiBeam', 'skiNotchAt', 'skiProt',
                'skiMat', 'skiColor', 'skiHeelW', 'skiPos']],   // (WS-236: the tail / nose ski is the third wheel's)
    ] },

  // THE FLOATS (H2, G389): one part, both pontoons and their struts; the
  // section is the hull's paint, the struts wear gearLeg with the mains'
  // S1 (G451.1, item 97): the part's layer is the one the float page DRAWS
  // (`cageLayer:float`), not the gear's — the highlight and the click
  // resolve a layer group to the part whose `layer` names it
  { key: 'floats', name: 'Floats', parent: 'gear', layer: 'float',
    // a product, not `&&`: the reachability probe reads `when` with a spy over
    // CAGE_PARAMS (where neither key lives), and a short-circuit would hide
    // the second key from it
    when: P => (+P.gearFloats) * (+P.gearOn) > 0,
    gate: 'gearFloats',        // a switched-off part collapses to its switch
    place: { on: 'gearFloats', fore: 'fltZ', out: 'fltTrack', up: 'fltDrop', at: 'the step' },
    // (FLOATS-CLASSIC: the EDO style's bare hull and its deck board)
    sections: ['float', 'floatDeck', 'floatBare', 'floatBoard'],
    groups: [
      // G451: the Wipline preset (a starter), the details, and the family's rows; FLOATS-CLASSIC: the style, the board
      ['catalogue', ['gearFloats', 'fltPreset', 'fltStyle', 'fltDetail', 'fltRudder', 'fltPaddle', 'fltBoard', 'fltAmph']],
      ['hull', ['fltL', 'fltStep', 'fltB', 'fltH', 'fltBeta', 'fltBetaBow', 'fltBetaA', 'fltHs', 'fltAft',
                'fltAftCurve', 'fltFlat', 'fltStem', 'fltRake', 'fltNoseR', 'fltPlan', 'fltStern', 'fltFlare', 'fltMass']],
      ['placement', ['fltZ', 'fltDrop', 'fltInc', 'fltTrack']],
      ['struts', ['fltStrutR', 'fltStrutAng', 'fltFrontRing', 'fltRigFwd', 'fltSpread', 'fltSpreadAft', 'fltWires', 'fltLadder']],
    ] },

  { key: 'third', name: 'Third wheel', parent: 'gear', layer: 'gear',
    when: P => (+P.gearOn) * (1 - (+P.gearFloats || 0)) > 0, unless: ['gearFloats'],
    place: { on: 's2On',
             type: ['s2Leg', 's2Steer', 's2Brake', 's2Fair', 's2LegFair'],
             fore: 's2Z', out: 's2X', up: 's2Drop', at: 'station 2' },
    groups: [
      ['station', ['s2On', 's2Z', 's2X', 's2Leg', 's2Drop', 's2AxZ', 's2Root', 's2Anchor', 's2Brake',
                   's2Steer', ...(((typeof window !== 'undefined' && window.FLYDIY_STEER === 'new') || (typeof location !== 'undefined' && /[?&]steer=new(&|$)/.test(location.search || ''))) ? ['s2SteerDeg'] : []), 's2Sink', 's2Nose']],   // (STEER-2: the row under ?steer=new only, _cage_gear)
      ['fairing', ['s2Fair', 's2FairSkirt', 's2FairTail', 's2FairRake',
                   's2FairW', 's2FairNose', 's2FairH', 's2FairStyle', 's2FairKick', 's2LegFair', 's2LegFairTo']],
      ['blade', ['s2_beamAng', 's2_beamW', 's2_beamT', 's2_beamTaper',
                 's2_beamBow', 's2_beamRake']],
      ['linkage', ['s2_linkAng', 's2_linkSwing', 's2_linkArmW',
                   's2_linkVee', 's2_linkSpread', 's2_linkX',
                   's2_linkPanel', 's2_linkAxle', 's2_linkAxleX']],
      ['shock', ['s2_shockKind', 's2_shockAt', 's2_shockZ', 's2_shockAng',
                 's2_bungeeSpan']],
      ['oleo', ['s2_oleoAng', 's2_oleoDia', 's2_oleoCyl', 's2_oleoScissor',
                's2_oleoBrace', 's2_oleoBraceZ']],
      ['castor', ['s2_twSpringLen', 's2_twSpringDrop', 's2_twSpringW',
                  's2_twSpringT', 's2_twLeaves', 's2_twRake', 's2_twTrail',
                  's2_twLegDrop', 's2_twSteer', 's2_twSteerVis',
                  's2_twStyle', 's2_twPostLen', 's2_twPostD', 's2_twGuard', 's2_twNode']],
      // WILGA-GEAR: the station's copy of the trailing-link rows (the leg row offers the kind on the mains only)
      ['trailing link', ['s2_lvArm', 's2_lvAng', 's2_lvComp', 's2_lvTop', 's2_lvReach', 's2_lvStat', 's2_lvLegW', 's2_lvRootAng', 's2_lvBoot', 's2_lvJoint']],
      // ANGLED-LEG (WS-482): the station's copy of the angled leg's rows
      ['angled leg', ['s2_agIn', 's2_agOut', 's2_agBend', 's2_agTilt']],
      // WS-236 (the user 6 Dec: "Third wheel diameter should be in third wheel section, and maybe other parameters relative
      // to third wheel, including the type and the wheel geometry options"): every row that drives only the tail / nose wheel
      // - its diameter, its own wheel (the s2_wh* twins: absent = they follow the mains' rows), its ski, its fold, its short leg
      ['wheel', ['s2R', 's2_whProfile', 's2_whSlick', 's2_whBulge', 's2_whRibs', 's2_whRim', 's2_whRimD', 's2_whWide',
                 's2_whBolts', 's2_whCap', 's2_whValve', 's2_whBrake']],
      ['ski', ['skiT', 'skiTL', 'skiTW']],
      ['fold', ['gearFoldNose', 'gn1Ax', 'gn1Ang', 'gn2Ax', 'gn2Ang', 'gnTwist']],
      ['retraction', ['gearShortNose']],
    ] },

  // 2026-09-04 (the user: "the wheel is a child of suspension"): under the mains
  { key: 'wheels', name: 'Wheels & tyres', parent: 'mains', layer: 'gear',
    when: P => (+P.gearOn) * (1 - (+P.gearFloats || 0)) > 0, unless: ['gearFloats'],
    sections: ['spat'],
    place: { type: ['whProfile', 'whSlick', 'whRim', 'whCap', 'whBrake', 'brkHold', 'fairCons'],
             count: ['whRibs', 'whBolts'], at: 'every station' },
    groups: [
      // the radii, one per station — the wheel's own size, filed with the wheel
      ['size', ['s1R']],   // (WS-236: s2R, the third wheel's diameter, is in the third wheel's own section)
      ['carcass', ['whProfile', 'whSlick', 'whBulge', 'whRibs']],
      ['rim', ['whRim', 'whRimD', 'whWide', 'whBolts', 'whCap', 'whValve', 'whBrake', 'brkHold', 'brkCtl', 'brkLine', 'whTex', 'whTexPat', 'whTexDirt']],
      ['boom wheels outboard', ['twBoomOut']],   // CAR-4
      ['V tip wheels', ['vtWheels', 'vtD', 'vtWide', 'vtFork', 'vtCastor', 'vtBar', 'vtBarAt']],   // LAZAIR: under a V hung down (LAZAIR-TWIN: its bar)
      ['fairing build', ['fairCons']],
    ] },

  // =========================================================================
  // CABIN FIT — the crew layer (cage5): seats, controls, the dashboard and the
  // occupants. A disjoint layer over the cage; never in the mesh, the gates or the
  // OBJ.
  // =========================================================================
  // 2026-09-04 (the user: "cabin fit should definitely be in cabin")
  { key: 'fit', name: 'Cabin fit', parent: 'cabin', layer: 'crew' },

  { key: 'seats', name: 'Seats', parent: 'fit', layer: 'crew',
    // SEATS (2026-11-02, the user: "a couple of configurable colors ... base, accent and seam"): the base upholstery
    // (seatTrim, the section since G332), the accent panels, the seams (piping, stitching, bindings), the frame / shell
    sections: ['seatTrim', 'seatAccent', 'seatSeam', 'seatFrame'],
    when: P => +P.crewOn,
    place: { type: ['seatType', 'seatLayout'], fore: 'seatZ', up: 'seatH',
             at: 'on the cabin floor' },
    groups: [
      ['seating', ['seatType', 'seatLayout', 'pilotRear', 'seatZ', 'seatH', 'seatRake',
                   'seatTilt', 'seatW', 'seatGap']],
      // G180: the passenger seats' own set (every seat in a passenger bay)
      ['passenger seats', ['paxSeatType', 'paxSeatZ', 'paxGap', 'seat2H', 'seat2Rake', 'seat2Tilt']],
    ] },

  { key: 'controls', name: 'Controls', parent: 'fit', layer: 'crew',
    when: P => +P.crewOn,
    sections: ['cabFloor'],                 // G2795: the floor's boards (its rows are here)
    groups: [
      ['pitch & roll', ['ctlRuns', 'ctlStick', 'stickX', 'stickY', 'stickZ', 'yokeGap', 'yokeH', 'stickLen', 'stickCrank', 'steerD', 'steerRake', 'steerReach']],
      ['throttle', ['ctlThr', 'thrX', 'thrY', 'thrZ', 'thrLen']],
      ['rudder', ['ctlPed', 'pedalZ', 'pedalH', 'pedalSpread', 'pedalAngle']],
      ['console', ['consoleOn', 'conFit', 'conW', 'conH', 'conL', 'conZ', 'flapCon', 'hbCon']],   // WS-497: its size
      ['flaps', ['flapCtl', 'flapX', 'flapZ', 'flapY', 'flapS']],            // G335, T2.3 (18); WS-497
      ['trim wheel', ['trimX', 'trimY', 'trimZ', 'trimS']],         // G331; WS-497
      ['parking brake', ['parkX', 'parkY', 'parkZ', 'parkS']],      // G2791; WS-497
      ['fuel selector', ['fselX', 'fselY', 'fselZ', 'fselS']],      // G2791; WS-497
      ['airbrake handle', ['abrX', 'abrY', 'abrZ', 'abrS']],        // WS-497
      ['hand brake', ['hbX', 'hbY', 'hbZ']],                        // WS-497
      ['gear selector', ['gearLX', 'gearLY']],                      // WS-497
      ['ski box', ['skiX', 'skiY']],                                // WS-497
      ['water rudders knob', ['wrudX', 'wrudY', 'wrudZ']],   // WS-496 (only with its option)
      ['tailwheel lock knob', ['twlockX', 'twlockY', 'twlockZ']],   // WS-496 (only with its option)
      ['water dump knob', ['dumpX', 'dumpY', 'dumpZ']],   // WS-496 (only with its option)
      ['gear emergency knob', ['gearEmgX', 'gearEmgY', 'gearEmgZ']],   // WS-496 (only with its option)
      ['tow release knob', ['towX', 'towY', 'towZ']],   // WS-496 (only with its option)
      ['floor', ['floorOn']],                 // G331 (WS-010: its heights are the Cabin's)
    ] },

  { key: 'cockpit', name: 'Cockpit & dash', parent: 'fit', layer: 'cage',
    // TWO SECTIONS, ONE PART: the dashboard's facia and its padded shell are
    // separately paintable (2026-09-04) but they are not two things to click
    // on — the part is still the dash.
    sections: ['dash', 'dashFace'],
    place: { on: 'intDash', fore: 'dashBack', len: 'dashDepth',
             high: 'dashLip', at: 'off the windscreen base' },
    groups: [
      ['dashboard', ['intDash', 'instPod', 'dashHood', 'dashBack', 'dashLip', 'dashDepth',
                     'dashCrown', 'dashCrownS', 'dashStyle', 'dashLegs']],
      ['crease', ['dashCrease'], EXPERT],
    ] },

  // THE SHOULDER (G325): the sill trim — one L-section sheet per flank from
  // the dash aft, its own part because it is one thing to click on and one
  // switch to take away; the rows are its four dimensions and its run.
  { key: 'shoulder', name: 'Sill shoulder', parent: 'fit', layer: 'cage',
    sections: ['shoulder'],
    when: P => +P.shoulderOn, gate: 'shoulderOn',
    place: { on: 'shoulderOn', at: 'along the window sill, from the dash aft' },
    groups: [
      ['shoulder', ['shoulderOn', 'shoulderW', 'shoulderH', 'shoulderT',
                    'shoulderLip', 'shoulderRun']],
    ] },

  // THE DOOR INNER PANEL (G3xx): its own part under the fit, off by default
  { key: 'doorPanel', name: 'Door panel', parent: 'fit', layer: 'cage',
    sections: ['doorPanel'],
    when: P => +P.doorPanelOn && (+P.doorOn || +P.doorPax), gate: 'doorPanelOn',
    place: { on: 'doorPanelOn', at: 'inside each door, from the shoulder to the sill' },
    groups: [
      ['door panel', ['doorPanelOn', 'doorPanelT', 'doorPanelGap', 'doorPanelMargin',
                      'doorPanelPocket']],
    ] },

  // CABIN-INTERIOR (the user 2-3 Nov, the cabin's top half "seen through windows"): the headliner and the upper wall
  // trim (the liner's ceiling and walls split into their own sections, off by default), paintable like the seats
  { key: 'headliner', name: 'Headliner & trim', parent: 'fit', layer: 'cage',
    sections: ['headliner', 'cabWall'],
    when: P => +P.intOn,
    place: { on: 'hdlOn', at: 'the cabin ceiling and its walls above the sill' },
    groups: [
      ['headliner', ['hdlOn', 'hdlDepth', 'wallTrimOn', 'ohConsoleOn']],
    ] },

  { key: 'crew', name: 'Crew', parent: 'fit', layer: 'crew',
    when: P => +P.crewOn,
    groups: [
      // G180: the cockpit's occupants and the two poses (a passenger bay's
      // occupancy is the bay's own row, see the Passenger bay part)
      // G3700: the pilot is the racer (no select); the co-pilot picks
      ['aboard', ['pilOn', 'cabOcc', 'cabWho']],
      ['pilot pose', ['pilElbows', 'pilKnees', 'pilRecline',
                      'pilHandGrip', 'pilFist', 'pilStickFwd', 'pilSitZ', 'pilSitY', 'pilIdle']],
      ['hands', ['pilHandsApart', 'pilFistL', 'pilFistR', 'pilGripL', 'pilGripR']],   // G2797
      ['passenger pose', ['paxRecline', 'paxSitZ', 'paxSitY', 'paxFeetOn', 'paxFeetZ',
                          'paxFeetY', 'paxFeetX', 'paxIdle']],
    ] },

  // LIGHTS ARE A CABIN FITTING and not a fuselage one, because the thing you
  // actually interact with is the SWITCH: the row of throws and dimmers under
  // the instruments belongs with the seats and the controls. The lamps
  // themselves are hung all over the aeroplane, which is exactly why they are
  // one part rather than nine — a light is a circuit, not a place.
  { key: 'lights', name: 'Lights', parent: 'fit', layer: 'light',
    when: P => +P.lightOn, gate: 'lightOn',
    groups: [
      ['fitted', ['lightOn', 'lightSw']],
      // G2796: each light on its own
      ['fitted, one by one', ['li_navFit', 'li_beaconFit', 'li_taxiFit', 'li_landFit',
                              'li_floodFit', 'li_instrFit', 'li_pedalFit', 'li_paxFit']],
      ['outside (switches)', ['li_taxi', 'li_beacon', 'li_land', 'li_nav']],
      ['inside (dimmers)', ['li_flood', 'li_instr', 'li_pedal', 'li_pax']],
      // the wing bay is the lights' own geometry: where it is cut, how big it
      // is, how deep the box behind it goes, and how big the lamp in it is
      ['the wing bay', ['li_plane', 'li_baySide', 'li_bayFrac', 'li_bayHalf', 'li_bayChord',
                        'li_bayDepth', 'li_lampSize']],
      ['lamp fairings', ['li_podLen', 'li_podGirth', 'li_reflect']],
      ['the navigation lights', ['li_navSpan', 'li_navChord', 'li_navRise']],
      ['the beacon', ['li_beaconRpm', 'li_beaconSink']],
      // COMMS-SECTION: the skin beacon (GEN_ACCESS `beacon`, drawn by the fittings' layer where no fin carries one)
      ['the beacon on the skin', ['accBeacon'].concat(accHand(ACC_LIGHT_KEYS))],
      ['the beacon on the skin, fine', accFine(ACC_LIGHT_KEYS), EXPERT],
    ] },

  // THE INSTRUMENTS (the panel arc, session 2). A LIST, not a set of
  // sliders — the tier, the units, which dials, the electrics, the radios,
  // and the bill they add up to — so it takes the energy part's door: a
  // global that owns its column whole (`panel: 'CAGE_PANEL'`, tools/
  // _cage_panel.js) and writes `spec.systems` through GARAGE_SPEC. No
  // `when`, no `groups`, no sections: GATE PARTS' parameter rules are
  // untouched and its section 8 checks the door. Session 3 gives the
  // layer its geometry (the dials themselves, `edGauge_*`).
  { key: 'instruments', name: 'Instruments', parent: 'fit', layer: 'panel',
    panel: 'CAGE_PANEL' },

  // COMMUNICATIONS (COMMS-SECTION, 8 Nov). The radios' aerials, one group per radio in GEN_COMMS' order (COM 1, NAV,
  // Transponder): where each blade or wire stands. The radios themselves are still chosen in Instruments (the dash is
  // laid out from them); a radio not fitted draws no aerial and its rows hide (the fittings' own `when`). Cosmetic
  // today - the set is what a working radio reads later. The layer is the fittings' (the aerials are drawn there).
  { key: 'comms', name: 'Communications', parent: 'fit', layer: 'access',
    when: P => +P.accAerials, gate: 'accAerials',   // (not accOn: Fittings' own switch may not hide another part - GATE PARTS)
    groups: [['fitted', ['accAerials']]].concat(COMMS_SET.map(r => [r.label + ' aerial', accHand([r.aerial])]))
      .concat([['fine placement', accFine(COMMS_AERIALS), EXPERT]]) },

  // THE FURNISHING (G2806, AVIONICS-GPS phase 2; the user, 11 Oct: "cabin furnishing accounted accurately, its own
  // row"). The seats' kind and the cabin's trim as billed choices, through the same door as the Instruments
  // (`panel: 'CAGE_FURNISH'`, tools/_cage_furnish.js, writing `spec.outfit`); the bill they add up to is the
  // ledger's own `furnish` row. No parameters, no sections: the seats themselves are the crew layer's.
  { key: 'furnishing', name: 'Furnishing', parent: 'fit', layer: 'crew',
    panel: 'CAGE_FURNISH' },

  // =========================================================================
  // BUILD — what is true of the aeroplane rather than of one of its parts.
  // Scale is here and not on the fuselage because it is the recalibration
  // tool, not a design parameter (G28's ruling); balance is here because the
  // CG and the prop circle are whole-aeroplane facts the gear reads.
  // =========================================================================
  // HIDDEN (G2760, the user's slider review: "The 'build' section should be
  // completely hidden at this stage, that was dev activity"). The editor
  // keeps the assembly and its parts out of the tree and out of the root's
  // column; the rows stay claimed (GATE PARTS) and keep loading and saving.
  { key: 'build', name: 'Build', parent: null, hidden: true },

  { key: 'balance', name: 'Balance & stance', parent: 'build', layer: 'gear',
    groups: [
      ['centre of gravity', ['cgZ', 'cgY']],
      ['propeller circle', ['propR', 'propZ']],
      ['stance', ['gearSit']],
    ] },

  { key: 'poly', name: 'Polycount', parent: 'build',
    groups: [
      ['seals', ['rimSides', 'rimArc']],
      ['layers', ['cw_detail', 'engDetail', 'eng_screws', 'tailRimN']],
    ] },

  { key: 'scale', name: 'Scale', parent: 'build',
    groups: [['size', ['planeScale'], EXPERT]] },
];

// ---------------------------------------------------------------------------
// Derived helpers. Kept here rather than in the panel so the gate checks the
// same walk the UI does.
// ---------------------------------------------------------------------------
const partByKey = {};
for (const p of CAGE_PARTS) partByKey[p.key] = p;

// every param key this part claims, placement included (placement re-presents
// rows the part already owns — it never introduces one)
function cagePartParams(p) {
  const out = [];
  for (const g of (p.groups || [])) for (const k of g[1]) out.push(k);
  return out;
}

// the parts under a key, depth-first, INCLUDING it — what the inspector shows
// when an assembly or the root is selected ("the top layer where everything is
// visible"). The root returns everything.
function cagePartsUnder(key) {
  const out = [];
  const walk = k => {
    const p = partByKey[k];
    if (p && !p.root) out.push(p);
    for (const c of CAGE_PARTS) if (c.parent === k) walk(c.key);
  };
  if (key === 'craft' || !partByKey[key]) {
    for (const c of CAGE_PARTS) if (c.parent === null && !c.root) walk(c.key);
  } else walk(key);
  return out;
}

// which part owns a mesh section name (G79's raycast, and the tint)
const sectionOwner = {};
for (const p of CAGE_PARTS)
  for (const s of (p.sections || [])) sectionOwner[s] = p.key;

// THE SECTIONS THAT DIVIDE BY STATION — and the two questions that asks, put
// in two tables because they have different answers.
//
// CAGE_ZONED     what a SELECTION of a bay is cut to. Select the Cabin and
//                you get the cabin's covering and the cabin's seals, not the
//                whole aeroplane's. Selecting the Fuselage names every bay
//                under it and the zones partition the skin, so that selection
//                asks for all of it by saying so rather than by an exception.
// CAGE_ZONE_PICK what a CLICK asks the station before it asks the material.
//                Only where the material answer is useless on its own: `body`
//                is owned by the Fuselage ASSEMBLY, so "which material did I
//                strike" answers "the whole aeroplane" and the station is the
//                only thing that can narrow it. A seal is NOT in here — the
//                material still answers, because `window joints` is a real
//                part with its own rows, and clicking a bead should get you
//                to them the same way clicking a pane gets you to the window
//                ("it is still OK to get straight to the windows" — the user).
//
// THE LONGERONS DIVIDE TOO, and that reversed a ruling made one revision
// earlier. `waistband`, `ceilingLoop` and `floorLoop` are one rail each
// running the whole length of the aeroplane, and the first cut left them
// whole for exactly that reason — a rail cut at every pillar is six pieces of
// one stringer. The user's answer (and it is the better one): "the whole
// rings and longerons cause an issue. I don't think they should be directly
// selectable. The longerons should be part of either the cabin, or the
// passenger bay, or the nose, or the boom towards the tail." A rail is a
// THROUGH-RUNNING member, so pointing at one never means the rail — it means
// the bay you are pointing at. That is the difference from a SEAL, which is a
// bead round one window and can be meant on its own; the two are in different
// tables for that reason and not by accident.
//
// The glazing does not divide: a window is its own section, in one bay,
// already.
const CAGE_ZONED = new Set(['body', 'joint',
                            'waistband', 'ceilingLoop', 'floorLoop']);
const CAGE_ZONE_PICK = new Set(['body',
                                'waistband', 'ceilingLoop', 'floorLoop']);

// which part is which body zone (the other half of sectionOwner)
const zoneOwner = {};
for (const p of CAGE_PARTS) if (p.zone) zoneOwner[p.zone] = p.key;

// which part claims a param key (the badges, and the gate's coverage check)
const paramOwner = {};
for (const p of CAGE_PARTS)
  for (const k of cagePartParams(p)) if (!(k in paramOwner)) paramOwner[k] = p.key;

// the expert flag for a group, by [partKey, groupName]
const expertGroup = {};
for (const p of CAGE_PARTS)
  for (const g of (p.groups || []))
    if (g[2] === EXPERT) expertGroup[p.key + '/' + g[0]] = 1;

// ENGINES (the user, 20 Dec: "Engines should just be called 1 and 2 and 3, etc, and their mounting point chosen there ...
// define their mounting points, and generate their own tree with cowls and propellers"): THE LIST HAS ONE ENTRY PER ENGINE.
// Engine n (from 1) is a node; its cowl and its propeller are its children, in the tree and in the rows. Engine 1 wears the
// aeroplane's own rows (cowlOn, cw_*, eng_*). Every other engine is IDENTICAL to another one until it is told otherwise:
// 'eu<n>_own' 1, and then 'eu<n>_<row>' stands for <row> on it.
//   the list absent ('engFree' below 2): the nodes are derived from engMount and its rows, to the bit - a preset
//   'engFree' 2: engine n stands at 'eu<n>_kind' (ENG_KINDS' index). 'eu<n>_pair' says whose mounting point it shares:
//     absent = its own ('eu<n>_push' 1 = it pushes, and 'eu<n>_<row>' for UNIT_PLACE); 1 = the other side of the engine
//     before it; 2 = behind the engine whose mounting point it is, pushing. The engines of one mounting point stand together
//     in the list: left, right, behind left, behind right
// Flat keys and not a nested list: the cage is saved, loaded, undone, hashed and change-tracked (CAGE_CHAIN) one key at a
// time. engMount stays written beside the list, as what the BODY needs to know (freeMount); another engMount is a preset
// picked, and the list gives way to it (unitsReconcile).
// A MOUNTING POINT (engUnitsOf) is what the drawing and the flight model read: its kind, mirrored or not, puller / pusher /
// both, its stations; `n` the index of its first engine. Worked out from the nodes, never saved.
const ENG_KIND_NAMES = { nose: 'nose', back: 'back', pylonBody: 'pylon on the fuselage', pylonWing: 'pylon on the wing',
                         wing: 'wing', fin: 'fin' };
const ENGINES_MAX = 20;
const UNIT_KINDS = ['nose', 'back', 'pylonBody', 'pylonWing', 'wing', 'fin'];
const UNIT_PLACE = ['engAim', 'engNacAt', 'engNacAt2', 'engNacOver', 'engNacLift', 'engRotate', 'engSparMount', 'engBlockZ', 'engBlockY',
                    'engPylonH', 'engPylonAt', 'engPylonAft', 'engPylonFwd', 'engPylonForm', 'engPylonFair', 'engPylonTube',
                    'engFinAt', 'engFinFwd', 'engTilt', 'engY'];
const UNIT_PLACE_SET = new Set(UNIT_PLACE);
const NODE_HEAD = ['kind', 'pair', 'push'];
const unitsFree = P => !!(P && +P.engFree > 1);
const unitKey = (i, row) => 'eu' + (i + 1) + '_' + row;                     // (i: the engine's index, from 0)
const UNIT_KEY_RE = /^eu(\d+)_(.+)$/;
const hasUnit = (P, i) => P[unitKey(i, 'kind')] != null;
// what each kind can be: nose, back and fin never mirrored, a wing always (the aeroplane flies wing engines in pairs)
const kindMirror = k => k === 'wing' ? [true] : k === 'pylonBody' || k === 'pylonWing' ? [false, true] : [false];
const kindStacks = k => k === 'nose' || k === 'fin' ? ['pull'] : k === 'back' ? ['push'] : ['pull', 'push', 'both'];
const kindStart = k => k === 'pylonBody' ? 'push' : kindStacks(k)[0];       // (behind the wing: it pushes, the Icon's)
// the list as it stands: an entry an engine - { kind, pair, push, lead (the index whose mounting point it is), rear }
function freeNodes(P) {
  const L = [];
  for (let i = 0; i < ENGINES_MAX && hasUnit(P, i); i++) {
    const pair = i ? Math.round(+P[unitKey(i, 'pair')] || 0) : 0, b = L[i - 1];
    const lead = pair ? b.lead : i;
    L.push({ kind: pair ? L[lead].kind : UNIT_KINDS[Math.round(+P[unitKey(i, 'kind')] || 0)] || 'nose', pair, lead,
             push: +P[unitKey(i, 'push')] > 0, rear: pair === 2 || (pair === 1 && b.rear) });
  }
  return L;
}
function freeUnits(P) {
  const L = freeNodes(P), out = [];
  L.forEach((e, i) => { if (!e.pair) out.push(freeUnit(P, i, L.slice(i).filter(q => q.lead === i))); });
  return out;
}
function freeUnit(P, i, G) {
  const place = r => { const v = P[unitKey(i, r)]; return v == null ? P[r] : v; };
  const kind = G[0].kind, mir = kindMirror(kind), st = kindStacks(kind);
  const mirror = mir.length > 1 ? G.some(q => q.pair === 1) : mir[0];
  const want = G.some(q => q.rear) ? 'both' : G[0].push ? 'push' : 'pull', stack = st.includes(want) ? want : st[0];
  const aim = { engAim: stack === 'push' ? 2 : 1 };
  const u = { kind, mirror, stack, count: 1, free: true, carrier: 'direct', n: i };
  if (kind === 'nose') u.src = { mount: 0 };
  else if (kind === 'back') u.src = { mount: 1 };
  else if (kind === 'fin') { u.src = { mount: 8 }; if (+place('engFinFwd') > 0) u.carrier = 'nacelle'; }
  else if (kind === 'wing') {
    u.carrier = 'nacelle'; u.at = [+place('engNacAt') || 0.35];
    u.src = { mount: 3, rows: Object.assign(aim, { engNacOver: +place('engNacOver') === 1 ? 1 : 0, engNacLift: 0 }), each: 'engNacAt', both: stack === 'both' };
  } else {
    u.carrier = Math.round(+place('engPylonForm') || 0) === 1 || (mirror && kind === 'pylonBody') ? 'pylon' : 'pylon2';
    if (!mirror) u.src = { mount: 2, rows: Object.assign(aim, { engPylonAt: kind === 'pylonBody' ? 1 : 0 }), both: stack === 'both' };
    else {
      u.at = [+place('engNacAt') || 0.35];
      u.src = { mount: 3, rows: Object.assign(aim, kind === 'pylonBody' ? { engNacOver: 2 } : { engNacOver: 1, engNacLift: Math.max(0.05, +place('engNacLift') || 0.30) }),
                both: stack === 'both' };
    }
  }
  return u;
}
// the mounting points a preset stands for (engMount: one shape each, the drawing's old switch)
function presetUnits(P) {
  const mount = Math.round(+P.engMount || 0), aim = Math.round(+P.engAim || 0);
  const nose = () => ({ kind: 'nose', carrier: 'direct', mirror: false, stack: 'pull', count: 1, src: { mount: 0 } });
  const back = () => ({ kind: 'back', carrier: 'direct', mirror: false, stack: 'push', count: 1, src: { mount: 1 } });
  // the pylon over the wing (mount 2): on the roof behind the cabin (engPylonAt 1) or on the wing; V legs or one blade
  const pylon = stack => ({ kind: Math.round(+P.engPylonAt || 0) === 1 ? 'pylonBody' : 'pylonWing',
                            carrier: Math.round(+P.engPylonForm || 0) === 1 ? 'pylon' : 'pylon2', mirror: false, stack, count: 1 });
  // the wing pair (mount 3): in the wing, on its top skin (engNacOver 1), lifted on a pylon (+ engNacLift), or on the
  // rear fuselage's stubs (engNacOver 2)
  const wing = (count, at) => {
    const ov = Math.round(+P.engNacOver || 0), lifted = ov === 1 && Math.max(0, +P.engNacLift || 0) > 0.02;
    return { kind: ov === 2 ? 'pylonBody' : lifted ? 'pylonWing' : 'wing', carrier: ov === 2 || lifted ? 'pylon' : 'nacelle',
             mirror: true, stack: aim === 2 ? 'push' : 'pull', count, at, src: { mount: 3 } };
  };
  switch (mount) {
    case 1: return [back()];
    case 2: return [Object.assign(pylon(aim === 1 ? 'pull' : 'push'), { src: { mount: 2 } })];
    case 3: return [wing(1, [+P.engNacAt || 0.35])];
    case 4: return [nose(), back()];
    case 5: return [nose(), wing(1, [+P.engNacAt || 0.35])];
    case 6: {
      const inner = +P.engNacAt || 0.30, outer = Math.max(inner + 0.10, +P.engNacAt2 || 0.62);
      return [Object.assign(wing(2, [inner, outer]), { src: { mount: 3, each: 'engNacAt' } })];
    }
    case 7: return [Object.assign(pylon('both'), { src: { mount: 2, both: true } })];
    case 8: return [{ kind: 'fin', carrier: +P.engFinFwd > 0 ? 'nacelle' : 'direct', mirror: false, stack: 'pull', count: 1,
                      src: { mount: 8 } }];
    default: return [nose()];
  }
}

function engUnitsOf(P) {
  P = P || {};
  if (unitsFree(P)) { const L = freeUnits(P); if (L.length) return L; }
  let n = 0;
  return presetUnits(P).map(u => { u.n = n; n += unitEngines(u); return u; });
}
// the engines a mounting point stands for: per side x the sides x two for a push-pull
const unitEngines = u => Math.max(1, Math.round(+u.count || 1)) * (u.mirror ? 2 : 1) * (u.stack === 'both' ? 2 : 1);
const engineCount = P => engUnitsOf(P).reduce((n, u) => n + unitEngines(u), 0);
// THE ENGINES, one entry each, whatever the list is: { kind, pair, lead, rear, push, at (its station), unit (its mounting point) }
function engNodes(P) {
  const out = [];
  for (const u of engUnitsOf(P)) {
    const per = Math.max(1, Math.round(+u.count || 1));
    for (let k = 0; k < per; k++) {                                         // (a preset's four: a mounting point a station)
      const lead = out.length, e = o => out.push(Object.assign({ kind: u.kind, lead, rear: false, pair: 0, push: u.stack === 'push', unit: u, at: u.at ? u.at[k] : null }, o));
      e(); if (u.mirror) e({ pair: 1 });
      if (u.stack === 'both') { e({ pair: 2, rear: true, push: true }); if (u.mirror) e({ pair: 1, rear: true, push: true }); }
    }
  }
  return out;
}
const leadOf = (P, i) => { const e = engNodes(P)[i]; return e ? e.lead : i; };
// WHO AN ENGINE IS IDENTICAL TO, until it is its own: the other side of a pair the side before it, the one behind the one in
// front of it, every other engine Engine 1
const copyOf = (P, i) => { const e = engNodes(P)[i]; return !(i > 0) || !e ? 0 : e.pair === 1 ? i - 1 : e.pair === 2 ? e.lead : 0; };
const unitOwns = (P, i) => i > 0 && !!(P && +P[unitKey(i, 'own')] > 0);
const propOwns = (P, i) => unitOwns(P, i) && +P[unitKey(i, 'propOwn')] > 0;
// the engine whose rows engine i wears: itself, or the first one up its copies that has its own (0 = the aeroplane's rows)
const anyOwn = P => { for (let i = 1; i < ENGINES_MAX; i++) if (unitOwns(P, i)) return true; return false; };
const wears = (P, i) => { if (!(i > 0) || !anyOwn(P)) return 0; while (i > 0 && !unitOwns(P, i)) i = copyOf(P, i); return i; };
// the engMount a list leaves beside itself: the ends it closes first, then what hangs on the wing
function freeMount(P) {
  const L = freeUnits(P).map(u => u.src.mount), h = m => L.includes(m);
  return h(0) && h(1) ? 4 : h(0) ? (h(3) ? 5 : 0) : h(1) ? 1 : h(3) ? 3 : h(2) ? 2 : h(8) ? 8 : 0;
}
// does an engine stand on the wing (the cowl and the engine layers place those again over the wing this build draws)
const unitsOnWing = P => unitsFree(P) ? engUnitsOf(P).some(u => u.src && (u.src.mount === 2 || u.src.mount === 3))
                                      : [2, 3, 5, 6, 7].includes(Math.round(+(P && P.engMount) || 0));
// AN ENGINE'S OWN P: the aeroplane's rows with its mounting point's and its own look's laid over (CAGE_CHAIN.over, so the
// chain records the rows read and not a copy of all); P itself when it has neither. UNIT_LOOK: the rows an engine may own -
// the cowl's part. The engine's type is the aeroplane's.
// PROPELLER n (the user, 21 Dec: "propeller 2 still can't get updated on its own"): an engine of its own look may have its
// own PROPELLER too - 'eu<n>_propOwn' 1, and then 'eu<n>_<row>' stands for the propeller part's rows on it (PROP_LOOK:
// the disc, the blades, the pitch, the cone and the design point; not 'propOn', fitted or not is the aeroplane's).
// Propeller 1's pitch is a view of spec.prop.pitch (_cage_eng.js, never saved); a further propeller's own is a row of
// its own, 'eu<n>_propPitch' (the pitch row's index), saved like the others. Without propOwn it is IDENTICAL to the propeller of the engine it copies, to the bit: every saved
// card reads as before. The flight model flies each propeller as drawn (the join's engines[k].prop, 60_gen_spec engProps)
const unitLook = () => cagePartParams(partByKey.cowl);
const propLook = () => cagePartParams(partByKey.prop).filter(k => k !== 'propOn');
function unitP(P, i, over) {
  const free = unitsFree(P) && hasUnit(P, i), own = wears(P, i);
  if (!own && !free) return P;
  const o = {};
  if (free) {
    const l = leadOf(P, i), u = freeUnits(P).find(q => q.n === l), src = u.src;
    for (const row of UNIT_PLACE) { const v = P[unitKey(l, row)]; if (v != null) o[row] = v; }
    Object.assign(o, src.rows || {}, { engMount: src.both && src.mount === 2 ? 7 : src.mount, unitKind: u.kind, unitCount: 1, unitMirror: u.mirror ? 1 : 0 });
  }
  // (a stored null is the engine's own ABSENT: the row at its default or following, whatever Engine 1's is set to later; a
  // row it does not carry is the one's it was a copy of)
  const chain = []; for (let k = own; k > 0; k = wears(P, copyOf(P, k))) chain.unshift(k);
  for (const k of chain) for (const row of unitLook()) { const v = P[unitKey(k, row)]; if (v !== undefined) o[row] = v === null ? undefined : v; }
  for (const k of chain) if (propOwns(P, k)) for (const row of propLook()) { const v = P[unitKey(k, row)]; if (v !== undefined) o[row] = v === null ? undefined : v; }
  return (over || ((p, x) => Object.assign({}, p, x)))(P, o);
}
// an engine beyond the first in a cowl of its own
const ownCowl = P => { const n = engineCount(P); for (let i = 1; i < n; i++) if (unitOwns(P, i) && +unitP(P, i).cowlOn) return true; return false; };
const unitKeys = (P, i) => Object.keys(P).filter(k => { const m = UNIT_KEY_RE.exec(k); return m && +m[1] === i + 1; });
// "IDENTICAL" SWITCHED OFF starts from what is drawn now: every look row at the value it wears (null for one that is absent);
// switched on again, the engine's own rows go
function unitOwn(P, i, on) {
  if (!(i > 0)) return P;
  if (!on) { for (const k of unitKeys(P, i)) { const r = UNIT_KEY_RE.exec(k)[2]; if (!NODE_HEAD.includes(r) && !UNIT_PLACE_SET.has(r)) delete P[k]; } return P; }
  // (an engine on the body that wore a nacelle's cowl: the one drawn was fitted to the body, _cage_cowl.js bodyFit)
  const N = engNodes(P), CN = typeof window !== 'undefined' && window.CAGE_NOSE;
  const F = CN && CN.fitted && N[i] && !unitOffBody(N[i]) && unitOffBody(N[copyOf(P, i)]) ? CN.fitted(i) : null;
  const B = F ? Object.assign({}, unitP(P, i), F) : unitP(P, i);
  for (const row of unitLook()) if (P[unitKey(i, row)] === undefined) P[unitKey(i, row)] = B[row] == null ? null : B[row];
  P[unitKey(i, 'own')] = 1;
  return P;
}
// PROPELLER n's "identical" switch: off, it starts from the propeller drawn on it now (every row at the value it wears);
// on again, its own rows go and it wears the propeller of the engine it copies. Only on an engine of its own look
function propOwn(P, i, on) {
  if (!(i > 0) || !unitOwns(P, i)) return P;
  if (!on) { for (const row of propLook()) delete P[unitKey(i, row)]; delete P[unitKey(i, 'propOwn')]; return P; }
  const B = unitP(P, i);
  for (const row of propLook()) if (P[unitKey(i, row)] === undefined) P[unitKey(i, row)] = B[row] == null ? null : B[row];
  P[unitKey(i, 'propOwn')] = 1;
  return P;
}
// a propeller's physics, as the join hands it on (D, blades, material): the rows it wears
const propPhys = Q => ({ D: +Q.cw_propD, blades: Math.round(+Q.cw_bladeN), material: Math.round(+Q.cw_material), pitch: Math.round(+Q.propPitch) });

// THE LIST, EDITED: read as entries, changed, written back whole (so a number is always the engine's place in the list).
// The station of a wing engine is spaced from the disc (`env`: the wing's semispan, the disc's radius, the body's half-width,
// metres; _cage_eng.js CAGE_UNIT_ENV)
function listRead(P) {
  const free = unitsFree(P), N = engNodes(P);
  return N.map((e, i) => {
    const q = { kind: e.kind, pair: e.pair, push: e.push, place: {}, look: null };
    if (!e.pair) for (const row of UNIT_PLACE) { const v = free ? P[unitKey(i, row)] : row === 'engAim' ? null : P[row]; if (v != null) q.place[row] = v; }
    if (!e.pair && !free && e.at != null) q.place.engNacAt = e.at;
    // (the boat lab's row 121, 21 Dec: a preset's lifted wing pair stands on ONE blade each side - presetUnits' 'pylon' -
    // whatever engPylonForm says, a row only the over-wing pylon reads; its list says so, or it turns V legs)
    if (!e.pair && !free && e.kind === 'pylonWing' && e.at != null && N[i + 1] && N[i + 1].pair) q.place.engPylonForm = 1;
    if (unitOwns(P, i)) { q.look = {}; for (const row of unitLook()) { const v = P[unitKey(i, row)]; if (v !== undefined) q.look[row] = v; }
      if (propOwns(P, i)) { q.prop = {}; for (const row of propLook()) { const v = P[unitKey(i, row)]; if (v !== undefined) q.prop[row] = v; } } }
    return q;
  });
}
function listWrite(P, L) {
  for (const k of Object.keys(P)) if (UNIT_KEY_RE.test(k)) delete P[k];
  // (Engine 1's look is the aeroplane's rows: an engine that becomes the first brings its own there)
  if (L[0].look) { for (const row in L[0].look) { const v = L[0].look[row]; if (v === null) delete P[row]; else P[row] = v; } L[0].look = null; }
  if (L[0].prop) { for (const row in L[0].prop) { const v = L[0].prop[row]; if (v === null) delete P[row]; else P[row] = v; } L[0].prop = null; }
  L.forEach((q, i) => {
    P[unitKey(i, 'kind')] = Math.max(0, UNIT_KINDS.indexOf(q.kind));
    if (q.pair) P[unitKey(i, 'pair')] = q.pair;
    else { if (q.push) P[unitKey(i, 'push')] = 1; for (const row in q.place) P[unitKey(i, row)] = q.place[row]; }
    if (q.look) { P[unitKey(i, 'own')] = 1; for (const row in q.look) P[unitKey(i, row)] = q.look[row]; }
    if (q.look && q.prop) { P[unitKey(i, 'propOwn')] = 1; for (const row in q.prop) P[unitKey(i, row)] = q.prop[row]; }
  });
  P.engFree = 2; P.engMount = freeMount(P);
  return P;
}
const unitsMake = P => unitsFree(P) ? P : listWrite(P, listRead(P));
// the engines of mounting point `lead`: [first, how many]
const groupOf = (L, lead) => { let n = 1; while (lead + n < L.length && L[lead + n].pair) n++; return n; };
// what an engine's rows read for the panel: its own P; a preset's is read as the list it would become
const unitRowsP = (P, i, over) => unitsFree(P) || !(i > 0) ? unitP(P, i, over) : unitP(unitsMake(Object.assign({}, P)), i, over);
// a preset picked: the list gives way; an engine's own look stays with its number, as long as the preset has that engine
function unitsClear(P) {
  for (let i = 0; i < ENGINES_MAX; i++) for (const r of NODE_HEAD.concat(UNIT_PLACE)) delete P[unitKey(i, r)];
  delete P.engFree;
  for (let i = engineCount(P); i < ENGINES_MAX; i++) for (const k of unitKeys(P, i)) delete P[k];
  return P;
}
// ...told by engMount: the list wrote the one that goes with it, so another value is a preset's
function unitsReconcile(P) {
  if (unitsFree(P) && (!hasUnit(P, 0) || Math.round(+P.engMount || 0) !== freeMount(P))) { unitsClear(P); return true; }
  return false;
}
// the next free station (of the semispan) outboard of what hangs on the wing, its disc clear by 0.10 m; null = no room left
// (`aft`: a disc turns behind the wing: on twin booms it stands outboard of them, env.boom their outer face)
const UNIT_GAP = 0.10, UNIT_TIP = 0.95;
function nextStation(P, env, skip, aft) {
  const E = env || {}, semi = E.semi || 5, R = E.R || 0.9, half = E.half || 0.5;
  let x = Math.max(half, aft && E.boom > 0 ? E.boom : 0) + R + UNIT_GAP;
  engUnitsOf(P).forEach(u => { if (u.n !== skip && u.mirror && u.at && u.kind !== 'pylonBody') x = Math.max(x, u.at[u.at.length - 1] * semi + 2 * R + UNIT_GAP); });
  return x <= UNIT_TIP * semi ? Math.max(0.15, Math.round(100 * x / semi) / 100) : null;
}
// a unit's rows when it is added, or made another kind: the boat lab's starting placements
function kindRows(kind, P, env, skip) {
  // (a pylon's engine stands its disc's radius over what carries it, so the blades clear it: the boat lab's finding by hand)
  const E = env || {}, hP = Math.round(100 * Math.max(0.45, Math.min(1.5, (E.R || 0.9) + 0.12))) / 100;
  const o = { engBlockZ: 0, engBlockY: 0, engTilt: 0, engRotate: 0, engNacOver: 0, engNacLift: kind === 'pylonWing' ? 0.30 : 0, engSparMount: 0,
              engPylonH: hP, engPylonAft: 0.15, engPylonFwd: 0, engPylonForm: kind === 'pylonBody' || kind === 'pylonWing' ? 1 : 0, engPylonFair: 2, engPylonTube: 0,
              engFinAt: 0.55, engFinFwd: 0.30 };
  if (kind === 'wing' || kind === 'pylonWing') { const at = nextStation(P, env, skip); o.engNacAt = at == null ? 0.35 : at; o.engNacAt2 = Math.min(0.9, (at || 0.35) + 0.3); }
  return o;
}
// an engine hung off the body, when Engine 1 stands on it, starts in a nacelle of its own, sized to it (fitNose 2; `pod`:
// NACELLE_POD): the nose's cowl does not fit there. Its other side, and the one behind it, are identical to it
function seedLook(P, i, pod) {
  const N = engNodes(P), e = N[i];
  if (!(i > 0) || e.pair || !unitOffBody(e) || unitOffBody(N[0])) return;
  unitOwn(P, i, true);
  const w = wearWrites(Object.assign(unitP(P, i), { cowlOn: 0 }), e, 'closed', pod);
  for (const k in w) P[unitKey(i, k)] = w[k];
}
// the kind "Add an engine" starts with: the wing when a pair has room, else the end of the body that has none, else a pylon
// (the cage files share the page's global names: a plain `nextKind` was blueprint.js's, which won in the built page)
function nextUnitKind(P, env) {
  const K = engUnitsOf(P).map(u => u.kind);
  return nextStation(P, env) != null && env && env.wing ? 'wing' : !K.includes('nose') ? 'nose' : !centreTaken(P, 'pylonBody') ? 'pylonBody' : null;
}
// (a single pylon stands on the centreline: one of them per kind, a second would stand in the first)
const centreTaken = (P, kind) => engUnitsOf(P).some(u => u.kind === kind && !u.mirror);
// why a kind cannot be picked for unit i (null = it can): one engine per end of the body, one on the fin
function kindWhyNot(P, i, kind, env) {
  if (['nose', 'back', 'fin'].includes(kind) && engUnitsOf(P).some(u => u.n !== i && u.kind === kind)) return 'there is already one';
  if (kind === 'fin' && env && env.fin === false) return 'the engine needs one fin on the centreline';
  if (kind === 'back' && env && env.aft === false) return 'the body must end at the aft bulkhead (Rod & pod, or twin booms)';
  if ((kind === 'wing' || kind === 'pylonWing') && env && env.wing === false) return 'no wing';
  return null;
}
// an engine on the nose stands on a flat front, the firewall: the presets write it (_cage_design.js engMount, noseFinish 0), and so
// does an engine put there (an aerodynamic nose has no face to carry it, and it was listed and never drawn)
const flatNose = P => { if (+P.noseFinish) P.noseFinish = 0; };
// ADD AN ENGINE: its own mounting point, at the end of the list; on the wing it is two, a side each. The answer is the new
// engine's index, or -1 (no more engines), -2 (no room)
function unitAdd(P, env, pod, kind) {
  kind = kind || nextUnitKind(P, env);
  if (!kind) return -2;
  const both = kindMirror(kind)[0], n = engineCount(P);
  if (n + (both ? 2 : 1) > ENGINES_MAX) return -1;
  if ((kind === 'wing' || kind === 'pylonWing') && both && nextStation(P, env) == null) return -2;
  const place = kindRows(kind, P, env), L = listRead(P);
  L.push({ kind, pair: 0, push: kindStart(kind) === 'push', place, look: null });
  if (both) L.push({ kind, pair: 1, place: {}, look: null });
  listWrite(P, L);
  if (kind === 'nose') flatNose(P);
  seedLook(P, n, pod);
  return n;
}
// REMOVE ENGINE i: the one behind goes alone (with its other side); any other takes its mounting point with it
function unitRemove(P, i) {
  const L = listRead(P), e = engNodes(P)[i];
  if (!e) return false;
  const n = groupOf(L, e.lead), at = e.rear ? L.findIndex((q, k) => k > e.lead && q.pair === 2) : e.lead, m = e.rear ? n - (at - e.lead) : n;
  if (L.length - m < 1) return false;
  L.splice(at, m);
  listWrite(P, L);
  return true;
}
// one of an engine's choices set, for its mounting point: 'kind', 'push', 'mirror' (one each side), 'behind' (one behind it)
function unitSet(P, i, what, v, env, pod) {
  const l = leadOf(P, i), was = engUnitsOf(P).find(u => l >= u.n && l < u.n + unitEngines(u));
  const rows = what === 'kind' ? kindRows(v, P, env, l) : null, L = listRead(P), e = L[l], n = groupOf(L, l);
  const G = L.slice(l, l + n), twin = G.some(q => q.pair === 1), rear = G.some(q => q.pair === 2);
  let wantTwin = twin, wantRear = rear;
  if (what === 'kind') {
    const st = kindStacks(v), mi = kindMirror(v);
    for (const q of G) q.kind = v;
    if (rear && !st.includes('both')) wantRear = false;
    const stack = rear ? 'both' : e.push ? 'push' : 'pull';
    if (!st.includes(stack) || stack === kindStart(was.kind)) { e.push = kindStart(v) === 'push'; }
    if (!mi.includes(twin)) wantTwin = mi[0];
    Object.assign(e.place, rows);
  } else if (what === 'push') e.push = !!v;
  else if (what === 'mirror') wantTwin = !!v;
  else if (what === 'behind') { wantRear = !!v; if (v) e.push = false; }
  const F = G.find(q => q.pair === 1 && G.indexOf(q) === 1), B = G.findIndex(q => q.pair === 2), mk = pair => ({ kind: e.kind, pair, place: {}, look: null });
  const N = [e]; if (wantTwin) N.push(F || mk(1));
  if (wantRear) { N.push(B > 0 ? G[B] : mk(2)); if (wantTwin) N.push((B > 0 && G[B + 1]) || mk(1)); }
  if (L.length - n + N.length > ENGINES_MAX) return P;
  L.splice(l, n, ...N);
  listWrite(P, L);
  const U = engUnitsOf(P).find(u => u.n === l), turned = what !== 'mirror';
  if (what === 'kind' && l > 0 && unitOffBody(U) !== unitOffBody(was)) { unitOwn(P, l, false); seedLook(P, l, pod); }
  if (what === 'kind' && v === 'nose') flatNose(P);
  if (turned && U.stack !== 'push' && U.kind === 'pylonBody') {   // (its blades turn ahead of the mount: behind the wing still)
    // (and behind the disc of an engine on the back of the body, whose plane it would share)
    const need = Math.round(100 * Math.min(1.5, ((env && env.len) || 0.9) + (engUnitsOf(P).some(u => u.kind === 'back') ? 0.50 : 0.15))) / 100;
    if (!(+P[unitKey(l, 'engPylonAft')] >= need)) P[unitKey(l, 'engPylonAft')] = need;
  }
  if (turned && U.stack !== 'pull' && env && env.boom > 0 && U.kind === 'wing') {
    const x = (env.boom + (env.R || 0.9) + UNIT_GAP) / (env.semi || 5);
    if (!(+P[unitKey(l, 'engNacAt')] >= x)) P[unitKey(l, 'engNacAt')] = Math.min(0.9, Math.ceil(100 * x) / 100);
  }
  P.engMount = freeMount(P);
  return P;
}

// WHAT AN ENGINE WEARS, as one choice over the cowl's own rows (the user: "they should simply be presets in the global
// flexible system"): read back from the rows - so it always says what is drawn - and written into them. On the body (the
// nose, the aft bulkhead) there is a cowl or none; off it the cowl can close into a nacelle, its end shut or open to the
// air. `pod` is the starting shape of a nacelle (the boat lab's: _cage_design.js NACELLE_POD), written only when there was
// none before; its size is the engine's (fitNose 2 off the body: _cage_cowl.js nacelleOfEngine)
const WEAR_KINDS = [['none', 'no cowl'], ['cowl', 'a cowl'], ['closed', 'a cowl and a nacelle, closed'], ['open', 'a cowl and a nacelle, open to the air']];
const unitOffBody = u => !!u && !['nose', 'back'].includes(u.kind);
function wearKind(Q, u) {
  if (!+Q.cowlOn) return 'none';
  if (!unitOffBody(u) || Math.round(+Q.cw_aftMode || 0) !== 1) return 'cowl';
  return +Q.cw_inletOn ? 'open' : 'closed';
}
function wearWrites(Q, u, kind, pod) {
  if (kind === 'none') return { cowlOn: 0 };
  if (kind === 'cowl') return unitOffBody(u) ? { cowlOn: 1, cw_aftMode: 0 } : { cowlOn: 1 };
  const was = wearKind(Q, u), o = { cowlOn: 1, cw_aftMode: 1, cw_inletOn: kind === 'open' ? 1 : 0 };
  if (was === 'none' || was === 'cowl') Object.assign(o, pod || {}, { fitNose: 2, cw_aftMode: 1 });
  if (kind === 'open') { o.cw_inletW = Math.max(0.5, +Q.cw_inletW || 0); o.cw_inletH = Math.max(0.5, +Q.cw_inletH || 0); }
  return o;
}
// THE TREE: the Powerplant holds the engines, Engine n its Cowl n and its Propeller n. Engine 1's three parts are the table's
// own (they hold the aeroplane's rows); refreshUnitParts(P) splices the further engines' in, after it and before the fuel, and
// returns the list's signature. A further engine's cowl and propeller are there once it is no longer identical to another.
// None of them claims a row: an engine's cowl shows the cowl part's rows, the same widgets, scoped to it (_cage_ui.js setUnit)
const unitPart = p => Object.assign({}, partByKey.cowl, { key: p.key, name: p.name, ofUnit: p.unit, panel: null });
// PROPELLER n's rows: the propeller part's, scoped to its engine (_cage_ui.js rowKey), less 'fitted'
const unitPropPart = p => Object.assign({}, partByKey.prop, { key: p.key, name: p.name, ofUnit: p.unit, panel: null, gate: null,
  groups: partByKey.prop.groups.map(g => [g[0], g[1].filter(k => k !== 'propOn')].concat(g.slice(2))).filter(g => g[1].length) });
const UNIT_TUNING = ['engNacAt', 'engNacOver', 'engNacLift', 'engRotate', 'engPylonH', 'engPylonAft', 'engPylonFwd', 'engPylonForm', 'engPylonFair',
                     'engPylonTube', 'engSparMount', 'engFinAt', 'engFinFwd', 'engBlockZ', 'engBlockY', 'engY', 'engTilt'];
const unitTuning = p => ({ key: p.key, name: p.name, parent: 'power', layer: 'eng', ofUnit: p.unit || 0, groups: [['position', UNIT_TUNING]] });
const unitPartKey = (i, what) => i > 0 ? (what || 'engine') + '#' + (i + 1) : what || 'engine';
let unitSig = '';
function refreshUnitParts(P) {
  const N = P && +P.engOn ? engNodes(P) : [];
  const sig = N.map((e, i) => e.kind + e.pair + (e.push ? 'p' : '') + (unitOwns(P, i) ? '*' : '') + (propOwns(P, i) ? '+' : '')).join('|');
  if (sig === unitSig) return sig;
  unitSig = sig;
  CAGE_PARTS.rev = (CAGE_PARTS.rev || 0) + 1;                               // (editor.js partsShown remembers by it)
  for (let i = CAGE_PARTS.length - 1; i >= 0; i--)
    if (CAGE_PARTS[i].generated) { delete partByKey[CAGE_PARTS[i].key]; CAGE_PARTS.splice(i, 1); }
  // after Engine 1 and what hangs under it, before the fuel
  const ofFirst = p => { for (let a = p; a; a = a.parent ? partByKey[a.parent] : null) if (a.key === 'engine') return true; return false; };
  let at = 0;
  CAGE_PARTS.forEach((p, i) => { if (ofFirst(p)) at = i + 1; });
  const add = o => { const p = Object.assign({ layer: 'eng', when: Q => +Q.engOn, generated: true, solo: true, panel: 'CAGE_ENGUNIT_PANEL' }, o); CAGE_PARTS.splice(at++, 0, p); partByKey[p.key] = p; };
  for (let i = 1; i < N.length; i++) {
    add({ key: unitPartKey(i), name: 'Engine ' + (i + 1), parent: 'power', unit: i });
    if (!unitOwns(P, i)) continue;
    add({ key: unitPartKey(i, 'cowl'), name: 'Cowl ' + (i + 1), parent: unitPartKey(i), layer: 'cowl', unit: i, what: 'cowl' });
    add({ key: unitPartKey(i, 'prop'), name: 'Propeller ' + (i + 1), parent: unitPartKey(i), unit: i, what: 'prop' });
  }
  return sig;
}

const API = { CAGE_PARTS, cagePartParams, cagePartsUnder,
              partByKey, sectionOwner, paramOwner, expertGroup, EXPERT, HIDDEN,
              CAGE_ZONED, CAGE_ZONE_PICK, zoneOwner,
              engUnitsOf, unitEngines, engineCount, engNodes, leadOf, copyOf, wears, ENGINES_MAX, ENG_KIND_NAMES, refreshUnitParts,
              unitKey, unitLook, unitOwns, unitP, unitOwn, unitPart, ownCowl, propLook, propOwns, propOwn, propPhys, unitPropPart, UNIT_KEY_RE, unitPartKey,
              WEAR_KINDS, wearKind, wearWrites, unitOffBody,
              UNIT_KINDS, UNIT_PLACE, UNIT_PLACE_SET, unitsFree, kindMirror, kindStacks, kindWhyNot, freeMount, unitsOnWing,
              unitsMake, unitRowsP, unitsClear, unitsReconcile, nextStation, nextUnitKind, unitAdd, unitRemove, unitSet, unitTuning };

if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (typeof window !== 'undefined') window.CAGE_PARTS = API;

})();
