// ============================================================
// GARAGE — the builder's panel, and the paint.
//
// The panel edits the SPEC (src/core/60_gen_spec.js); everything visible and
// everything the solver reads is regenerated from it. Fields the player has not
// touched stay null and are derived — tail size from volume coefficients, gear
// position from the CG, prop clearance from the propeller — so a build that
// nobody has fiddled with is still a coherent aeroplane. The readout marks
// those AUTO, which is the whole "procedural by default, editable everywhere"
// contract made visible.
//
// The paint is baked here rather than in core because it needs a canvas. Two UV
// zones (see 63_gen_skin.js): the lower half of the texture wraps the body, the
// upper half tiles the flying surfaces.
// ============================================================

// ============================================================
// G5 LOOK PASS — THE PAINT. Four baked sheets instead of one:
//   paint  the livery (sRGB)
//   reg    the registration decal (sRGB)
//   bump   a NORMAL map: rib tape, stringers, formers, fabric weave (LINEAR)
//   mr     roughness in G, metalness in B, glTF's packing (LINEAR)
// The last two are why a fabric aeroplane now reads as fabric: the shape of a
// covered airframe is carried almost entirely by the ridge of every rib tape
// catching the light, and no amount of painted line-work substitutes for it.
//
// The UV contract is unchanged (63_gen_skin.js): BODY takes v 0.03..0.47 with
// u = angle around the section (0 top, .25 the +z side, .5 the belly) and
// v = station nose->tail; PANEL takes v 0.53..0.97 with u = chord fraction
// (0 = leading edge) and v = span fraction (0 root, 1 tip).
// ============================================================

// CAR (13 Nov, the Fleet's contract with the game coordinator): THE KIND OF A BUILD - 'car' when the garage's car switch
// is ON (spec.cage.isCar 1: an explicit row, "no (an aeroplane)" is 0) or the build carries the first cars' legacy
// spec.meta.car; 'plane' otherwise ('trailer' later). One rule, read by the Fleet's filters and the roll-out
// (the rule itself is src/viewer/vehicle_kind.js, loaded before this file - spec.kind as the save wrote it first; this
// is its stand-in when that file is absent, e.g. a gate that boots garage.js alone)
function vehicleKind(spec) {
  if (typeof window !== 'undefined' && window.VEHICLE_KIND && window.VEHICLE_KIND !== vehicleKind) return window.VEHICLE_KIND(spec);
  const s = spec && spec.spec && typeof spec.spec === 'object' ? spec.spec : spec;
  if (!s || typeof s !== 'object') return 'plane';
  if (s.cage && s.cage.isCar != null && s.cage.isCar !== '') return +s.cage.isCar > 0 ? 'car' : 'plane';
  if (s.kind === 'car' || s.kind === 'trailer') return s.kind;
  if (s.meta && s.meta.car) return 'car';
  return 'plane';
}
if (typeof window !== 'undefined' && !window.VEHICLE_KIND) window.VEHICLE_KIND = vehicleKind;
// what a save writes: spec.kind for a car (or a trailer), no key for an aeroplane (A0: no plane file gains a key)
function stampKind(s) {
  if (!s || typeof s !== 'object') return;
  const k = vehicleKind(s);
  if (k === 'plane') delete s.kind; else s.kind = k;
}
const GEN_TEX = 1024;                     // paint sheet, up from 512
const GEN_RIBS = 13;                      // rib tapes across the semispan

// shared zone helpers, so every sheet lands its features in the same place
function genZones(S) {
  const yOf = v => S * (1 - v);
  const bT = yOf(0.47), bB = yOf(0.03), pT = yOf(0.97), pB = yOf(0.53);
  return {
    S, uX: u => u * S,
    bodyY: t => bB - (bB - bT) * Math.max(0, Math.min(1, t)),   // station 0..1
    panY:  t => pB - (pB - pT) * Math.max(0, Math.min(1, t)),   // span 0..1
    bT, bB, pT, pB,
  };
}
const genHex = n => '#' + (n >>> 0).toString(16).padStart(6, '0');
function genMixN(a, b, t) {
  const A = [(a>>16)&255, (a>>8)&255, a&255], C = [(b>>16)&255, (b>>8)&255, b&255];
  return (((A[0]+(C[0]-A[0])*t)|0)<<16) | (((A[1]+(C[1]-A[1])*t)|0)<<8)
       | ((A[2]+(C[2]-A[2])*t)|0);
}
const genMix = (a, b, t) => genHex(genMixN(a, b, t));

function genPaintDataURI(spec) {
  const S = GEN_TEX, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const Z = genZones(S), P = spec.paint;
  const base = P.base, trim = P.trim;
  const light = genMixN(base, 0xffffff, 0.55);
  g.fillStyle = genHex(base); g.fillRect(0, 0, S, S);

  // ---------------- BODY ----------------
  // The belly is a shade darker, which is what reads as form from below, and
  // the boundary is soft: a hard edge there looks like a paint scheme nobody
  // would choose.
  {
    const grd = g.createLinearGradient(0.36 * S, 0, 0.64 * S, 0);
    grd.addColorStop(0.00, genMix(base, 0x000000, 0.00));
    grd.addColorStop(0.22, genMix(base, 0x000000, 0.14));
    grd.addColorStop(0.78, genMix(base, 0x000000, 0.14));
    grd.addColorStop(1.00, genMix(base, 0x000000, 0.00));
    g.fillStyle = grd;
    g.fillRect(0.36 * S, Z.bT, 0.28 * S, Z.bB - Z.bT);
  }
  // COWL + ANTI-GLARE. The cowl group's own v sits in the first 2% of the body
  // zone, so the cowl and the deck ahead of the windscreen paint as one dark
  // panel — which is what an anti-glare panel IS, and it gives the nose the
  // horizontal line that a single-colour fuselage never has.
  g.fillStyle = genMix(trim, 0x000000, 0.35);
  for (const u0 of [-0.075, 0.925]) {
    g.fillRect(Z.uX(u0), Z.bodyY(0), 0.15 * S, Z.bodyY(0.072) - Z.bodyY(0));
  }
  // its aft edge feathers into the base colour rather than stopping square
  {
    const y0 = Z.bodyY(0.055), y1 = Z.bodyY(0.076);
    const grd = g.createLinearGradient(0, y0, 0, y1);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, genHex(base));
    g.fillStyle = grd;
    for (const u0 of [-0.075, 0.925]) g.fillRect(Z.uX(u0), y1, 0.15 * S, y0 - y1);
  }
  // CHEAT LINE. Thin, straight-ish, at the waterline: a wide swept band reads
  // as a grey slab wrapped round a flat-sided aeroplane. Now doubled — trim
  // stripe plus a light pinstripe — because two lines read as a scheme and one
  // reads as a seam.
  const band = (uc0, uc1, halfW, t0, t1, fill) => {
    g.fillStyle = fill;
    g.beginPath();
    const N = 32;
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = uc0 + (uc1 - uc0) * t;
      g.lineTo(Z.uX(u + halfW), Z.bodyY(t0 + (t1 - t0) * t));
    }
    for (let i = N; i >= 0; i--) {
      const t = i / N, u = uc0 + (uc1 - uc0) * t;
      g.lineTo(Z.uX(u - halfW), Z.bodyY(t0 + (t1 - t0) * t));
    }
    g.closePath(); g.fill();
  };
  // FINISH. A bare airframe carries no scheme, so the trim sweep and its
  // highlight are SKIPPED rather than drawn zero-wide: a degenerate band still
  // closes a path and fills a hairline where its two edges meet.
  const FIN = (typeof GEN_FINISH !== 'undefined' && GEN_FINISH[P.job]) || null;
  const sweep = 0.045 * P.sweep * (FIN ? FIN.sweep : 1);
  if (sweep > 0) for (const [uc, sg] of [[0.30, -1], [0.70, 1]]) {
    band(uc, uc + sg * sweep, 0.014, 0.03, 1.0, genHex(trim));
    band(uc + sg * 0.021, uc + sg * (0.021 + sweep), 0.0035, 0.05, 1.0, genHex(light));
  }
  // SPINE. A faint darker line along the top from the cabin aft: the turtledeck
  // has a crown and this is where its highlight rolls over.
  g.fillStyle = genMix(base, 0x000000, 0.10);
  for (const u0 of [-0.014, 0.986]) g.fillRect(Z.uX(u0), Z.bodyY(1), 0.028 * S, Z.bodyY(0.28) - Z.bodyY(1));
  // EXHAUST SOOT down the belly behind the cowl, and dust up from the wheels.
  // Nothing on an aeroplane that flies is uniformly clean, and this is the one
  // cue that separates a rendered object from a machine.
  {
    const grd = g.createLinearGradient(0, Z.bodyY(0.04), 0, Z.bodyY(0.42));
    grd.addColorStop(0.0, 'rgba(28,24,20,0.30)');
    grd.addColorStop(1.0, 'rgba(28,24,20,0)');
    g.fillStyle = grd;
    g.fillRect(0.44 * S, Z.bodyY(0.42), 0.12 * S, Z.bodyY(0.04) - Z.bodyY(0.42));
  }
  // ---------------- FLYING SURFACES ----------------
  // POLISHED LEADING EDGE. A fabric wing has a metal leading-edge skin, and it
  // is the brightest line on the aeroplane in any raking light.
  {
    const grd = g.createLinearGradient(0, 0, 0.075 * S, 0);
    grd.addColorStop(0.00, genMix(base, 0xdfe3e8, 0.80));
    grd.addColorStop(0.62, genMix(base, 0xdfe3e8, 0.55));
    grd.addColorStop(1.00, genHex(base));
    g.fillStyle = grd;
    g.fillRect(0, Z.pT, 0.075 * S, Z.pB - Z.pT);
  }
  // trailing edge, a touch darker: it is a thin edge in shadow
  g.fillStyle = genMix(base, 0x000000, 0.16);
  g.fillRect(0.962 * S, Z.pT, 0.038 * S, Z.pB - Z.pT);
  // TIP: trim band with a light pinstripe inboard of it
  // The tip band has to start where the TIP BOW does (span fraction ~0.86 on a
  // rounded tip) or the whole band lands inside the bow's own rows and reads as
  // a smudge on the very last centimetre.
  g.fillStyle = genHex(trim);
  g.fillRect(0, Z.panY(0.875), S, Z.panY(1) - Z.panY(0.875));
  g.fillStyle = genHex(light);
  g.fillRect(0, Z.panY(0.855), S, Z.panY(0.875) - Z.panY(0.855));
  // WING WALK at the root: dark, matte, only where a boot would go — and only
  // on a LOW or MID wing. On a high wing nobody stands on the wing, and the
  // patch landed on the carry-through over the cabin roof, which is the one
  // place on the aeroplane the eye is already looking.
  if (spec.wings && spec.wings[0] && spec.wings[0].position !== 'high') {
    g.fillStyle = genMix(base, 0x14120f, 0.72);
    g.fillRect(0.14 * S, Z.panY(0.085), 0.42 * S, Z.panY(0) - Z.panY(0.085));
  }
  // RIB TAPES. Every rib is taped over and doped, and the tape catches light on
  // its ridge and shades on both sides of it. The paint carries the shading;
  // the normal map carries the ridge.
  for (let i = 1; i < GEN_RIBS; i++) {
    const v = i / GEN_RIBS, y = Z.panY(v);
    g.fillStyle = genMix(base, 0x000000, 0.065);
    g.fillRect(0.03 * S, y - 1, 0.94 * S, 3);
    g.fillStyle = genMix(base, 0xffffff, 0.12);
    g.fillRect(0.03 * S, y + 2, 0.94 * S, 1.5);
  }
  // FORMER LINES, and only in the BODY zone. They used to run across the whole
  // sheet at a fixed pixel pitch, which put a line every 15 cm of SPAN on the
  // wing — on top of the rib tapes, so the wing read as corrugated iron rather
  // than as doped fabric. On the fuselage the same pitch is right: that is
  // roughly where the formers are.
  g.strokeStyle = 'rgba(0,0,0,.040)'; g.lineWidth = 1;
  for (let y = Math.ceil(Z.bT); y < Z.bB; y += 13) {
    g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(S, y + 0.5); g.stroke();
  }
  return c.toDataURL('image/png');
}

// The registration sheet: transparent, one line of text, on its own undistorted
// 0..1 grid (the decal in 63_gen_skin.js). u runs nose-to-tail, so the text is
// drawn straight across this canvas. Bigger and letter-spaced now: it was
// legible only from two metres, and a registration you cannot read is a smudge.
function genRegDataURI(spec) {
  const W = 1024, H = 256, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  if (!spec.reg) return c.toDataURL('image/png');
  const P = spec.paint || { trim: 0x1b3a5c, base: 0xf2c437 };
  g.translate(W / 2, H * 0.54);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 150px "IBM Plex Mono", ui-monospace, monospace';
  if ('letterSpacing' in g) g.letterSpacing = '14px';
  // a hairline of the base colour behind the glyphs, so the registration holds
  // its edge against a dark scheme as well as a light one
  g.lineWidth = 10; g.strokeStyle = genMix(P.base, 0xffffff, 0.35);
  g.strokeText(spec.reg, 0, 0);
  g.fillStyle = genHex(P.trim);
  g.fillText(spec.reg, 0, 0);
  return c.toDataURL('image/png');
}


// ---------------------------------------------------------------------------
// THE GLAZING SHEET (G6, the `projected` route). Drawn in SIDE ELEVATION and
// projected onto the body by 63_gen_skin.js, so:
//   - the artwork cannot distort, whatever the fuselage's parameterisation is
//   - the window shape is a drawing, so a new cockpit style is a canvas call
//     rather than a re-topologised mesh
//   - there is no second surface to sort: it is an alphaTest CUT-OUT that sits
//     4 mm off the covering and writes depth like anything else opaque
// u = station / tailpost, v = height over the body's vertical extent — the same
// projection the mesh uses, and the only two numbers the two files share.
// ---------------------------------------------------------------------------
function genGlazeDataURI(spec) {
  const W = 1024, H = 256, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  const cb = spec.cabin || spec.cab, fu = spec.fuselage || spec.fuse;
  if (!cb || !fu || !fu.postX) return c.toDataURL('image/png');
  const yLo = -0.10, ySpan = Math.max(0.5, cb.h * 1.25 - yLo);
  const X = x => (x / fu.postX) * W;
  const Y = y => (1 - (y - yLo) / ySpan) * H;
  const deck = cb.h * fu.cowlDeck, roof = cb.h;
  const xW = cb.noseGap - fu.windRun, xF = cb.noseGap, xR = cb.noseGap + cb.len;
  const trim = (spec.paint && spec.paint.trim) || 0x1b3a5c;

  // one pane: a rounded path, filled with glass and stroked with frame. The
  // glass is a gradient — a flat dark fill reads as a hole, and the one thing
  // every real window does is carry a reflection of the sky down its top third.
  const pane = (pts, r) => {
    g.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], n = pts[(i + 2) % pts.length];
      g.arcTo(b[0], b[1], n[0], n[1], r);
    }
    g.closePath();
    const bb = pts.reduce((o, q) => [Math.min(o[0], q[1]), Math.max(o[1], q[1])],
                          [1e9, -1e9]);
    const gr = g.createLinearGradient(0, bb[0], 0, bb[1]);
    gr.addColorStop(0.00, '#9fb6c4');
    gr.addColorStop(0.28, '#3f5462');
    gr.addColorStop(0.60, '#22313a');
    gr.addColorStop(1.00, '#101a20');
    g.fillStyle = gr; g.fill();
    g.lineJoin = 'round';
    g.strokeStyle = genHex(trim); g.lineWidth = 9; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2.5; g.stroke();
  };

  const st = cb.glazeStyle || 'side';
  // WINDSCREEN: the deck step is the windscreen, on every style
  pane([[X(xW + 0.02), Y(deck + 0.03)], [X(xF - 0.015), Y(roof - 0.02)],
        [X(xF + 0.10), Y(roof - 0.02)], [X(xF + 0.10), Y(deck + 0.03)]], 10);
  if (st === 'side') {
    // a door light and a quarter light behind it: the two-window cabin
    pane([[X(xF + 0.16), Y(0.47 * cb.h)], [X(xF + 0.16), Y(0.90 * cb.h)],
          [X(xR - 0.10), Y(0.90 * cb.h)], [X(xR - 0.10), Y(0.47 * cb.h)]], 14);
    pane([[X(xR + 0.03), Y(0.52 * cb.h)], [X(xR + 0.03), Y(0.88 * cb.h)],
          [X(xR + 0.34), Y(0.84 * cb.h)], [X(xR + 0.30), Y(0.52 * cb.h)]], 12);
  } else if (st === 'full') {
    // one long band from the windscreen to well aft of the cabin: the
    // greenhouse look, without a single extra triangle
    pane([[X(xF + 0.15), Y(0.45 * cb.h)], [X(xF + 0.15), Y(roof - 0.02)],
          [X(xR + 0.52), Y(0.92 * cb.h)], [X(xR + 0.58), Y(0.50 * cb.h)]], 16);
  }
  return c.toDataURL('image/png');
}

// ---------------------------------------------------------------------------
// THE NORMAL MAP. Built as a height field and differentiated, because that is
// the only honest way to keep the ridges consistent with the paint: both are
// drawn in the same UV space by the same feature list.
//   body zone   formers around the section, stringers along it, fabric weave
//   panel zone  rib tape ridges with the fabric sagging between them
// ---------------------------------------------------------------------------
function genBumpDataURI(spec) {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const Z = genZones(S);
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  // ---- height field, greyscale ----
  const H = new Float32Array(S * S);
  const at = (x, y) => H[(y | 0) * S + (x | 0)];
  const put = (x, y, v) => {
    if (x < 0 || y < 0 || x >= S || y >= S) return;
    H[(y | 0) * S + (x | 0)] += v;
  };
  // fabric weave: fine, isotropic, and low — it is a texture, not a pattern
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++)
      H[y * S + x] = 0.16 * (Math.sin(x * 1.9) * Math.sin(y * 2.3))
                   + 0.10 * (Math.sin((x + y) * 0.7));
  // PANEL: rib tape ridges, and the fabric pulling in between them
  const pv0 = Z.panY(0), pv1 = Z.panY(1);
  for (let y = Math.min(pv0, pv1) | 0; y <= (Math.max(pv0, pv1) | 0); y++) {
    const v = (pv0 - y) / (pv0 - pv1);
    const ph = v * GEN_RIBS;
    const f = Math.abs(ph - Math.round(ph));            // 0 at a rib
    const ridge = Math.exp(-(f * f) / 0.0016) * 2.6;    // the tape
    const sag = -1.5 * Math.pow(Math.sin(Math.PI * f), 1.4);
    for (let x = 0; x < S; x++) {
      const u = x / S;
      // no sag through the leading-edge skin: that part is metal
      const k = u < 0.09 ? 0 : Math.min(1, (u - 0.09) / 0.10);
      H[y * S + x] += ridge + sag * k;
    }
  }
  // BODY: formers around the section (lines of constant station) and stringers
  // along it (lines of constant angle)
  const bv0 = Z.bodyY(0), bv1 = Z.bodyY(1);
  for (let y = Math.min(bv0, bv1) | 0; y <= (Math.max(bv0, bv1) | 0); y++) {
    const t = (bv0 - y) / (bv0 - bv1);
    const ph = t * 22, f = Math.abs(ph - Math.round(ph));
    const former = Math.exp(-(f * f) / 0.0022) * 2.2;
    for (let x = 0; x < S; x++) {
      const u = x / S, pu = u * 16, fu = Math.abs(pu - Math.round(pu));
      const stringer = Math.exp(-(fu * fu) / 0.010) * 1.1;
      H[y * S + x] += former + stringer;
    }
  }
  void at; void put;
  // ---- differentiate into a tangent-space normal map ----
  const img = g.createImageData(S, S);
  const hAt = (x, y) => H[((y + S) % S) * S + ((x + S) % S)];
  const SC = 0.55;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (hAt(x + 1, y) - hAt(x - 1, y)) * SC;
      const dy = (hAt(x, y + 1) - hAt(x, y - 1)) * SC;
      const L = Math.hypot(dx, dy, 1);
      const o = (y * S + x) * 4;
      img.data[o]     = Math.round(255 * (0.5 - 0.5 * dx / L));
      img.data[o + 1] = Math.round(255 * (0.5 + 0.5 * dy / L));
      img.data[o + 2] = Math.round(255 * (0.5 + 0.5 / L));
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

// ---------------------------------------------------------------------------
// ROUGHNESS / METALNESS, packed glTF-style: G = roughness, B = metalness. Both
// MULTIPLY the material's own scalar, so this sheet only ever takes roughness
// away — which is exactly what a polished leading edge, a doped panel and a
// scuffed wing walk differ by.
// ---------------------------------------------------------------------------
function genMrDataURI(spec) {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const Z = genZones(S);
  // base: 0.92 roughness so dirt has somewhere to go, no metal
  g.fillStyle = 'rgb(0,235,0)'; g.fillRect(0, 0, S, S);
  const rough = (r, x, y, w, h) => {
    g.fillStyle = 'rgb(0,' + Math.round(255 * r) + ',0)';
    g.fillRect(x, y, w, h);
  };
  // polished leading edge, glossiest thing on the aeroplane
  {
    const grd = g.createLinearGradient(0, 0, 0.075 * S, 0);
    grd.addColorStop(0.0, 'rgb(0,90,0)');
    grd.addColorStop(1.0, 'rgb(0,235,0)');
    g.fillStyle = grd; g.fillRect(0, Z.pT, 0.075 * S, Z.pB - Z.pT);
  }
  if (spec.wings && spec.wings[0] && spec.wings[0].position !== 'high')
    rough(1.00, 0.14 * S, Z.panY(0.085), 0.42 * S, Z.panY(0) - Z.panY(0.085));  // wing walk
  rough(0.62, 0, Z.bodyY(0), S, Z.bodyY(0.15) - Z.bodyY(0));                   // cowl panel
  rough(1.00, 0.42 * S, Z.bodyY(0.42), 0.16 * S, Z.bodyY(0.02) - Z.bodyY(0.42)); // sooty belly
  return c.toDataURL('image/png');
}

// The COWL sheet. Its UV is u = angle around (0 top, 0.25 the +z side, 0.5 the
// belly), v = firewall (0) to nose face, with the top 12% of the sheet being the
// flat nose face as a rim strip — see GEN_COWL_V in 63_gen_skin.js.
//
// It has to read as the SAME AEROPLANE as the body, which shares no pixels with
// it, so the livery features that cross the joint are drawn here at the same u:
// the belly shade and the cheat line. Get those wrong and the cowl joint becomes
// a visible seam in the paint even though the geometry matches.
function genCowlDataURI(spec) {
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const hex = n => '#' + (n >>> 0).toString(16).padStart(6, '0');
  const mix = (a, b, t) => {
    const A = [(a>>16)&255, (a>>8)&255, a&255], Bc = [(b>>16)&255, (b>>8)&255, b&255];
    return hex(((A[0]+(Bc[0]-A[0])*t)|0)<<16 | ((A[1]+(Bc[1]-A[1])*t)|0)<<8 | ((A[2]+(Bc[2]-A[2])*t)|0));
  };
  const P = spec.paint, yOf = v => S * (1 - v);      // texture v is bottom-up
  g.fillStyle = hex(P.base); g.fillRect(0, 0, S, S);
  // the two features that cross the firewall joint, at the body's own u
  g.fillStyle = mix(P.base, 0x000000, 0.13);
  g.fillRect(0.435 * S, 0, 0.13 * S, S);                       // belly, darker
  g.fillStyle = hex(P.trim);
  for (const u of [0.30, 0.70]) g.fillRect((u - 0.013) * S, 0, 0.026 * S, S);
  // the NOSE FACE strip: a shade darker, so the front reads as a face and not as
  // more of the same tube, and a spinner ring at the very top of it
  g.fillStyle = mix(P.base, 0x000000, 0.22);
  g.fillRect(0, 0, S, yOf(0.88));
  g.fillStyle = mix(P.base, 0x000000, 0.42);
  g.fillRect(0, 0, S, yOf(0.965));
  // INTAKES. A louvred slot: the opening is nearly black because it IS a hole,
  // with a lighter lip above it (the eye reads the lip as depth) and n louvres
  // across. Drawn on the forward part of the cover, which is where a real one is.
  const IN = (typeof GEN_INTAKES !== 'undefined' && GEN_INTAKES[spec.cowl.intake])
             || { slots: [] };
  for (const s of IN.slots) {
    const x0 = (s.u - s.w) * S, x1 = (s.u + s.w) * S;
    const yTop = yOf(0.845), yBot = yOf(0.60);
    g.fillStyle = mix(P.base, 0xffffff, 0.30);                 // lip
    g.fillRect(x0 - 2, yTop - 3, x1 - x0 + 4, yBot - yTop + 6);
    g.fillStyle = '#0d0e10';                                   // the opening
    g.fillRect(x0, yTop, x1 - x0, yBot - yTop);
    g.strokeStyle = mix(P.base, 0x000000, 0.55);               // louvres
    g.lineWidth = 2;
    for (let i = 1; i < s.n; i++) {
      const y = yTop + (yBot - yTop) * i / s.n;
      g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
    }
  }
  // cooling gills along the joint: every cowl has them and they read as scale
  g.strokeStyle = 'rgba(0,0,0,.20)'; g.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const y = yOf(0.10 + 0.055 * i) + 0.5;
    g.beginPath(); g.moveTo(0.06 * S, y); g.lineTo(0.94 * S, y); g.stroke();
  }
  return c.toDataURL('image/png');
}

// The TYRE sheet. The wheel's UV is u = angle around, v = arc length across the
// section (63_gen_skin.js genRevolveInto), so this canvas is a flattened tyre:
// v = 0.5 is the crown, v = 0 and 1 are the two beads, and nothing stretches.
//
// The tread is CIRCUMFERENTIAL RIBS, which is what aviation tyres wear — so it
// draws as horizontal lines here, is invariant along u, and a wheel that never
// spins still reads right. A block tread would be periodic in u and its
// stillness would be obvious at every taxi speed.
// The CABIN sheet. The liner's own UV: u runs fore-and-aft, v from the floor up
// the side walls (0..0.34 floor, 0.36..0.96 walls), so a band drawn here is a
// band along the cabin and nothing stretches round a corner.
// The INSIDE sheet. Two zones, because the two halves of an aeroplane's inside
// are trimmed by different trades: v 0.03..0.47 is the FUSELAGE (bare structure
// aft of the cabin — dope over fabric, frames showing through) and v 0.53..0.97
// is the CABIN (upholstered panels, ply floor, a trim line at the sill). u is the
// angle round the section in both, exactly as on the outside, so a band drawn
// here runs fore-and-aft on the aeroplane.
function genCabinDataURI(spec) {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const yOf = v => S * (1 - v);
  const hex = n => '#' + (n >>> 0).toString(16).padStart(6, '0');
  const band = (v0, v1, fill) => { g.fillStyle = fill; g.fillRect(0, yOf(v1), S, yOf(v0) - yOf(v1)); };
  g.fillStyle = '#2e2b26'; g.fillRect(0, 0, S, S);
  // ---- fuselage zone: unfinished. Dope on the back of the fabric, and the
  // longerons and diagonals showing through it.
  band(0.03, 0.47, '#4a4339');
  g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const x = S * i / 10;
    g.beginPath(); g.moveTo(x, yOf(0.47)); g.lineTo(x, yOf(0.03)); g.stroke();
  }
  g.strokeStyle = 'rgba(0,0,0,.10)'; g.lineWidth = 1;
  for (let y = yOf(0.47); y < yOf(0.03); y += 6) {
    g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(S, y + 0.5); g.stroke();
  }
  // ---- cabin zone: finished. u 0 is the roof, 0.25 / 0.75 the sides, 0.5 the
  // floor, so the bands below are laid out round the section the same way the
  // livery's are on the outside.
  band(0.53, 0.97, '#514a41');
  const uBand = (u0, u1, fill) => { g.fillStyle = fill; g.fillRect(u0 * S, yOf(0.97), (u1 - u0) * S, yOf(0.53) - yOf(0.97)); };
  uBand(0.42, 0.58, '#241f1a');                       // floor: ply, darker
  uBand(0.00, 0.10, '#5a5348'); uBand(0.90, 1.00, '#5a5348');   // headlining
  g.fillStyle = hex(spec && spec.paint ? spec.paint.trim : 0x1b3a5c);
  for (const u of [0.135, 0.845]) g.fillRect(u * S, yOf(0.97), 0.012 * S, yOf(0.53) - yOf(0.97));
  // upholstery seams down the sides, and the ply's own joints on the floor
  g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 2;
  for (let i = 1; i < 7; i++) {
    const y = yOf(0.97) + (yOf(0.53) - yOf(0.97)) * i / 7;
    g.beginPath(); g.moveTo(0.10 * S, y); g.lineTo(0.42 * S, y); g.stroke();
    g.beginPath(); g.moveTo(0.58 * S, y); g.lineTo(0.90 * S, y); g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1;
  for (let i = 1; i < 14; i++) {
    const y = yOf(0.97) + (yOf(0.53) - yOf(0.97)) * i / 14;
    g.beginPath(); g.moveTo(0.42 * S, y); g.lineTo(0.58 * S, y); g.stroke();
  }
  return c.toDataURL('image/png');
}

function genTyreDataURI() {
  const W = 128, H = 256, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const yOf = v => H * (1 - v);                    // texture v is bottom-up
  const band = (v0, v1, fill) => {
    g.fillStyle = fill;
    g.fillRect(0, yOf(v1), W, yOf(v0) - yOf(v1));
  };
  band(0, 1, '#26282d');                           // rubber
  // sidewalls: a shade darker in the hollow beside the bead, with the moulding
  // ring every tyre carries where the sidewall turns into the shoulder
  band(0.00, 0.10, '#1d1f23'); band(0.90, 1.00, '#1d1f23');
  band(0.16, 0.18, '#31343a'); band(0.82, 0.84, '#31343a');
  band(0.25, 0.27, '#1b1d21'); band(0.73, 0.75, '#1b1d21');
  // crown: four ribs, so three grooves. The shoulders stay plain, which is
  // where a ribbed tyre's tread actually stops.
  for (const v of [0.385, 0.50, 0.615]) band(v - 0.011, v + 0.011, '#15161a');
  band(0.325, 0.335, '#1b1d21'); band(0.665, 0.675, '#1b1d21');
  return c.toDataURL('image/png');
}

// ---------------------------------------------------------------------------
// THE SHELF + the spec handle. api is the bridge app.js hands over (see its
// GARAGE bridge block).
//
// THE PANEL IS GONE (G35, user: "that's the last time we'll see the old
// editor"). The slider tree, the shakedown readout, the badges, the test
// and roll buttons — all of it — was retired when the CAGE EDITOR became
// the game's editor; the last build carrying it is
// earlierVersions/2026-08-28-preP3-last-old-garage.html. What remains
// here is what was never the editor: the paint bakers above, and below —
// THE SHELF (G63) and window.GARAGE_SPEC, the external handle on a build.
//
// THE SHELF is what the BUILDS bar became. Three stores used to hold a
// design — this one, the cage editor's own `cageCfg:<pathname>` map, and a
// hardcoded preset list that was literally the user's own exports pasted into
// _cage_page5.js because there was no working way to load a build back into
// the editor. Two of them wrote files both tagged `flydiy-build` with
// incompatible payloads, and each silently destroyed the other's data on
// import. Now: ONE store, ONE format, and the stock designs are rows in the
// same list as your own aeroplanes.
// ---------------------------------------------------------------------------
function garageInit(api) {
  const $ = id => document.getElementById(id);
  // THE DROP TARGET IS THE PLATE, not the menu (2026-09-03): the shelf is a
  // dropdown now, and a build dropped on a closed menu is a build dropped on
  // nothing. #edFleet is on screen for as long as the workshop is.
  const host = $('edFleet') || $('edShelf');
  if (!host) return;

  // =====================================================================
  // SAVING, LOADING, AND THE FILE ON DISK.
  //
  // WHAT IS SAVED IS THE SPEC, NULLS AND ALL. A field left null is one the
  // generator DERIVES, and it has to stay null: freeze the derived number into
  // the save and it stops following whatever it was derived from, so a build
  // reloaded after a cabin change quietly stops fitting its own cabin. It is
  // also what lets an old save benefit from later generator work — the fields
  // nobody set are recomputed by the rules as they are today. `genNormaliseSpec`
  // fills anything a save predates, so a partial or older file loads rather
  // than being rejected.
  //
  // Storage is best-effort throughout: a browser with storage disabled must
  // still be able to build an aeroplane, so every call is guarded and a failure
  // costs the save, not the session.
  const LS = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const SLOT = 'flydiy.build.';          // one key per named build
  const WIP  = 'flydiy.wip';             // the working build, written every rebuild
  const lsGet = k => { try { return LS && LS.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { if (LS) LS.setItem(k, v); return true; }
                            catch (e) { return false; } };
  const lsDel = k => { try { if (LS) LS.removeItem(k); } catch (e) {} };
  const slotNames = () => {
    const out = [];
    try {
      for (let i = 0; i < (LS ? LS.length : 0); i++) {
        const k = LS.key(i);
        if (k && k.lastIndexOf(SLOT, 0) === 0) out.push(k.slice(SLOT.length));
      }
    } catch (e) {}
    return out.sort();
  };
  // PREM-S2 (G2230): THE SLOTS ARE THE FLEET. Every door that changes which builds are saved - save, save as, delete,
  // import - tells the player's document (app.js playerSlotsChanged -> playerFleetReconcile: a new slot is an airframe
  // that stands somewhere, a deleted one leaves the ledger). `info.saved` names the slot just written (the page
  // measures its footprint), `info.repainted` says its finish changed (Paint resets the outside wear). Optional:
  // the gates boot this file with no such door.
  const slotsChanged = info => { try { if (api.slotsChanged) api.slotsChanged(slotNames(), info || {}); } catch (e) {} };
  // The envelope carries the spec version so a future migration has something
  // to branch on. Nothing reads it today — genNormaliseSpec does the work — and
  // that is deliberate; see the note on GEN_SPEC_V in 60_gen_spec.js.
  //
  // `plaque` and `log` ride BESIDE the spec, never inside it (G63): a test
  // result is not a design decision, and putting one in the spec would make it
  // an input to the generator that produced it. `log` is the logbook stub the
  // fleet grows out of — when it was built, what has been tested, what it has
  // flown.
  const newLog = () => ({ built: null, tests: [], flights: [] });
  // THE IMAGE PAGES RIDE THE ENVELOPE TOO (G190, the user: "the box projection
  // decal does not survive the flight interface"). A livery image was baked
  // into the session's atlas and nowhere else, so a save carried the marking's
  // placement and not its picture: the reload — and the aeroplane that then
  // flew — wore an empty page. The spec stays pixel-free (its own ruling);
  // the envelope, which already carries what is NOT a design decision, takes
  // the pages beside the plaque and the log. Read live off the editor when it
  // is up, else whatever the last load brought in.
  // LIVERY-5 (4 Nov): RETIRED with the image channels - wipImages stays null (G.images answers null, so the parked
  // copies and the editor's page restore have nothing to draw)
  let wipImages = null;
  // G2630 (RADIAL-DIVERGE): through jsonFinite (70_player.js) - null, and the slot keeps what it had, when any number in
  // the build, its plaque or its logbook is not finite (JSON would write it as a null where a number stood)
  // (`loose`: the export and json() - a file the user takes away is written whatever it holds, as before)
  const envJSON = (v, what, loose) => (!loose && typeof jsonFinite === 'function' ? jsonFinite(v, what) : JSON.stringify(v));
  // LIVERY-MANAGER (the user 13 Nov): THE LIVERIES RIDE THE ENVELOPE TOO, beside the spec as the plaque and the log
  // (G63) - `liveries` (the plane's saved liveries, 66c_livery.js) and `livery` (the id it wears; spec.paint /
  // spec.finish ARE that livery). Absent unless the plane has some: a build with only its own livery writes today's bytes.
  // REF-WIZARD (WS-101): THE REFERENCE RIDES THE ENVELOPE TOO (`ref`, the drafting table's block: the real aeroplane's
  // figures, its blueprint and the projection - src/viewer/ref_block.js), beside the spec like the plaque: the join never
  // reads it. Absent unless the build has one: every build without a reference writes today's bytes.
  const envelope = (name, s, pq, lg, loose, lv = livs, rf = refB) => envJSON({
    what: 'flydiy-build', v: (typeof GEN_SPEC_V === 'number' ? GEN_SPEC_V : null),
    // NULL when the build has no slot yet, never a placeholder: the working
    // build used to be written under the literal name 'working', so a user
    // who saved a build actually called `working` had every later unnamed
    // session silently adopt it as its slot.
    name: name || null, spec: s,
    plaque: pq || null, log: lg || newLog(),
    // LIVERY-5 (4 Nov): no `images` any more - a livery is recipes, never pixels (the user: "nothing rasterized")
    ...(lv ? { liveries: lv.liveries, livery: lv.livery } : {}),
    ...(rf ? { ref: rf } : {}),
  }, name ? 'the build ' + name : 'the working build', loose);
  // Accepts an envelope OR a bare spec, because a spec pasted out of a console
  // is a perfectly good thing to want to load.
  const unwrap = txt => {
    const o = JSON.parse(txt);
    // CARD CONTRACT (phase 1): the spec's version, else the envelope's (66d_card.js cardSpecOf - a hand-made file that wrote
    // only the envelope's v was read as current and skipped its migrators)
    if (o && o.spec && typeof o.spec === 'object')
      return { name: o.name, spec: (typeof cardSpecOf === 'function' ? cardSpecOf(o) : o.spec), plaque: o.plaque || null,
               log: o.log || newLog(),
               liveries: o.liveries || null, livery: o.livery || null,   // LIVERY-MANAGER
               ref: (o.ref && typeof o.ref === 'object') ? o.ref : null,   // REF-WIZARD: the reference block (a drafting file's too)
               images: null };   // LIVERY-5: an old save's image pages are read and dropped
    if (o && (o.wings || o.fuselage || o.cabin || o.cage))
      return { name: null, spec: o, plaque: null, log: newLog(), images: null };
    throw new Error('not a ' + ((typeof GAME_NAMES !== 'undefined' && GAME_NAMES.game) || 'the game') + ' build');   // WINGSMITH (shown by the import's alert)
  };

  // ---- THE EDITOR, as a load target -------------------------------------
  // The one thing the game could never do (G63). `CAGE_UI.applySpec` is the
  // editor's own route in — cageFromSpec from the TEMPLATE, not from the
  // page's defaults — so a build fully determines the aeroplane instead of
  // inheriting whatever sliders it did not mention.
  const ed = () => (window.CAGE_UI && window.CAGE_UI.applySpec) ? window.CAGE_UI : null;
  const join = () => (window.CAGE_JOIN && window.CAGE_JOIN.export) ? window.CAGE_JOIN : null;

  // ---- THE UPDATE (G63) -------------------------------------------------
  // `build & fly` used to hand the join's output to `set`, which replaces
  // wholesale — so every field the join does not write was silently reset to
  // the generator's defaults on every single build: the name, the registration,
  // the whole paint, the propeller, the cowl, the fuel, the systems, the
  // baggage, the elevator and rudder chords, and every un-measured key of the
  // cabin, gear and tail sections. A build was therefore un-paintable: the
  // colours came back yellow the moment you touched a slider.
  //
  // The join is an UPDATE to the build you already have, which is a different
  // operation from loading a file. `set` keeps its "load replaces, never
  // merges" ruling (a build is a whole aeroplane); `update` merges per KEY, so
  // `gear.x` moves while `gear.fairing` stays.
  //
  // DECLARED HAZARD: a key the join writes only when it can MEASURE it keeps
  // its previous value when the measurement is missing, rather than reverting
  // to derived. That is the right answer when a measurement fails (the last
  // good number beats a silent revert) and the wrong one if a design could
  // lose a part mid-session — which it cannot, because switching designs goes
  // through `set`, not through here.
  // THE MERGE LIVES IN THE CORE now (genSpecMerge, 60_gen_spec.js; SPEC-
  // FIXPOINT G1550) - verbatim, so GATE SPECFIX drives the very merge this
  // page runs through the join's on -> off -> commit round trip (the review's
  // A3 / E2: the join now STATES every row it owns, so a row coming home is
  // a value the merge writes, never an absence it keeps the old value for).
  const merge = (base, over) => genSpecMerge(base, over);

  // ---- THE STOCK DESIGNS ------------------------------------------------
  // What the editor's `presets` menu was. They are BAKED here into ordinary
  // builds so that stock and saved designs travel one code path: a preset used
  // to be applied over `CAGE_PARAMS + PAGE.defaults` while an import started
  // from `CAGE_PARAMS` alone, so the same aeroplane arrived DIFFERENT depending
  // on which door it came through — the sailplane row carried a hand-written
  // patch for exactly that and the piper cub did not.
  //
  // Baking is `template + page defaults + the preset's own overrides`, taken
  // back out through `cageToSpec` as deviations from the template. Read-only:
  // saving a stock design makes your own copy, which is what a stock design is
  // for.
  const STOCK = (() => {
    const out = [];
    try {
      const C = window.CAGE2, PG = window.CAGE_PAGE;
      if (!C || !C.cageToSpec || !PG || !PG.presets) return out;
      for (const nm in PG.presets) {
        const pre = PG.presets[nm] || {};
        // WHERE THE ROW STARTS FROM (see the piper cub row in
        // _cage_page5.js). A preset written against this page starts from
        // the page's own aeroplane; a row imported from a saved build
        // starts from the TEMPLATE, because `spec.cage` is deviations from
        // the template and laying one over the page defaults leaks every
        // key the export does not mention.
        const full = pre._base === 'template'
          ? Object.assign(C.cageDefaults(), pre)
          : Object.assign(C.cageDefaults(), PG.defaults || {}, pre);
        delete full._base;
        // A STOCK DESIGN IS A WHOLE BUILD when the page declares one. The
        // cage alone made an aeroplane — the generator fills the rest — but
        // it made the GENERATOR's aeroplane: default wing, default engine,
        // yellow paint. `builds` carries the sections the cage cannot.
        const spec = { cage: C.cageToSpec(full) };
        const B = (PG.builds || {})[nm];
        if (B) Object.assign(spec, JSON.parse(JSON.stringify(B)));
        out.push({ name: nm, spec });
      }
    } catch (e) {}
    return out;
  })();
  const stockByName = n => {
    for (const s of STOCK) if (s.name === n) return s;
    return null;
  };
  // ---- CANDIDATE OFFICIAL (the user, 2 Nov) ----------------------------------------------------------------------
  // THE STAGING POOL: aeroplanes designed and built, not validated - committed files under builds/candidates/ (its
  // index.json names them), so every machine shows the same ones and none of them lives in the browser's storage. A
  // candidate opens like a stock design: UNNAMED, no plaque, an empty logbook (it claims no certificate), and in a career
  // its first Save is the purchase any new airframe is. Not in the career's catalogue, the contracts or the story. The
  // index is fetched on the first open of the rack or the new-aeroplane cards and kept (an empty answer asks again).
  const CAND_DIR = 'builds/candidates/';
  let candP = null;
  // CHOOSER-NOTES (the EMPTY-STAND look's F5; the user 4 Nov: "of course"): a career's player reads a candidate's name, not
  // the developer's note or file; the sandbox and the dev career keep both. Every card reads its row from here
  const candRow = c => {
    const dev = !(window.FLYDIY_MODE === 'career' && !(window.WELCOME && window.WELCOME.mode && window.WELCOME.mode.dev));
    return Object.assign({}, c, { note: dev ? c.note : '', tip: (dev ? c.file + ': ' : '') + 'designed and built, not validated - no certificate' });
  };
  // SEA-OFF (SEAPLANES-LAND 8 Nov): an index row marked lab (the Super Petrel, while seaplanes land switched off) is in
  // neither pool unless the lab switch is on (_cage_gear.js RETRACT_LAB: the dev toggle, ?retract=lab)
  const labOk = p => !p.lab || (typeof window.CAGE_RETRACT_LAB === 'function' && (() => { try { return !!window.CAGE_RETRACT_LAB(); } catch (e) { return false; } })());
  const candidates = () => {
    if (isBeta()) return Promise.resolve([]);   // (BETA: the beta's own plane list only, no candidates)
    if (!candP) {
      candP = (typeof fetch === 'function' ? fetch((window.FLYDIY_ADDR ? window.FLYDIY_ADDR(CAND_DIR + 'index.json') : CAND_DIR + 'index.json')).then(r => (r.ok ? r.json() : null)) : Promise.resolve(null))
        .then(j => (j && Array.isArray(j.planes) ? j.planes.filter(p => p && !p.official && !p.hide && labOk(p) && typeof p.file === 'string' && /^[\w .()-]+\.json$/.test(p.file)) : []),   // official: true = on the Official list, not a candidate (All planes opens it)
              () => []);
      candP.then(l => { if (!l.length) candP = null; });
    }
    return candP.then(l => l.map(candRow));
  };
  // the pool's official rows, on the chooser in their own group (the user 4 Nov: "yes, both on the chooser"); the same door as a candidate
  const officialPool = () => (typeof fetch === 'function' ? fetch((window.FLYDIY_ADDR ? window.FLYDIY_ADDR(CAND_DIR + 'index.json') : CAND_DIR + 'index.json')).then(r => (r.ok ? r.json() : null)) : Promise.resolve(null))
    .then(j => (isBeta() ? [] : ((j && j.planes) || []).filter(p => p && p.official && labOk(p)).map(c => Object.assign(candRow(c), { tip: 'official' }))), () => []);   // (BETA: none)
  const loadCandidate = c => { const w = waitOn(c.name || c.file); return fetch(CAND_DIR + encodeURIComponent(c.file))
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
    // PC6-LIVERIES: a card's own liveries (the file's { liveries, livery }, 66c_livery.js) come with it; no plaque, an empty log
    .then(t => { const g = unwrap(t); w.go(() => loadSpec(g.spec, '', null, null, null, lvOf(g), g.ref)); })
    .catch(e => { w.done(); alert('That candidate could not be loaded: ' + c.file + ' (' + ((e && e.message) || e) + ')'); }); };
  // PLANE-LISTS (the user 4 Nov, off the all-planes sheet: "so we have an exhaustive list"): builds/lists/plane_lists.json, every
  // aeroplane we have. PLANE-LIST (the user 10 Nov, the classes): REPRODUCTIONS (the types REAL-FIGURES tests against the real
  // aircraft), STORY (the story's planes and the career's fleet), ORIGINALS (the game's own designs), WIP - the player's four;
  // NEXT (a reproduction's next version, until it replaces its type), LEGACY (the test planes the gates fly) and ARCHIVE: the
  // developer's only. The All planes screen (new_plane.js) reads it. A row opens like a candidate, unnamed with no plaque and an
  // empty log; a stock row as a stock design. A lab row (the seaplane switch, SEA-OFF) shows when the lab is on.
  const LISTS_FILE = 'builds/lists/plane_lists.json';
  const OFFICIAL_FILE = 'builds/lists/official_planes.json';
  // BETA: the flag as welcome.js reads it (beta.html: ?beta=1, remembered as flydiy.beta)
  // (?beta=0 leaves the beta: the remembered flag cleared, as welcome.js does)
  const isBeta = () => { try { const q = (window.location && window.location.search) || '';
    // (the user 4 Dec, 'stuck in beta test mode': the beta is the ADDRESS only now - ?beta=1 - and the old remembered flag is cleared)
    localStorage.removeItem('flydiy.beta');
    return /[?&]beta=1(&|$)/.test(q); } catch (e) { return false; } };
  let officialP = null;
  const officialRows = () => {
    if (!officialP) officialP = (typeof fetch === 'function' ? fetch((window.FLYDIY_ADDR ? window.FLYDIY_ADDR(OFFICIAL_FILE) : OFFICIAL_FILE)).then(r => (r.ok ? r.json() : null)) : Promise.resolve(null))
      .then(j => (j && Array.isArray(j.rows) ? j.rows.map(Number).filter(Number.isFinite) : null), () => null);
    return officialP;
  };
  // (BOAT-LAB, the user 15 Dec: the boat lab's prototypes, "I'll test them, and they should not appear in the beta" - the
  // normal game shows them in their own section; the beta never does: it lists the official rows only)
  const PLAYER_CLASSES = ['reproduction', 'story', 'original', 'wip', 'boatlab'];
  // the developer's page (dev.html, or the welcome's dev mode): the lists' next / legacy / archive rows and the candidate pool
  // (REGROUP, 24 Dec: the Fleet asks it too - the player's pickers show Real and Fantasy only, the candidates the developer's)
  const isDev = () => /dev\.html/.test((window.location && window.location.pathname) || '') || !!(window.WELCOME && window.WELCOME.mode && window.WELCOME.mode.dev);
  let listsP = null;
  const planeLists = () => {
    if (!listsP) {
      listsP = (typeof fetch === 'function' ? fetch((window.FLYDIY_ADDR ? window.FLYDIY_ADDR(LISTS_FILE) : LISTS_FILE)).then(r => (r.ok ? r.json() : null)) : Promise.resolve(null))
        .then(j => (j && Array.isArray(j.planes) ? j.planes : []), () => []);
      listsP.then(l => { if (!l.length) listsP = null; });
    }
    const dev = isDev();
    const visible = l => l.filter(p => p && (dev || (PLAYER_CLASSES.includes(p.list) && labOk(p) && !p.rides)));
    const publicRow = (p, official) => Object.assign({}, p, { official, note: '', tip: '' });
    if (dev && !isBeta()) return listsP.then(l => visible(l).map(p => Object.assign({}, p, { note: p.note, tip: p.file || '' })));
    return Promise.all([listsP, officialRows()]).then(([l, ids]) => {
      if (!ids) return isBeta() ? [] : visible(l).map(p => publicRow(p, false));
      const by = new Map(l.map(p => [p.n, p]));
      const official = ids.map(n => by.get(n)).filter(p => p && !p.deleted).map(p => publicRow(p, true));
      if (isBeta()) return official;
      const selected = new Set(ids);
      const wip = visible(l).filter(p => !p.deleted && !selected.has(p.n))
        .map(p => publicRow(Object.assign({}, p, { list: p.list === 'boatlab' ? 'boatlab' : 'wip' }), false));   // (BOAT-LAB: its own section)
      return official.concat(wip);
    });
  };
  // CAR (13 Nov; the user's must-land list: "a ROBUST car detection: a vehicle kind on the save/spec, not a guess from its
  // shape ... cars live in builds/lists/vehicles.json ... put apart in the fleet manager"): THE VEHICLES LIST (FLAGSHIP's
  // file; the CAR session's to read). A row is { kind ('car' when absent), name, file, thumb?, note? }; it opens through
  // openListed like a plane row. The kind of a BUILD is window.VEHICLE_KIND below (the Fleet's contract)
  const VEHICLES_FILE = 'builds/lists/vehicles.json';
  let vehP = null;
  const vehicleList = () => {
    if (!vehP) {
      // (the layers and the switches: VEHICLE_KIND.layers, src/viewer/vehicle_kind.js - the list is validated then candidate,
      // each row carrying its layer as `layer`)
      vehP = (typeof fetch === 'function' ? fetch((window.FLYDIY_ADDR ? window.FLYDIY_ADDR(VEHICLES_FILE) : VEHICLES_FILE)).then(r => (r.ok ? r.json() : null)) : Promise.resolve(null))
        .then(j => { const L = window.VEHICLE_KIND && window.VEHICLE_KIND.layers ? window.VEHICLE_KIND.layers(j) : { validated: [], candidate: [] };
          return L.validated.map(v => Object.assign({ layer: 'validated' }, v)).concat(L.candidate.map(v => Object.assign({ layer: 'candidate' }, v))); }, () => []);
      vehP.then(l => { if (!l.length) vehP = null; });
    }
    return vehP;
  };
  // WS-618: a listed row's file read and unwrapped (its row's over applied) - the first visit's Cub, asked for at once (below)
  const fetchListed = p => fetch(p.file.split('/').map(encodeURIComponent).join('/'))
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
    .then(t => { const g = unwrap(t); for (const k in p.over || {}) g.spec[k] = Object.assign({}, g.spec[k], p.over[k]); return g; });
  // WS-618: ...and stood as THE FIRST BUILD's spec, before the boot builds anything (the boot builds it once - the way a saved
  // working build is restored above, and what loadSpec would set without its build: the boot's own seed is the build)
  const adoptListed = (p, g) => {
    spec = whole(g.spec); listedRow = null; slotName = ''; plaque = null; log = newLog(); livs = lvOf(g); refB = g.ref || null; wipImages = null;
    try { if (window.REF_BLOCK) window.REF_BLOCK.loaded(); } catch (e) {}
    listedRow = { file: p.file, row: p.thumb || (p.n != null ? 'list:' + p.n : ''), spec };
  };
  const openListed = p => {
    // (the last SHAPE ROW, 55 Spitfire - no card - was deleted with the archetypes, the user 24 Dec: "delete 55, 32 and 37,
    // and keep 52"; GATE PLANELISTS refuses a shape row)
    if (p.stock) { loadStock(p.stock); return; }
    if (p.gen) { waitOn(p.name).go(() => loadSpec(api.defaults(), '')); return; }
    // WS-498 (22 Dec, the cockpit census: row 52's floats C172 failed to load in the dev's list): a row whose file RIDES
    // another branch (`rides`, not landed - the dev's only, never a player's) has no file here; say so, fetch nothing
    if (p.rides) { alert(p.name + ': its file waits on branch ' + p.rides + ' (not landed yet), so there is nothing to load here.'); return; }
    const w = waitOn(p.name);
    return fetch(p.file.split('/').map(encodeURIComponent).join('/'))
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(t => { const g = unwrap(t); for (const k in p.over || {}) g.spec[k] = Object.assign({}, g.spec[k], p.over[k]);
        w.go(() => { loadSpec(g.spec, '', null, null, null, lvOf(g), g.ref);
        // the fiche's rec.listFile / listRow (FICHE_BOARD's ctx): the row this plane was opened from, while it is the one on the stand
        listedRow = { file: p.file, row: p.thumb || (p.n != null ? 'list:' + p.n : ''), spec }; }); })
      .catch(e => { w.done(); alert('That aeroplane could not be loaded: ' + p.file + ' (' + ((e && e.message) || e) + ')'); });
  };

  let spec = api.defaults();
  let listedRow = null;
  let slotName = '';
  let plaque = null, log = newLog();
  // LIVERY-MANAGER: the build's saved liveries, { liveries, livery } or null (a hand-edited list is cleaned on use)
  let livs = null;
  // REF-WIZARD: the build's reference block (ref_block.js), or null - never the previous plane's
  let refB = null;
  // CARD CONTRACT (phase 1, C5): the import's note - the report of the file just read (66d_card.js cardRead), shown on the
  // stand until the next load or its x; impAsk: Save asks once first (a newer file, a part shown as another)
  let impAsk = null, impEl = null;
  function importNote(rep, asked, nm) {
    impAsk = rep && typeof cardNeedsAsk === 'function' && cardNeedsAsk(rep) ? rep : null;
    const L = rep && typeof cardNote === 'function' ? cardNote(rep).slice() : [];
    if (rep && asked != null && nm != null && String(asked).trim() !== nm)
      L.push('Imported as \u201c' + nm + '\u201d' + (/ @/.test(String(asked)) ? ' (a career\u2019s airframe name is not taken over by a file).' : ': a plane of that name is already saved here.'));
    if (!L.length) { if (impEl) impEl.hidden = true; return; }
    if (typeof document === 'undefined' || !document.createElement || !document.body) return;
    if (!impEl) {
      impEl = document.createElement('div'); impEl.id = 'gImpNote'; impEl.setAttribute && impEl.setAttribute('role', 'status');
      impEl.setAttribute && impEl.setAttribute('style', 'position:fixed;z-index:8990;top:calc(env(safe-area-inset-top,0px) + 56px);left:50%;transform:translateX(-50%);' +
        'width:min(560px, calc(100vw - 20px));box-sizing:border-box;padding:10px 40px 10px 14px;background:#f3ead6;color:#2a241c;border:1px solid #c9a43a;' +
        "border-left:4px solid #c9a43a;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.35);font:13px/1.45 'IBM Plex Sans',system-ui,sans-serif");
      document.body.appendChild(impEl);
    }
    while (impEl.firstChild) impEl.removeChild(impEl.firstChild);
    if (impEl.children && impEl.children.length) impEl.children.length = 0;
    for (const t of L) { const p = document.createElement('div'); p.textContent = t; impEl.appendChild(p); }   // (text, never HTML: the file wrote it)
    const x = document.createElement('button'); x.type = 'button'; x.textContent = '\u00d7'; x.title = 'Close';
    x.setAttribute && x.setAttribute('style', 'position:absolute;top:4px;right:6px;min-width:32px;min-height:32px;background:none;border:0;color:#6b5f4c;font-size:20px;cursor:pointer');
    x.addEventListener('click', () => { impEl.hidden = true; });
    impEl.appendChild(x);
    impEl.hidden = false;
    impEl.lines = L;   // (the gates read what it says)
  }
  const lvOf = g => (g && Array.isArray(g.liveries) && g.liveries.length ? { liveries: g.liveries, livery: g.livery || null } : null);
  // RESTORE THE WORKING BUILD. A reload used to be destructive — the spec lived
  // only in this closure and nothing wrote it anywhere — which is exactly how a
  // build gets lost. Anything unreadable is ignored rather than thrown: a
  // corrupt autosave must not stop the garage opening.
  {
    const wip = lsGet(WIP);
    if (wip) try {
      const got = unwrap(wip);
      spec = got.spec; plaque = got.plaque; log = got.log; livs = lvOf(got); refB = got.ref || null;
      wipImages = null;                    // LIVERY-5: an old save's image pages are dropped
      try { if (typeof genNormaliseSpec === 'function') spec = genNormaliseSpec(spec); }
      catch (e) {}
      // and WHICH BUILD it was, so Save still knows its target after a reload.
      // Only if that slot still exists — a name pointing at a build that was
      // deleted would make Save silently resurrect it.
      if (got.name && lsGet(SLOT + got.name) != null) slotName = got.name;
    } catch (e) {}
  }
  // FIRST LOAD = THE PLANE LIST'S CUB (3 Dec, the user: "on first load, what's loading in the garage? Should be the Cub";
  // then "The wrong Cub is loaded by default, we need the exact one from the plane list"): a FIRST load (no working build
  // saved on this device) stands THE canon Piper Cub - the plane list's row 1 (F-BCUB), through the list's own door
  // (openListed: the load card, the join), in the beta AND the game. G770's boot default (the same card, inlined by build.js) stands
  // (and the core's GEN_DEFAULT the rigs' and gates'), shown until the file lands. A saved working build always wins. Not on
  // a rig (webdriver / headless, or an ?intro=0 rig address): their own build is imported over a fresh profile - unless the
  // address asks for it (?firstcub=1, GATE BETA's). window.GARAGE_FIRST_CUB: the row and file it opened
  // WS-450 (the user, 21 Dec, a laptop's first visit: "In a first visit, I'd want the cub latest version to be loaded, not the new
  // plane menu"): THE CUB IS THE FIRST VISIT'S DOOR, the chooser no longer opens over it. window.GARAGE_FIRST_CUB_P, set here at
  // once, says whether the Cub is coming (true) or not (false: no list, no row 1, a build saved meanwhile); design_flow.js's
  // first-launch chooser waits for it and opens only on false. ?newplane=1 (a rig that looks at the first-launch door) asks for
  // the Cub as ?firstcub=1 does, since the Cub is that door now. A list that has not answered in 8 s (a stalled fetch) is false:
  // the chooser then opens as before, and the Cub is not stood under it when the list comes late
  if (typeof window !== 'undefined' && !lsGet(WIP)) {
    const q = (window.location && window.location.search) || '';
    const nav = window.navigator || {};
    const rig = !!(nav.webdriver || /HeadlessChrome/.test(nav.userAgent || '')) || /[?&]intro=0(&|$)/.test(q);
    if (!rig || /[?&](firstcub|newplane)=1(&|$)/.test(q))
      window.GARAGE_FIRST_CUB_P = new Promise(res => { let done = false; const end = v => { if (!done) { done = true; res(v); } };
        // WS-618 (25 Dec; the HP's first visit, profiled: the stand built the page's default, then this door loaded the Cub over it -
        // ONE 9.9 s task, a second whole build): THE LISTED CUB IS THE FIRST BUILD. The list and the Cub's file are asked for here,
        // at once; the boot's 'building your aeroplane' (app.js) claims the answer through window.GARAGE_BOOT_SEED and stands the
        // Cub as the spec it builds - the way a saved working build is restored - so a first visit builds ONE aeroplane. With no
        // boot to claim it (a page without the boot's steps, or a boot already over), the Cub comes through the list's door as
        // before. No Cub (no list, no row 1, its file refused - offline -, a build saved meanwhile): the default, and the chooser.
        // WS-450b, kept as the fallback for a list that never answers: the 8 s count only of the page's FREE time (a 250 ms tick,
        // a gap counts 0.5 s at most) - a boot that holds the thread does not run it out while the answer waits to be read
        let seed = null, settled = false, claimed = false, doored = false;
        const waiters = [];
        // the two 250 ms polls below: a setTimeout chain (every host of garage.js gives setTimeout, not all give setInterval);
        // f() true = go on. A host whose setTimeout runs the callback AT ONCE (UISMOKE's stand-in) has no clock: the chain stops
        // there rather than recursing
        const every = (f, ms) => { const arm = () => { let now = true; setTimeout(() => { if (!now && f()) arm(); }, ms); now = false; }; arm(); };
        const door = s => {   // the list's door, once the boot cannot take the Cub any more
          if (claimed || doored) return;
          doored = true;
          if (lsGet(WIP)) { end(false); return; }
          window.GARAGE_FIRST_CUB = { n: s.row.n, file: s.row.file || null }; openListed(s.row); end(true);
        };
        const afterBoot = s => {
          const B = window.BOOT;
          if (!B || B.state === 'gone') { door(s); return; }
          every(() => { if (claimed) return false; if (!window.BOOT || window.BOOT.state === 'gone') { door(s); return false; } return true; }, 250);
        };
        const settle = s => {
          if (settled) return;
          settled = true; seed = s;
          for (const f of waiters.splice(0)) f(s);
          if (!s) { end(false); return; }
          if (!claimed) afterBoot(s);
        };
        let free = 0, last = Date.now();
        every(() => { const now = Date.now(); free += Math.min(now - last, 500); last = now;
          if (settled) return false; if (free >= 8000) { settle(null); return false; } return true; }, 250);
        setTimeout(() => { try { planeLists().then(l => { if (settled) return; const cub = (l || []).find(p => p && p.n === 1);
          if (!cub || lsGet(WIP)) { settle(null); return; }
          if (!cub.file || cub.shape || cub.stock || cub.gen || cub.rides) { settle({ row: cub, g: null }); return; }   // (not a file row: its own door)
          fetchListed(cub).then(g => settle({ row: cub, g }), () => settle(null)); }, () => settle(null)); } catch (e) { settle(null); } }, 0);
        // THE BOOT'S CLAIM: resolves when the first build's spec is decided - true when the Cub stands as it
        window.GARAGE_BOOT_SEED = () => {
          if (doored) return Promise.resolve(false);
          claimed = true;
          return new Promise(r => { if (settled) r(seed); else waiters.push(r); }).then(s => {
            if (!s) return false;
            if (!s.g || lsGet(WIP)) { claimed = false; if (lsGet(WIP)) end(false); else afterBoot(s); return false; }
            adoptListed(s.row, s.g);
            window.GARAGE_FIRST_CUB = { n: s.row.n, file: s.row.file || null }; end(true);
            return true;
          });
        };
      });
  }

  // REBUILD, post-panel: the bridge apply plus the WIP autosave the old
  // panel's rebuild always did. Loading a build still rebuilds the
  // aeroplane; nothing refreshes rows that no longer exist.
  //
  // The WIP is written with a NULL name when the build is unnamed. It used to
  // be written with the literal string 'working', which meant a user who saved
  // a build actually called `working` had every later unnamed session silently
  // adopt it as its slot.
  let wipRefused = false;
  // WS-550 (A0, 23 Dec: opening a fiche that loads the plane onto the stand must not lose unsaved work): the build as it
  // stood after its last load or save - spec, liveries, reference. GARAGE_SPEC.unsaved() is true for a build changed since,
  // or a slotless one nothing opens again (the WIP keeps it only until another plane is loaded over it)
  let cleanAt = null;
  // (reopen: the build came, untouched, from a source that opens it again - a plane-list row, a candidate, a stock design, a
  // generated row: with no slot it is still no loss. Those loads, and only those, call loadSpec with no name, no plaque and
  // no log (a slot, a file, GARAGE_SPEC.set - newLog() - and the chooser's births pass one); loadSpec reads it from its own
  // arguments. A slotless build restored from the autosave (no loadSpec: cleanAt stays null) is the player's work)
  let reopen = false;
  const cleanKey = () => { try { return JSON.stringify([spec, livs || null, refB || null]); } catch (e) { return null; } };
  const writeWip = () => {
    const env = envelope(slotName, spec, plaque, log);
    if (env == null) return;                       // G2630: not finite - the last good autosave stands (jsonFinite said why)
    const ok = lsSet(WIP, env);
    // REVIEW 2026-10-04 (B19): under the storage quota lsSet returns false and the autosave died silently from then on
    if (!ok && !wipRefused) { wipRefused = true; console.warn('flyDiy: the working build could not be autosaved (storage full or blocked) - Save as a named build or free a slot'); }
    if (ok) wipRefused = false;
    return ok;
  };
  function rebuild() {
    api.apply(spec);
    writeWip();
  }
  // REF-WIZARD: the reference section, the blueprint desk and the wizard edit THIS build's block through ref_block.js;
  // a write is kept at once (the working build), the slot on the next Save - as the liveries are
  try { if (window.REF_BLOCK) window.REF_BLOCK.bind({ get: () => refB, set: v => { refB = v || null; writeWip(); } }); } catch (e) {}

  // ---- WHAT "THE BUILD" IS WHEN YOU SAVE IT (2026-09-03) ----------------
  // THE SPEC IS A CACHE OF THE EDITOR, and nothing refreshed it when you
  // edited. `spec` was written by exactly four things — a LOAD, a ROLL-OUT,
  // the boot seed and a bench test — each of them a call to app.js's
  // `syncBuild`, which runs the join over the editor's live parameters and
  // merges the result in. Moving a slider was not one of them.
  //
  // So SAVE, EXPORT and the autosave all read the aeroplane AS IT WAS AT THE
  // LAST ROLL-OUT. Measured on a stock jodel: twelve rows moved across the
  // cowl, wing, tail and cabin, NONE of them in the spec at save time, and
  // fifteen rows silently reverted by the save -> load round trip. The cowl
  // is the worst hit of all, because polishing one is twenty slider-minutes
  // during which nobody presses roll out. (The user: "despite having pressed
  // save then load and export, it has changed a lot.")
  //
  // `commit` is the one answer: every door that PERSISTS the build asks the
  // editor what the aeroplane is first. GATE SAVE holds both halves — the
  // round trip, and the rule that each door calls this.
  //
  // IT DOES NOT REBUILD, AND IT DOES NOT RE-FREEZE THE VISUAL. `syncBuild`
  // ends in `GARAGE_SPEC.update`, which calls `rebuild` -> `api.apply` -> a
  // full aircraft switch; and it re-bakes G46's frozen visual on the way.
  // Both are right for rolling out and wrong for something that runs after
  // every slider pause: MEASURED on the built artifact, `J.export()` is 8-16
  // ms and `J.snapshot()` is 950 — and the snapshot never reaches the file at
  // all (it sets `window.CAGE_VISUAL`; the save carries no mesh bytes, which
  // was G46's whole point). So this takes the join's answer and writes it
  // down, nothing else. What FLIES, and what the visual is, still change only
  // when you roll out — exactly as before.
  let committing = false;
  // WHO WANTS TO KNOW THE AEROPLANE CHANGED (2026-09-11). The balance
  // readouts used to fire 300 ms after a BUILD and read this shelf — which
  // the join only reaches through `commit` 900 ms after the same build — so
  // the CG the panel showed was the previous edit's, and the amber post in
  // the room moved only on roll-out. The readouts now hang off the commit
  // itself: the spec as MERGED is the one thing worth computing on.
  const onCommitFns = [];
  function onCommit(fn) { if (typeof fn === 'function') onCommitFns.push(fn); }
  // WS-552 (A0, 23 Dec): A SAVE OR A FLY IN THE HANDSHAKE'S WINDOW TAKES THE SETTLED STATION. A loaded floatplane stands its
  // step on the load's second-round CG (loadSpec below), and the energy layer's CG handshake moves it once the worker's
  // answer lands (_cage_energy.js balanceApply, G396: the twin floatplane's step 7 cm forward, x 1.292 -> 1.220, node's
  // 3c station). A Save or a roll-out before that answer wrote or flew the first station - and a saved station is HELD
  // on the next load (G3700), so it stayed wrong until an edit. The handshake's loop runs here at
  // once: the CG of the spec as the join now reads it (buildGen's nodes, mass-weighted - app.js's and node's own sum)
  // against the CG the step was stood on (CAGE_FLOAT.cgM); moved past the handshake's 2 cm, the editor builds again on
  // it - the same rule and the same station, without the wait. A floatplane only, never a held station (a load pays
  // nothing: only the doors that write or measure the station call it). NOT GATED ON THE HANDSHAKE BEING BUSY: the join
  // commits ~900 ms after a build, so straight after a load no balance job is out yet and the handshake reads quiet
  // while the step still stands on the first CG (ci-results-floatcg-race-3: a Save at once settled 0 builds, x 1.292 on
  // the fix as on master). The loop is its own measure - a settled station costs one buildGen and builds nothing.
  // settleFloatCg.why: the last call's reason (GATE JOINPARITY's early capture records it)
  function settleFloatCg() {
    const E = ed(), UI = window.CAGE_UI, P = UI && UI.P, F = window.CAGE_FLOAT;
    settleFloatCg.why = 'not a floatplane';
    if (!E || typeof E.build !== 'function' || !P || !(+P.gearFloats > 0)) return 0;
    if (typeof buildGen !== 'function') { settleFloatCg.why = 'no buildGen'; return 0; }
    if (typeof window.CAGE_FLOAT_HELD === 'function' && window.CAGE_FLOAT_HELD()) { settleFloatCg.why = 'held (G3700)'; return 0; }
    let builds = 0;
    settleFloatCg.why = 'settled';
    for (let it = 0; it < 8; it++) {
      const J = join(); if (!J) { settleFloatCg.why = 'no join'; break; }
      // WS-784: AN EDITED FLOATPLANE STANDS ON ITS SPEC'S CANON (_cage_float.js floatCgSolve): the canon of the spec as the
      // join now reads it, and the float layer's key of it against the key the step stood on - another key builds once
      // more, the same key is the same station to the bit. The float layer answers null as loaded: the 2 cm loop below
      {
        const KEY = window.CAGE_FLOAT_CGKEY, EN = window.CAGE_ENERGY;
        let K = null, k = null;
        if (typeof KEY === 'function' && EN && typeof EN.floatCanon === 'function') {
          try { K = EN.floatCanon(JSON.parse(JSON.stringify(merge(spec, J.export()))), { buildGen }); k = K ? KEY(K) : null; }
          catch (e) { k = null; }
        }
        if (k != null) {
          window.FLYDIY_CG_CANON = K;
          const F0 = window.CAGE_FLOAT;
          if (F0 && F0.cgKey === k) break;
          try { UI.buildWhy = 'cg'; E.build(); builds++; } catch (e) { settleFloatCg.why = 'build: ' + e.message; break; }
          const F1 = window.CAGE_FLOAT;
          if (!F1 || F1.cgKey !== k) { settleFloatCg.why = 'the build kept its CG'; break; }
          continue;
        }
      }
      let cx = 0, cy = 0, mm = 0;
      try { const d = buildGen(JSON.parse(JSON.stringify(merge(spec, J.export()))));   // (a copy: the merge is shallow, buildGen clamps)
            for (const n of d.nodes) { cx += n.p[0] * n.m; cy += n.p[1] * n.m; mm += n.m; } } catch (e) { settleFloatCg.why = 'buildGen: ' + e.message; break; }
      // (the CG the step was stood on, as balanceApply reads it: the float layer's record, else the one published)
      const was = (F && F.cgM) || window.FLYDIY_CG_MODEL;
      if (!(mm > 0) || !was) { settleFloatCg.why = 'no CG to compare'; break; }
      if (!(Math.hypot(was[0] - cx / mm, was[1] - cy / mm) > 0.02)) break;
      window.FLYDIY_CG_MODEL = [cx / mm, cy / mm];
      try { UI.buildWhy = 'cg'; E.build(); builds++; } catch (e) { settleFloatCg.why = 'build: ' + e.message; break; }
      // (a build that did not stand the step on this CG - a deferred float layer - is not looped on)
      const now = F && F.cgM;
      if (now && Math.hypot(now[0] - cx / mm, now[1] - cy / mm) > 1e-6) { settleFloatCg.why = 'the build kept its CG'; break; }
    }
    return builds;
  }
  function commit() {
    if (committing) return false;
    const J = join();
    if (!J || !ed()) return false;
    committing = true;
    // WS-752: AN EXACT DOOR (a save, a roll-out, a load's commit, a page going away) commits on the floor its stance stands
    // on: a floor answer still out on the readouts' thread is settled here, on this thread (app.js). Inside `committing`: the
    // autosave that waited for that answer is this commit (its own call returns at once)
    { const FL = window.FLYDIY_FLOOR; if (FL && FL.pending && FL.pending()) { try { FL.flush(); } catch (e) {} } }
    let ok = false;
    try {
      spec = merge(spec, JSON.parse(JSON.stringify(J.export())));
      writeWip();
      ok = true;
      // EDITOR-WINS 1a: the autosave after any edit, wherever it came from - the history's catch-all diff (one, later)
      try { if (typeof window !== 'undefined' && window.EDIT_HISTORY_COMMIT) window.EDIT_HISTORY_COMMIT(); } catch (e) {}
    } catch (e) { ok = false; }
    finally { committing = false; }
    if (ok) for (const fn of onCommitFns) { try { fn(); } catch (e) {} }
    return ok;
  }
  // THE AUTOSAVE FOLLOWS THE SLIDER, AT A DISTANCE. A commit runs the whole
  // join, so it cannot ride every pixel of a drag — it rides the pause after
  // one. Without it a page reload still lost the polish, which is the same
  // bug wearing the WIP's clothes.
  // 900 -> 400 ms (2026-09-11): the export is 8-16 ms measured, and the
  // instruments the commit now feeds want the pause after a drag, not a
  // second's grace on top of it.
  let touchT = null;
  function touch() {
    if (committing || !LS || typeof setTimeout !== 'function') return;
    if (touchT && typeof clearTimeout === 'function') clearTimeout(touchT);
    // (WS-752: the autosave WAITS for a floor answer out on the readouts' thread - app.js floorSettle - rather than
    // settle it here; it commits when the answer lands, 1.5 s at most)
    const go = () => { const FR = window.FLIGHT_REC; if (FR && FR.time) FR.time('garage commit', commit); else commit(); };
    touchT = setTimeout(() => { touchT = null; const FL = window.FLYDIY_FLOOR; if (FL && FL.wait && FL.wait(go)) return; go(); }, 400);
  }
  // WS-051 (MOBILE-LOOP, 28 Nov 2026): THE PAUSE NEVER COMES WHEN THE TAB GOES. On a phone the user switches to a photo of
  // the reference aeroplane in the middle of an edit; mobile Chrome may then freeze or discard the page, and a commit
  // still waiting out its 400 ms was lost - the reload came back on the build before the last edit. The page going
  // hidden (visibilitychange) or away (pagehide, the last event a discarded tab gets) commits what is waiting, now.
  function flushTouch() {
    // (WS-552: ...and a floatplane hidden in its CG handshake's window - the load's autosave holds the first station, and a
    // discarded tab restores it HELD: settled here, and committed when that moved the step)
    let settled = 0; try { settled = settleFloatCg(); } catch (e) {}
    // (WS-752: ...and an autosave waiting for a floor answer: commit() settles the floor here and commits)
    const FL = window.FLYDIY_FLOOR, floorWait = !!(FL && FL.pending && FL.pending());
    if (!touchT && !settled && !floorWait) return;
    if (touchT && typeof clearTimeout === 'function') clearTimeout(touchT);
    touchT = null;
    try { commit(); } catch (e) {}
  }
  if (typeof document !== 'undefined' && document.addEventListener)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushTouch(); });
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pagehide', flushTouch);

  // ---- the shelf --------------------------------------------------------
  // Load replaces the spec wholesale and rebuilds from it. It does NOT merge:
  // a build is a whole aeroplane, and merging one into another gives you a
  // third thing that nobody designed.
  //
  // ...and it now loads THE EDITOR TOO. That was the missing half: the game
  // rebuilt its aeroplane and the editor went on showing the page template, so
  // the next export overwrote the build you had just opened with the template
  // you never asked for. When the editor is up, the load runs back OUT through
  // the join as well, so the flying spec and the editor cannot disagree about
  // what you just opened — which is also how a stock design, whose file is a
  // cage and nothing else, arrives as a whole aeroplane.
  // A LOADED FILE IS NORMALISED ON THE WAY IN (G63). A build file may be
  // PARTIAL — a stock design is a cage and nothing else, a hand-written one
  // might be a paint and nothing else — and the generator fills the rest at
  // build time, so the aeroplane looked right. What was wrong was the spec the
  // shelf then held: it carried only the sections the file mentioned, so the
  // next export through the join had no paint, no name and no propeller to
  // preserve, and `update`'s whole point evaporated. Normalising here fills
  // every missing section from GEN_DEFAULT while KEEPING every derived null,
  // which is the one thing that must not be frozen.
  const whole = s => {
    try { return (typeof genNormaliseSpec === 'function') ? genNormaliseSpec(s) : s; }
    catch (e) { return s; }
  };
  // LOAD-WAIT (2 Dec, the user: "we need a wait feedback when loading a plane"): THE CARD SAYS SO AT ONCE - the plane's
  // name and 'loading...', in the garage's look, the moment a plane is picked (a list row, a slot, a stock design, a
  // candidate, a file); the heavy build then waits two frames and a task so the card has PAINTED first (a phone that
  // builds in the click's own task never shows it). WS-248 (the user, 7 Dec: "the message when loading a plane should be more
  // visible and feature a small animation (the 3 dots is enough)"): 17 px, the plane's name in bold, an amber edge, and three
  // dots that pulse in CSS keyframes (and, the user the same day: "change the background color of the message too, it's not
  // visible on black/dark" - a light cream card, dark text, the amber edge) on OPACITY alone (will-change: the compositor's - the build holds the main thread,
  // and a compositor animation keeps moving through it); no timer, nothing runs once the card is gone. It goes when
  // the load returns or throws (finally), a fetch's error takes it away, and a 60 s fail-safe removes it whatever
  // happens. GARAGE_SPEC.set and the tools' doors stay synchronous (nothing waits there)
  let waitEl = null, waitN = 0, waitT = null;
  const waitHide = () => {
    if (--waitN > 0) return;
    waitN = 0;
    if (waitT) { clearTimeout(waitT); waitT = null; }
    if (waitEl) { try { waitEl.remove(); } catch (e) {} waitEl = null; }
  };
  const waitOn = label => {
    waitN++;
    if (!waitEl && typeof document !== 'undefined' && document.body) {
      waitEl = document.createElement('div');
      waitEl.id = 'gLoadWait'; waitEl.setAttribute('role', 'status');
      // bottom-left like the bench's cards (GATE CARDS: the user, 8 + 12 Oct, nothing drawn in the middle of the view)
      waitEl.style.cssText = 'position:fixed;left:calc(var(--ws-left, 0px) + 22px);bottom:22px;z-index:99999;padding:14px 22px 14px 18px;' +
        'border-radius:8px;background:#f4ecdb;color:#211d16;border:1px solid rgba(0,0,0,.28);border-left:5px solid #d98a14;' +
        'font:500 17px/1.35 system-ui,sans-serif;letter-spacing:.02em;pointer-events:none;box-shadow:0 0 0 1px rgba(255,255,255,.35),0 6px 28px rgba(0,0,0,.55);' +
        'max-width:calc(100vw - 44px - var(--ws-left, 0px));white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
      if (!document.getElementById('gLoadWaitCss')) {
        const st = document.createElement('style'); st.id = 'gLoadWaitCss';
        st.textContent = '#gLoadWait b{font-weight:700;color:#000}#gLoadWait i{font-style:normal;display:inline-block;width:.42em;' +
          'opacity:.2;will-change:opacity;animation:gLwDot 1.2s ease-in-out infinite}#gLoadWait i:nth-child(2){animation-delay:.2s}' +
          '#gLoadWait i:nth-child(3){animation-delay:.4s}@keyframes gLwDot{0%,70%,100%{opacity:.2}35%{opacity:1}}' +
          '@media (prefers-reduced-motion:reduce){#gLoadWait i{animation:none;opacity:1}}';
        document.head.appendChild(st);
      }
      document.body.appendChild(waitEl);
    }
    if (waitEl) {
      waitEl.textContent = '';
      if (label) { const b = document.createElement('b'); b.textContent = String(label); waitEl.appendChild(b); }
      const d = document.createElement('span'); d.className = 'gLwDots';
      for (let i = 0; i < 3; i++) { const e = document.createElement('i'); e.textContent = '.'; d.appendChild(e); }
      const t = document.createElement('span'); t.textContent = (label ? ' · ' : '') + 'loading'; waitEl.appendChild(t); waitEl.appendChild(d);   // (appendChild alone: the node page's elements have no append)
      // WS-248: IN THE VIEW'S OWN CORNER - the 3D view's box (#c, as the build spinner places itself), not --ws-left: the
      // phone's workspace keeps the desktop's 320 px there while its view starts at 0, which put the card over the
      // panel's tabs; above the bug pill when the pill sits in that corner
      try {
        const cv = document.getElementById('c'), r = cv && cv.getBoundingClientRect();
        if (r && r.width > 200 && r.height > 120) {
          let bot = innerHeight - r.bottom + 22;
          const pl = document.getElementById('bugPill'), q = pl && pl.getBoundingClientRect();
          if (q && q.width && q.left < r.left + 360 && q.bottom > innerHeight - bot - 60) bot = Math.max(bot, innerHeight - q.top + 10);
          waitEl.style.left = Math.round(r.left + 22) + 'px'; waitEl.style.bottom = Math.round(bot) + 'px';
          waitEl.style.maxWidth = Math.max(160, Math.round(r.width - 44)) + 'px';
        }
      } catch (e) {}
    }
    if (waitT) clearTimeout(waitT);
    waitT = setTimeout(() => { waitN = 1; waitHide(); }, 60000);
    let used = false;
    const done = () => { if (used) return; used = true; waitHide(); };
    const go = fn => {
      const raf = (typeof window !== 'undefined' && window.requestAnimationFrame) || (f => setTimeout(f, 16));
      raf(() => raf(() => setTimeout(() => { try { fn(); } finally { done(); } }, 0)));
    };
    return { go, done };
  };
  // (LOAD-WAIT 2: the same card for the doors outside this file that load through GARAGE_SPEC.set - app.js's sandbox
  // picker; GARAGE_SPEC.set itself stays synchronous)
  if (typeof window !== 'undefined') window.GARAGE_LOAD_WAIT = waitOn;
  function loadSpec(s, name, pq, lg, im, lv, rf) {
    importNote(null);                // CARD CONTRACT: a previous import's note goes with its plane
    const reopenable = !name && pq == null && lg == null;   // (WS-550: a list / candidate / stock / generated open - above)
    spec = whole(s);
    listedRow = null;                // (RETAKE-PICTURE: a new plane on the stand; openListed sets its row after this)
    slotName = name || '';
    plaque = pq || null;
    log = lg || newLog();
    livs = lv || null;               // LIVERY-MANAGER: this build's liveries, or none (never the previous plane's)
    refB = rf || null;               // REF-WIZARD: this build's reference, or none (the blueprint desk and view follow it)
    try { if (window.REF_BLOCK) window.REF_BLOCK.loaded(); } catch (e) {}
    // the image pages this build was saved with, or none: a load that only
    // brought pixels in when the file had some would leave the previous
    // aeroplane's picture on the next one's wing
    wipImages = null;   // LIVERY-5: no image pages (an old save's are dropped)
    // clampSpec runs inside the build, so an out-of-envelope or partial file
    // is pulled straight rather than refused — what flies is the honest
    // readout of what the file asked for.
    rebuild();
    const E = ed();
    if (E) {
      // G1985 (JOIN-PARITY): THE PREVIOUS AEROPLANE'S DATUM IS NOT THIS ONE'S. The join publishes its firewall /
      // deck datum (CAGE_DATUM) and the float layer stands the step on it - so the first build of a loaded floatplane
      // placed its floats off whatever aeroplane was open before (the user's Cessna on floats: the step 1.20 m from
      // the firewall after the boot, 1.44 m after a shelf load in the same page). Without one the layer takes the
      // build's own row, as on a first build ever; the second round below measures it.
      try { window.CAGE_DATUM = null; } catch (e) {}
      try { if (api.floodArm) api.floodArm(slotName); E.applySpec(spec); }   // G3358: the flood ON in this build (app.js)
      finally { if (api.floodArm) api.floodArm(null); }
      // G1985: THE SECOND ROUND. The editor's layers run in one order (crew, cowl, engine, wing, ...), and a layer
      // reads what a LATER one drew on the build before: the engine layer hangs a wing mount's nacelles off the wing
      // layer's LAST wing, the float layer its step off the last join's datum and the flown CG. One build of a loaded
      // file reads them off the PREVIOUS aeroplane (the twin's nacelle stations, its floats). So: the join once, the
      // aeroplane rebuilt from it (app.js publishes its CG), the editor built again on its own wing and datum - then the
      // sync below, as before. node's load path (tools/_load_build.js) runs the same two rounds; GATE JOINPARITY.
      { const J = join();
        if (J && E.build) { try { spec = merge(spec, JSON.parse(JSON.stringify(J.export()))); rebuild(); E.build(); } catch (e) {} } }
      // ...and then straight back out through the join (G65), which also
      // FREEZES THE VISUAL. That is the declared G46 gap closed — "the visual
      // is not in the save, a reload flies the generated skin until the next
      // build & fly" — without a single mesh byte in localStorage: the save
      // carries `spec.cage`, the editor is seeded from it, and the snapshot is
      // regenerated from what the editor then built. Fix the construction,
      // not the output.
      if (typeof window.BUILD_SYNC === 'function') window.BUILD_SYNC();
      else { const J = join();
             if (J) { try { spec = merge(spec, J.export()); rebuild(); } catch (e) {} } }
      // ...and the pictures back onto their pages (G190). After applySpec,
      // which reset the decal state to the file's own; the atlas pages the
      // file did not carry are cleared by the same call, so an image never
      // outlives the build it was loaded with.
      if (E.decalImagesFrom) { try { E.decalImagesFrom(wipImages || {}); } catch (e) {} }
    }
    // EDITOR-WINS 1a: a new aeroplane on the stand starts a fresh edit history (its base: the first press after this)
    try { if (typeof window !== 'undefined' && window.EDIT_HISTORY) window.EDIT_HISTORY.loaded(); } catch (e) {}
    syncRibbon();
    // THE CERTIFICATE COMES BACK WITH THE BUILD (G107.3). Everything above —
    // applySpec, the join, the sync — fires the bench's dirty hook, which is
    // right for an EDIT and wrong for a LOAD; so the restore happens LAST,
    // with the pq captured at entry, once the storm this function itself
    // caused is over. The bench decides what the stored certificate means;
    // this line only delivers it in the right order.
    // G2280 (PROCURE): the slot as the garage has just built it - what a Save would write now (commit's merge of the
    // join's export, computed without committing) - so a bought airframe's factory certificate is signed on THIS
    // aeroplane (app.js procureLoaded); optional, the gates boot this file without it
    try {
      if (slotName && api.loaded) {
        const J = join();
        api.loaded(slotName, J && ed() ? merge(spec, JSON.parse(JSON.stringify(J.export()))) : JSON.parse(JSON.stringify(spec)));
      }
    } catch (e) {}
    if (typeof window.BENCH_RESTORE === 'function') window.BENCH_RESTORE(pq || null);
    renderLog();
    cleanAt = cleanKey(); reopen = reopenable;   // (WS-550: the build as loaded)
  }
  // ---- THE LOGBOOK, READ AT LAST (G130) ---------------------------------
  // `log.tests` and `log.flights` have been written since G65 and displayed
  // by NOTHING. This renders the envelope's own rows — built date, flight
  // count, the last six flights newest-first — into #edLog, and hides the
  // section while the log is empty. Guarded like everything in this file:
  // the gates boot it on DOM shims.
  // G152: the two readings a logbook needs, in one place because the panel,
  // the fleet rack and GATE BUILD all have to agree about them.
  // A row with no `t` is NOT COUNTED — it is a flight from before the clock
  // existed, and treating it as zero would claim it took no time.
  const hoursOf = fl => (fl || []).reduce(
    (s, f) => s + (typeof f.t === 'number' && isFinite(f.t) && f.t > 0 ? f.t : 0),
    0) / 3600;
  const clock = s => {
    const n = Math.max(0, Math.round(s || 0));
    return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
  };
  function renderLog() {
    try {
      const sec = $('edLog'), meta = $('lgMeta'), rows = $('lgRows');
      if (!sec || !meta || !rows) return;
      const fl = (log && log.flights) || [];
      const built = log && log.built;
      if (!fl.length && !built) { sec.hidden = true; return; }
      sec.hidden = false;
      // G152: THE HOURS. Summed over the rows that HAVE a time — a row from
      // before G152 has none, and counting it as zero would quietly claim the
      // aeroplane flew it in no time at all. Shown once it rounds to a
      // hundredth, so a single circuit reads 0.08 h rather than 0.00.
      meta.textContent = (built ? 'built ' + built + ' · ' : '') +
        fl.length + ' flight' + (fl.length === 1 ? '' : 's') +
        (hoursOf(fl) >= 0.005 ? ' · ' + hoursOf(fl).toFixed(2) + ' h' : '');
      // WS-232 (the user 6 Dec: "none should remain unnamed"): the row keeps its ids (the log's format), the line shows
      // the fields' names (placeWord, 01_names.js): "Jolene AFB 13/31 → Forest Air Club", not "HOME → w14"
      // (a row is text, whoever wrote it: escaped before it is markup)
      const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
      const pw = id => esc(typeof placeWord === 'function' ? placeWord(id) : (id || '?'));
      const row = f => {
        const leg = pw(f.from) + ' → ' +
                    (f.to === 'CIRCUIT' ? 'circuit' : pw(f.to));
        const what = esc(f.outcome
          ? String(f.outcome).replace(/-/g, ' ')
          : 'sink ' + f.sink + ' m/s · ' + f.V + ' km/h');
        // the row's own clock, and the detail that would crowd it on hover
        const tip = [f.on || null,
                     f.t != null ? clock(f.t) : null,
                     f.run != null ? 'landing run ' + f.run + ' m' : null,
                     f.off != null ? 'off centre ' + f.off + ' m' : null]
                    .filter(Boolean).join(' · ');
        return '<div class="lgR' + (f.outcome ? ' bad' : '') + '"' +
               (tip ? ' title="' + esc(tip) + '"' : '') + '><span>' +
               leg + '</span><i>' + (f.t != null ? clock(f.t) : '') +
               '</i><b>' + what + '</b></div>';
      };
      rows.innerHTML = fl.slice(-6).reverse().map(row).join('');
    } catch (e) {}
  }
  // ---- THE FLEET POPUP (2026-09-01) -------------------------------------
  // The ribbon keeps the VERBS — save, save as, new, load — and this popup
  // holds the NOUNS (the user: "load gives a pop-up where the fleet can be
  // selected, so no need to select planes straight from here"). It replaces
  // the #gSlot select, which had grown into every noun and half the verbs
  // packed into one dropdown; it is the load-door corner of the FLEET RACK
  // that UI-MODEL 2.4 reserves a sheet for. delete, export and import live
  // INSIDE it — a row action and the two json doors — so the ribbon reads
  // as one verb family and nothing else.
  // Built LAZILY on the first open: the gates boot this file on DOM shims,
  // and a popup nobody clicked for should cost them nothing.
  const slotMeta = n => {
    // what a save IS, on its row — tested, flights, hours (G130's option
    // text, moved here when the select went; the role label left with the
    // role tile, G292). A slot that cannot be parsed falls back to a bare
    // row, never breaks the rack.
    try {
      const e2 = JSON.parse(lsGet(SLOT + n) || 'null');
      if (!e2) return '';
      const bits = [];
      if (e2.plaque) bits.push('tested');
      const fl = (e2.log && e2.log.flights) || [];
      if (fl.length) bits.push(fl.length + (fl.length === 1 ? ' flight' : ' flights'));
      // G152: the hours on the rack, so the fleet reads as a fleet and not as
      // a list of files. Same rule as the panel: untimed rows are not counted.
      const h = hoursOf(fl);
      if (h >= 0.005) bits.push(h.toFixed(1) + ' h');
      return bits.join(' · ');
    } catch (e) { return ''; }
  };
  const loadSlot = n => {
    try { if (window.CAGE_UI && window.CAGE_UI.settle) window.CAGE_UI.settle(); } catch (e) {}   // DRAGPAUSE: the exact aeroplane first (a drag still held owes its build)
    const txt = lsGet(SLOT + n);
    if (!txt) return void syncRibbon();
    waitOn(n).go(() => {
    // WEAR-PRICE: a career airframe stands at its age NOW (its row's clock: the years and the engine hours flown since
    // it was saved - 76_ econAgingNow); a slot that is no airframe of a career loads as saved
    try { const g = unwrap(txt); let sp = g.spec;
          const now = window.FLYDIY_CAREER && window.FLYDIY_CAREER.agingOf ? window.FLYDIY_CAREER.agingOf(n) : null;
          if (now && typeof econAgingSpec === 'function') sp = econAgingSpec(sp, now);
          loadSpec(sp, n, g.plaque, g.log, g.images, lvOf(g), g.ref); }
    catch (e) { alert('That saved build could not be read: ' + e.message); return; }
    // G3800: a save from before the cards had pictures gets its side profile the first time it stands (nothing when the
    // stored picture is this build's)
    try { if (window.PLANE_THUMB) window.PLANE_THUMB.saved(n); } catch (e) {}
    });
  };
  const loadStock = nm => {
    const st = stockByName(nm);
    // a stock design opens UNNAMED: it is a starting point, and the first
    // Save asks what you have made of it
    if (st) waitOn(nm).go(() => loadSpec(JSON.parse(JSON.stringify(st.spec)), ''));   // (LOAD-WAIT)
  };
  // ---- THE FLEET (the user, 13 Nov: "load aircraft" FULL SCREEN, a tile per aeroplane with its picture, Load and Fiche,
  // ordered and filtered; the phone too) ------------------------------------------------------------------------------
  // The popup (#gFleet) went: fleet_screen.js (window.FLEET_SCREEN) draws the screen. This file keeps what it always
  // owned - the saved builds and every verb on them - and hands them over as DATA (fleetModel) and DOORS (fleetVerbs);
  // nothing here draws. The confirmations ("fly from there?", Sell, Delete) moved onto the tile itself (the user's rule:
  // no browser pop-ups over the game); the doors below act, they do not ask.
  // A SAVE'S CERTIFICATE, as its tile says it (pure: the envelope's plaque, bench.js persist): grounded - the airframe is
  // damaged; certified - the airworthiness card was shown (masterShown: "a plane having received one does not lose it"),
  // changed - ...and a row went stale or was suspended since; tested - bench rows, no certificate; none - never tested
  const slotCert = pq => {
    if (!pq) return 'none';
    if (pq.grounded) return 'grounded';
    const R = pq.results || {}, ids = Object.keys(R);
    const moved = ids.some(id => R[id] && (R[id].stale || R[id].suspended));
    if (pq.masterShown) return moved ? 'changed' : 'certified';
    return ids.length ? 'tested' : 'none';
  };
  const fleetModel = () => {
    // G3612 (the user 25 Oct, item 39: "a career starts only with its own plane. Any imported plane in the career costs
    // money"): a career's hangar is its own builds (api.ownSlots); the shelf's others are the sandbox's, bought in
    const shelf = slotNames(), names = api.ownSlots ? api.ownSlots(shelf) : shelf;
    const label = n => (api.slotLabel ? api.slotLabel(n) : n);
    const money = v => (api.money ? api.money(v) : String(v));
    const rows = names.map(n => {
      let env = null; try { env = JSON.parse(lsGet(SLOT + n) || 'null'); } catch (e) { env = null; }
      const fl = (env && env.log && env.log.flights) || [];
      // PREM-S2 (G2230): WHERE IT STANDS ("in HOME", "out at w3", "away at Jumbo Mine" - app.js playerPlace); an
      // aeroplane at another base than the garage's is AWAY: it flies from there (its roll-out starts where it stands)
      let P = null; try { P = api.place ? api.place(n) : null; } catch (e) { P = null; }
      const away = !!(P && P.kind !== 'none' && !P.here);
      // WEAR-PRICE: BROKEN AND GROUNDED (its repair is on the WEAR tab)
      let brk = null; try { brk = api.broken ? api.broken(n) : null; } catch (e) { brk = null; }
      // PRICE-CAL: SELL (a career's own airframe) at its used-market price, or the reason it cannot be sold now
      let sv = null; try { sv = api.saleOf ? api.saleOf(n) : null; } catch (e) { sv = null; }
      const spec = env && env.spec, meta = (spec && spec.meta) || {};
      return {
        slot: n, name: label(n), reg: meta.reg || '', cur: n === slotName,
        meta: n === slotName ? 'on the stand' : slotMeta(n),
        place: P && P.text ? { text: P.text, kind: P.kind, aero: P.aero || '', wear: +P.wear || 0 } : null,
        away, broken: !!brk, cert: brk ? 'grounded' : slotCert(env && env.plaque),
        flights: fl.length, hours: hoursOf(fl), flown: fl.length ? String(fl[fl.length - 1].on || '') : '',
        sale: sv && api.sell ? { value: sv.value, text: money(sv.value), why: sv.why || '', cap: !!sv.cap,
                                 ok: !sv.why && sv.value > 0 } : null,
        home: !!(P && (P.kind === 'out' || P.kind === 'away') && api.bringHome),
        thumb: 'mine:' + n,
        // LIVERY MANAGER (AIRCRAFT-LOOKS): a save may hold several liveries; the tile names how many (it shows the worn one)
        liveries: env && Array.isArray(env.liveries) ? env.liveries.length : 0,
        // VEHICLES (A0 13 Nov, agreed with the car session): a saved car carries spec.kind = 'car' (absent = a plane); the car
        // part's older marks (cage.isCar, meta.car) read the same
        // (TOW-LAUNCH's window.VEHICLE_KIND - vehicle_kind.js, the rule's one owner - when it is in the build; the same rule inline before)
        kind: window.VEHICLE_KIND ? window.VEHICLE_KIND(spec || {})
          : spec && (spec.kind === 'car' || (spec.cage && +spec.cage.isCar > 0) || (spec.meta && spec.meta.car)) ? 'car' : 'plane',
      };
    });
    const bring = (api.importable && api.importSlot ? api.importable(shelf) : []).map(n => {
      let p = null; try { p = api.importPrice ? api.importPrice(n) : null; } catch (e) { p = null; }
      return { slot: n, name: n, price: p, text: p == null ? 'the build does not read' : money(p), thumb: 'mine:' + n };
    });
    return { rows, bring, stand: slotName, storage: !!LS };
  };
  const forgetSlot = n => {
    lsDel(SLOT + n);
    try { if (window.PLANE_THUMB) window.PLANE_THUMB.forget(n); } catch (e) {}
    try { if (window.FICHE_BOARD) window.FICHE_BOARD.forget(n); } catch (e) {}   // (R3: the fiche goes with its plane)
    if (slotName === n) slotName = '';
    slotsChanged({ deleted: n });
    syncRibbon();
  };
  const fleetVerbs = {
    // onto the stand; an aeroplane that is away flies from where it stands (the tile asked first)
    load: n => {
      let P = null; try { P = api.place ? api.place(n) : null; } catch (e) { P = null; }
      if (P && P.kind !== 'none' && !P.here && api.flyFrom) { try { api.flyFrom(n); } catch (e) {} }
      loadSlot(n);
    },
    // "bring it home" (GQ5: free, instant): back into the hangar it last left, else the main hangar
    home: n => { try { if (api.bringHome) api.bringHome(n); } catch (e) {} },
    del: n => { forgetSlot(n); return { ok: true }; },
    sell: n => {
      let r = null; try { r = api.sell ? api.sell(n) : { ok: false, why: 'no market here' }; }
      catch (e) { r = { ok: false, why: String((e && e.message) || e) }; }
      if (r && r.ok === false) return r;
      forgetSlot(n);
      return r || { ok: true };
    },
    // a sandbox build bought into the career: a purchase, then it stands in your hangar
    buyIn: n => { let r = null; try { r = api.importSlot(n); } catch (e) { r = { ok: false, why: String((e && e.message) || e) }; }
                  return r || { ok: true }; },
    // CANDIDATE OFFICIAL: a pool file onto the stand
    candidate: c => loadCandidate(c),
  };
  const fleetRefresh = () => { try { if (window.FLEET_SCREEN && window.FLEET_SCREEN.refresh) window.FLEET_SCREEN.refresh(); } catch (e) {} };
  const openFleet = tab => { if (window.FLEET_SCREEN) window.FLEET_SCREEN.open({ tab: tab || 'mine' }); };
  function syncRibbon() {
    // storage unavailable is not an error worth a dialog, but the two save
    // doors should not pretend to work. LOAD stays live either way — the
    // stock designs are in the bundle, not in storage.
    const dis = !LS;
    for (const id of ['gSave', 'gSaveAs'])
      if ($(id)) $(id).disabled = dis;
    // the ribbon's document title (2026-08-31): the slot the build belongs
    // to, or the honest word for not having one — which is also where the
    // birth flow's "replaces the unsaved build" warning gets its meaning
    // classList guarded: the gates boot this file on DOM shims whose
    // elements carry no classList (GATE BUILD went red on exactly that)
    const nm = $('fbName');
    if (nm) {
      nm.textContent = slotName || 'unsaved';
      if (nm.classList) nm.classList.toggle('unsaved', !slotName);
      // G3721 (PHONE-GARAGE): the name is a disk icon now (editor.css) - the name rides in its tooltip
      nm.title = (slotName ? '“' + slotName + '”' : 'Not saved yet') + ' — save, save as, new, load, storage, import, export';
    }
    fleetRefresh();                   // the open Fleet screen redraws its hangar (nothing when it is shut)
  }
  const saveAs = name => {
    if (!name) return;
    try { if (window.CAGE_UI && window.CAGE_UI.settle) window.CAGE_UI.settle(); } catch (e) {}   // DRAGPAUSE: the exact aeroplane first (a drag still held owes its build)
    // G3612 (A0 for the user 25 Oct: a career's planes are its own individual objects): in a career a NEW name is the
    // career's own slot (api.slotKey: tagged ' @<career id>'), the plaque keeping the name typed
    const typed = name;
    if (api.slotKey) name = api.slotKey(name);
    settleFloatCg();                // WS-552: a floatplane saved in the CG handshake's window takes the settled station
    commit();                       // save what is ON THE STAND, not what flew
    if (!log.built) log.built = new Date().toISOString().slice(0, 10);
    // NAMING IT IS NAMING IT (G65). The shelf's name and the aeroplane's own
    // `meta.name` were two different strings for one thing, so the plaque
    // headed a build "Garage Special" while the shelf called it yours. The
    // shelf row wins, because it is the one you typed.
    if (!spec.meta || typeof spec.meta !== 'object') spec.meta = {};
    spec.meta.name = typed;
    stampKind(spec);                // CAR: the build's kind travels with it (spec.kind; an aeroplane carries none)
    // PREM-S2: a save over this slot whose FINISH changed is a repaint (it resets the airframe's outside wear)
    let repainted = false;
    try { const prev = JSON.parse(lsGet(SLOT + name) || 'null');
          repainted = !!(prev && prev.spec && JSON.stringify(prev.spec.finish || null) !== JSON.stringify(spec.finish || null)); } catch (e) {}
    // G2260 (ECONOMY): in a career the first save of a NEW airframe is a purchase (materialised from the drawing board);
    // the page may refuse it - the wallet short of the price - and then nothing is written. Optional (the sandbox's
    // page answers '' always; the gates boot this file with no such door).
    if (api.canSave) { const why = api.canSave(name, !lsGet(SLOT + name)); if (why) return void alert(why); }
    // CARD CONTRACT (C5): a plane read from a newer file, or with parts this game lacks, is saved as SHOWN - asked once
    if (impAsk) {
      const q = (typeof cardNote === 'function' ? cardNote(impAsk) : []).join('\n');
      if (typeof confirm === 'function' && !confirm(q + '\n\nSave it as shown here?')) return;
      impAsk = null;
    }
    const env = envelope(name, spec, plaque, log);
    if (env == null) return void alert('Could not save - the build holds a number that is not finite (the console names it). The saved copy is unchanged.');
    if (!lsSet(SLOT + name, env))
      return void alert('Could not save — browser storage is full or disabled.');
    slotName = name;
    cleanAt = cleanKey();   // (WS-550: the build as saved)
    slotsChanged({ saved: name, repainted });
    // the working build now belongs to a slot, and has to say so: that
    // association is what makes a reload come back as unsaved changes TO THIS
    // AEROPLANE rather than as an orphan.
    writeWip();
    syncRibbon();
    // G2221 (FLEET-PROPS A): the saved aeroplane's parked prop is baked on the garage's idle path, never in the world
    // (parked.js fleetQueue; nothing with FLYDIY_FLEET off - on by default since G2226)
    try { if (window.PARKED && window.PARKED.fleetQueue) window.PARKED.fleetQueue(name); } catch (e) {}
    // G3800: the plane cards' side profile, drawn once the stand is still (plane_thumb.js; never on the save's path)
    try { if (window.PLANE_THUMB) window.PLANE_THUMB.saved(name); } catch (e) {}
    // PLANE-RENDERS R3: a certified plane's fiche waits for its first save's name (fiche_board.js; nothing drawn here otherwise)
    try { if (window.FICHE_BOARD) window.FICHE_BOARD.saved(name); } catch (e) {}
  };
  // EXPORT is a file, because a build you cannot hand to somebody else is not
  // really saved. It commits first for the same reason saving does, and more
  // so: the whole point of handing somebody the file is that it is the
  // aeroplane you are looking at. (The user, on finding it in the popup: "the
  // export is really buried (under load), and it's not real clear what it
  // exports.") It is a ribbon verb now; the popup keeps the NOUNS.
  function exportFile() {
    settleFloatCg();                // WS-552: an export in the CG handshake's window takes the settled station
    commit();
    stampKind(spec);
    const name = slotName || 'flydiy-build';
    const blob = new Blob([envelope(name, spec, plaque, log, true)],
                          { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name.replace(/[^\w.-]+/g, '_') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  // EXPORT ALL (CANDIDATE OFFICIAL, the user 2 Nov: "all my planes available in one place, not depending on the local
  // storage of the machine"): every saved build in this browser - the sandbox's and every career's - in ONE file, each as
  // its slot holds it (spec, plaque, logbook, pictures). Hand it over and tools/candidates_add.js files it into the pool.
  // What is saved, as saved: changes on the stand not yet saved are not in it.
  function exportAllFile() {
    const builds = [];
    for (const n of slotNames()) {
      try { const o = JSON.parse(lsGet(SLOT + n) || 'null'); if (o && o.spec) builds.push(Object.assign({ slot: n }, o)); } catch (e) {}
    }
    if (!builds.length) return void alert('No saved aeroplanes in this browser yet - Save one first.');
    const day = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify({ what: 'flydiy-fleet', v: 1, date: day, builds })], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'flydiy-all-aeroplanes-' + day + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  // THE FRONT DOOR (NEW-AIRCRAFT §8.1) is a BUTTON on the ribbon — a verb
  // hiding in a load list is exactly the misfiling the ribbon exists to end.
  if ($('gNew')) $('gNew').addEventListener('click', () => {
    if (window.DESIGN_FLOW) window.DESIGN_FLOW.openBirth();
  });
  // (NEW FROM REF, parked 23 Dec by WS-551, was RETIRED on 24 Dec 2026 - the user: "The method is now: do a new plane, then import
  // blueprints, and that's it": ref_wizard.js and its rig are in archive/2026-12-24-retired/ref_wizard/)
  if ($('gLoad')) $('gLoad').addEventListener('click', () => openFleet('mine'));
  if ($('gSave')) $('gSave').addEventListener('click', () =>
    saveAs(slotName || (prompt('Name this aeroplane:', 'My aeroplane') || '').trim()));
  if ($('gSaveAs')) $('gSaveAs').addEventListener('click', () =>
    saveAs((prompt('Save as:', slotName || 'My aeroplane') || '').trim()));
  const fileIn = $('gFile');
  const readFile = f => {
    if (!f) return;
    const w = waitOn(String(f.name || '').replace(/\.json$/i, ''));   // (LOAD-WAIT: from the pick, through the read)
    const r = new FileReader();
    r.onerror = () => w.done();
    r.onload = () => w.go(() => {
      try {
        // an EXPORT ALL file holds many builds: it is the pool's input (tools/candidates_add.js), not one aeroplane
        // CARD CONTRACT (phase 1, A0 22 Dec; 66d_card.js): a file from somebody else is read at the ONE door - its size,
        // its depth, the prototype keys dropped, every value usable, the parts this game lacks named, a trial build - and a
        // file refused there touches nothing (the stand, the slots, the autosave). The plane takes a slot name of its own:
        // never a career's tag, never a name already saved (" (2)"), so Save cannot write over another plane unasked.
        const R = (typeof cardRead === 'function') ? cardRead(String(r.result), { source: 'file', build: true }) : null;
        if (R && !R.ok) return void alert('That file was not opened: ' + R.report.refused + '.');
        const got = R ? R.card : unwrap(String(r.result));
        const asked = got.name || String(f.name || 'pasted').replace(/\.json$/i, '');
        const nm = (typeof cardImportName === 'function')
          ? cardImportName(asked, n => !!lsGet(SLOT + (api.slotKey ? api.slotKey(n) : n)))
          : asked;
        loadSpec(got.spec, nm, got.plaque, got.log, null, lvOf(got), got.ref);
        importNote(R ? R.report : null, asked, nm);
        slotsChanged({ imported: nm });
      } catch (e) { alert('That file is not a ' + ((typeof GAME_NAMES !== 'undefined' && GAME_NAMES.game) || 'the game') + ' build: ' + e.message); }
    });
    r.readAsText(f);
  };
  if (fileIn)
    fileIn.addEventListener('change', () => readFile(fileIn.files && fileIn.files[0]));
  // THE JSON DOORS, ON THE RIBBON beside the other four verbs
  // RETAKE-PICTURE (the user 3 Dec: "Petrel, Cessna, the Archaeopteryx, the Electric trainer and 2-3 others have no
  // pictures"): the plaque's button shoots the stand's plane as the lists' picture - keyed by the list row it was opened
  // from ('list:<n>', its thumb key), else by its save's name ('mine:<name>'); kept on this device (plane_thumb.js retake)
  // A saved plane is the player's own ('mine:<name>' first); else the list row it was loaded from, held until the next load
  // (listedRow is cleared by loadSpec: an autosave's commit() re-merges `spec`, so listed()'s identity test would lose it)
  const shotKey = () => (slotName ? 'mine:' + slotName : null) || (listedRow && listedRow.row) || null;
  if ($('pqShot')) $('pqShot').addEventListener('click', () => {
    const b = $('pqShot'), note = $('pqShotNote'), was = note ? note.textContent : '';
    const say = (t, ms) => { if (!note) return; note.textContent = t; if (ms) setTimeout(() => { note.textContent = was; }, ms); };
    const key = shotKey();
    if (!key) { say('save this plane first: its picture is kept under its name', 4000); return; }
    if (!window.PLANE_THUMB || !window.PLANE_THUMB.retake) { say('the picture drawer is not loaded', 4000); return; }
    b.disabled = true; say('shooting...');
    window.PLANE_THUMB.retake(key).then(okd => { b.disabled = false; say(okd ? 'picture taken - the lists show it now' : 'nothing on the stand to shoot', 4000); },
      () => { b.disabled = false; say('the picture could not be taken', 4000); });
  });
  if ($('gExport')) $('gExport').addEventListener('click', exportFile);
  // (EXPORT ALL PARKED, WS-551, the user 23 Dec: "Get rid of storage for now (that functionality is dead) and export all":
  // body.html has no #gExportAll any more, so this binds nothing; exportAllFile stays, GARAGE_SPEC.exportAll with it)
  if ($('gExportAll')) $('gExportAll').addEventListener('click', exportAllFile);
  // THE FICHE (WS-551, the user 23 Dec: "And add fiche at the bottom"): the fiche of the aeroplane on the stand through the
  // fiche board's one door, FICHE_BOARD.drawOpen(name) (WS-550, * Planes fleet: a stored fiche opens full screen as it is,
  // never redrawn; with none, a certified plane on the stand is drawn there and shown; a certificate that no longer holds
  // is said by the board). The plane is already on the stand: no unsaved-work question. Greyed, its reason in the title:
  // no save yet (a fiche is kept with a saved plane), or no certificate and no stored fiche; until WS-550 lands (master has
  // only the small FICHE_BOARD.show) it stays greyed with that reason. Read each time the menu opens (menuOpen)
  // WS-551-2 (A0, 23 Dec: the grey the user already reported - "On the phone, all my fiches are greyed out"): an OFFICIAL
  // aeroplane opened untouched from the plane list (listedRow, the row the fiche's ctx and RETAKE-PICTURE already use: only
  // while the plane on the stand is the one opened) has no save, and its menu Fiche said "Save it first" while the Fleet's
  // tile showed the game's baked fiche (media/fiches/index.json). It now opens that one (FICHE_BOARD.show(key), the same
  // door as the tile); changed since it was opened, it is the player's build and the rule above holds. A saved plane whose
  // certificate no longer holds says so in the Fleet's own words, not "no certificate". (A candidate from the pool is not
  // a list row: it has no listedRow, and stays greyed until saved, as before.)
  // ficheMenu is pure (GATE PLANEFICHE runs it on its own): door = drawOpen is there; slot = the save's name; passed = the
  // bench's certificate holds now; stored = a fiche is kept for that save; plaque = the save carries a certificate;
  // baked = the key of the game's fiche for the list row on the stand, or null
  const ficheMenu = o => {
    if (!o.door) return { off: 'The full-screen fiche lands with WS-550' };
    if (o.slot) {
      if (o.passed || o.stored) return { open: 'mine', name: o.slot, title: 'The fiche of ' + o.slot };
      return { off: o.plaque ? 'Changed since its certificate: certify it again and its fiche is drawn' : 'No airworthiness certificate yet' };
    }
    if (o.baked) return { open: 'baked', key: o.baked, title: 'The fiche of this aeroplane' };
    return { off: 'Save it first: a fiche is kept with a saved plane' };
  };
  let bakedIdxP = null, ficheAt = null;
  const bakedIdx = () => bakedIdxP || (bakedIdxP = (typeof fetch === 'function' ? fetch((window.FLYDIY_ADDR ? window.FLYDIY_ADDR('media/fiches/index.json') : 'media/fiches/index.json')).then(r => (r.ok ? r.json() : null)) : Promise.resolve(null))
    .then(j => (j && j.fiches) || {}, () => { bakedIdxP = null; return {}; }));
  // the baked fiche's key for the list row on the stand: its own key, or a newer bake that names its row (listRow), as the Fleet's bakedOf
  const bakedKeyOf = (row, B, FB) => {
    if (!row || !B || !FB || typeof FB.bakedRec !== 'function') return null;
    if (FB.bakedRec(row, B)) return row;
    for (const k in B) if (B[k] && B[k].listRow === row && FB.bakedRec(k, B)) return k;
    return null;
  };
  const ficheRefresh = () => {
    const b = $('gFiche'); if (!b) return;
    const FB = window.FICHE_BOARD, PF = window.PLANE_FICHE;
    const name = slotName, row = listedRow && listedRow.spec === spec ? listedRow.row : null;
    let passed = false;
    try { const st = typeof window.BENCH_STATE === 'function' ? window.BENCH_STATE() : null; passed = !!(st && st.passed); } catch (e) {}
    const base = { door: !!(FB && typeof FB.drawOpen === 'function'), slot: name, passed, stored: false, plaque: !!plaque, baked: null };
    const put = o => { const r = ficheMenu(Object.assign({}, base, o)); ficheAt = r; b.disabled = !r.open; b.title = r.open ? r.title : r.off; };
    put({});
    if (!base.door || passed) return;
    if (name && PF && typeof PF.get === 'function') {
      Promise.resolve(PF.get(name)).then(rec => { if (name === slotName && rec) put({ stored: true }); }, () => {});
    } else if (!name && row) {
      bakedIdx().then(B => { const k = bakedKeyOf(row, B, FB); if (k && !slotName && listedRow && listedRow.spec === spec && listedRow.row === row) put({ baked: k }); }, () => {});
    }
  };
  if ($('gFiche')) $('gFiche').addEventListener('click', () => {
    try {
      const FB = window.FICHE_BOARD, at = ficheAt; if (!FB || !at || !at.open) return;
      if (at.open === 'mine' && at.name === slotName && typeof FB.drawOpen === 'function') FB.drawOpen(slotName);
      else if (at.open === 'baked' && !slotName && typeof FB.show === 'function') FB.show(at.key);
    } catch (e) {} });
  // PHONE IMPORT (the user, 11 Nov, three tries: "nothing happens when clicking on import", Chrome on the phone, the
  // picker never opens). On a touch device IMPORT opens a small card at the top edge with the browser's OWN visible
  // file control (no hidden input, no programmatic click, no type filter - Android files a .json under no MIME) and,
  // as a second door that needs no picker at all, a box to PASTE the build's JSON text. Both go through readFile.
  // Desktop keeps the button, the hidden input and the .json filter.
  // (no device test of its own - GATE GFX: welcome.js alone decides the device; its phone PROFILE covers phones + tablets)
  const touchDev = () => (typeof window !== 'undefined' && window.PROFILE && window.PROFILE.name === 'phone') ||
                   (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList &&
                    document.documentElement.classList.contains('phone'));
  let impCard = null;
  const impOpen = () => {
    if (!impCard && document.createElement && document.body) {
      impCard = document.createElement('div'); impCard.id = 'gImpCard';
      impCard.setAttribute('style', 'position:fixed;z-index:9000;top:calc(env(safe-area-inset-top,0px) + 10px);left:10px;' +
        'width:min(460px, calc(100vw - 20px));box-sizing:border-box;padding:14px;background:rgba(32,29,26,.97);color:#f4efe6;border:1px solid rgba(255,248,236,.18);' +
        "border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.5);font:14px/1.4 'IBM Plex Sans',system-ui,sans-serif");
      impCard.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">' +
        '<b style="font-weight:600;letter-spacing:.04em">Import an aeroplane</b>' +
        '<button type="button" data-x style="min-height:40px;min-width:40px;background:none;border:0;color:#c0b8ac;font-size:22px">×</button></div>' +
        '<div style="color:#c0b8ac;margin-bottom:6px">Choose the .json file:</div>' +
        '<input type="file" data-f style="display:block;width:100%;min-height:44px;color:#f4efe6;margin-bottom:14px">' +
        '<div style="color:#c0b8ac;margin-bottom:6px">or paste its text here:</div>' +
        '<textarea data-t rows="4" style="width:100%;box-sizing:border-box;background:rgba(255,255,255,.06);color:#f4efe6;' +
        'border:1px solid rgba(255,255,255,.18);border-radius:6px;padding:8px;font:12px/1.3 ui-monospace,monospace"></textarea>' +
        '<button type="button" data-p style="margin-top:10px;min-height:44px;width:100%;border-radius:8px;border:1px solid #e6dbc9;' +
        'background:#e6dbc9;color:#221f1b;font-weight:600">Load the pasted text</button>';
      document.body.appendChild(impCard);
      const q = k => impCard.querySelector('[data-' + k + ']');
      q('x').addEventListener('click', () => { impCard.hidden = true; });
      q('f').addEventListener('change', () => { const f = q('f').files && q('f').files[0]; if (f) { impCard.hidden = true; readFile(f); } q('f').value = ''; });
      q('p').addEventListener('click', () => {
        const t = (q('t').value || '').trim(); if (!t) return;
        impCard.hidden = true; q('t').value = '';
        try { readFile(new File([t], 'pasted.json', { type: 'application/json' })); }
        catch (err) { readFile(new Blob([t], { type: 'application/json' })); }
      });
    }
    if (impCard) impCard.hidden = false;
  };
  if ($('gImport')) $('gImport').addEventListener('click',
    () => { if (touchDev()) { impOpen(); return; } if (fileIn) { fileIn.value = ''; fileIn.click(); } });
  // THE NAME IS THE MENU (2026-09-03, the user: "simply the plane's name on
  // the top left, clicking on it gives all the ribbon options in a standard
  // menu"). The six verbs above are untouched — same ids, same handlers; what
  // changes is that they hang off the build's own name instead of standing on
  // the screen as a segmented control. Standard menu manners: the name
  // toggles it, choosing anything closes it, so does a click anywhere else
  // and so does Escape.
  //
  // Guarded to the last line, like everything in this file: the gates boot it
  // on DOM shims whose elements have no classList, no contains and whose
  // document has no addEventListener.
  const shelfEl = $('edShelf'), nameEl = $('fbName');
  const menuOpen = on => {
    if (!shelfEl) return;
    shelfEl.hidden = !on;
    if (on) { try { ficheRefresh(); } catch (e) {} }   // (WS-551: the fiche entry greyed or not, read as the menu opens)
    if (nameEl && nameEl.classList) nameEl.classList.toggle('open', !!on);
    if (nameEl && nameEl.setAttribute)
      nameEl.setAttribute('aria-expanded', on ? 'true' : 'false');
  };
  // ONE POPUP AT A TIME (the user 22 Nov: "when you open the menu, you should close the menu of the loading planes and vice
  // versa"): the plane's shelf opening closes the burger's menu, the hangar list and the load screen; they close it (GARAGE_SHELF)
  const closeOthers = () => {
    try { if (window.FLYDIY_MENU && window.FLYDIY_MENU.isOpen && window.FLYDIY_MENU.isOpen()) window.FLYDIY_MENU.close(); } catch (e) {}
    try { if (window.HANGAR_SWITCH && window.HANGAR_SWITCH.close) window.HANGAR_SWITCH.close(); } catch (e) {}
    try { if (window.FLEET_SCREEN && window.FLEET_SCREEN.isOpen && window.FLEET_SCREEN.isOpen()) window.FLEET_SCREEN.close(); } catch (e) {}
  };
  if (typeof window !== 'undefined') window.GARAGE_SHELF = { close: () => menuOpen(false), isOpen: () => !!(shelfEl && !shelfEl.hidden) };
  if (nameEl && nameEl.addEventListener)
    nameEl.addEventListener('click', e => {
      if (e.stopPropagation) e.stopPropagation();
      const on = !!(shelfEl && shelfEl.hidden);
      if (on) closeOthers();
      menuOpen(on);
    });
  // CAPTURE, so the menu is gone before the verb it was chosen from runs:
  // `save` and `save as` open a blocking prompt, and a menu still standing
  // behind that dialog is a menu the choice was never taken from.
  if (shelfEl && shelfEl.addEventListener)
    shelfEl.addEventListener('click', e => {
      if (e.target && e.target.tagName === 'BUTTON') menuOpen(false);
    }, true);
  if (document.addEventListener) {
    document.addEventListener('click', e => {
      if (!shelfEl || shelfEl.hidden) return;
      const t = e.target;
      if (t && nameEl && t === nameEl) return;
      if (t && shelfEl.contains && shelfEl.contains(t)) return;
      menuOpen(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') menuOpen(false);
    });
  }
  menuOpen(false);

  // DROP-JSON (G2799, the user, 18 Oct: a .json dragged ANYWHERE onto the
  // garage imports; ED-1 did the scenery side). It was the name plate and the
  // open rack only. Now the whole window, with 'drop to import' over the
  // workshop while a file is dragged, and the drop goes through readFile, the
  // ribbon's own import door. Window, BUBBLE phase: the scenery editor's
  // capture-phase listeners stop a drag meant for it before it gets here; the
  // garage takes it only while the workshop is on screen (its plate shown) and
  // the scenery editor does not have the page. Anything not a .json is refused
  // and said - and never left to the browser, which would open the file in
  // place of the game.
  if (typeof window !== 'undefined' && window.addEventListener && document.createElement) {
    let depth = 0, dropEl = null;
    const fileDrag = e => !!(e.dataTransfer &&
      Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0);
    const bodyHas = c => !!(document.body && document.body.classList && document.body.classList.contains(c));
    const ours = e => fileDrag(e) && !!(host.getClientRects && host.getClientRects().length) &&
      !bodyHas('premOpen') && !bodyHas('sceneryMode');
    const show = on => {
      if (on && !dropEl && document.body) {
        dropEl = document.createElement('div');
        dropEl.id = 'gDrop';
        dropEl.innerHTML = '<b>drop to import</b><span>a ' + ((typeof GAME_NAMES !== 'undefined' && GAME_NAMES.game) || 'the game') + ' build (.json)</span>';   // WINGSMITH (the file's tag stays flydiy-build)
        document.body.appendChild(dropEl);
      }
      if (dropEl) dropEl.classList.toggle('on', !!on);
    };
    window.addEventListener('dragenter', e => { if (!ours(e)) return; depth++; show(true); e.preventDefault(); });
    window.addEventListener('dragover', e => {
      if (!ours(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    });
    window.addEventListener('dragleave', e => {
      if (!fileDrag(e)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) show(false);
    });
    window.addEventListener('drop', e => {
      depth = 0; show(false);
      if (!ours(e)) return;
      e.preventDefault();
      const f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      if (!/\.json$/i.test(f.name || '') && !/json/.test(f.type || '')) {
        alert('Import refused: ' + f.name + ' is not a .json'); return;
      }
      readFile(f);
    });
  }
  syncRibbon();
  renderLog();

  // THE HANDLE THE COMMENT IN app.js ALWAYS CLAIMED EXISTED. It never did, and
  // that is precisely how a build ends up trapped in this closure with no way
  // to get it out. Now it is real: read it, set it, update it, save it, or
  // dump it.
  try {
    window.GARAGE_SPEC = {
      get: () => JSON.parse(JSON.stringify(spec)),
      // WS-550: is there work on the stand a load would lose? (changed since its last load / save, or a slotless build that
      // no list, candidate or stock design opens again)
      unsaved: () => (cleanAt == null || cleanKey() !== cleanAt) || (!slotName && !reopen),
      // WS-552: the floats' CG handshake settled at once (the roll-out calls it; Save does): the builds it took
      settleFloats: () => { try { return settleFloatCg(); } catch (e) { settleFloatCg.why = 'threw: ' + e.message; return 0; } },
      settleWhy: () => settleFloatCg.why || null,
      // THE DEFAULT AEROPLANE, for whoever compares a build against it (A9:
      // the bench's fingerprint counts only the cage rows a builder moved).
      // The same merge STOCK bakes a page preset over: the template's own
      // parameters under the page's declared defaults. Null before the
      // editor is up, which every caller treats as "count everything".
      cageDefaults: () => {
        try {
          const C = window.CAGE2, PG = window.CAGE_PAGE;
          if (!C || typeof C.cageDefaults !== 'function') return null;
          return Object.assign(C.cageDefaults(), (PG && PG.defaults) || {});
        } catch (e) { return null; }
      },
      // G190: the image pages the working build was restored with, for the
      // editor's boot seed (the autosave comes back before the editor exists)
      images: () => wipImages,
      // REVIEW 2026-10-04 (A4): `set` is the door every NEW aeroplane enters by (the birth flow, CAGE_RESET_BUILD) and it
      // loaded under the CURRENT slot, plaque and logbook - a newborn Cub carried the saved Jodel's name, its "tested"
      // plaque and its hours, and its first Save overwrote the Jodel's slot. A new aeroplane has no slot, no plaque and
      // an empty log; `update` (the join's door) keeps them, as before
      set: s => loadSpec(JSON.parse(JSON.stringify(s)), '', null, newLog()),
      // THE JOIN'S DOOR. Merges rather than replaces — see `merge` above.
      update: j => { spec = merge(spec, JSON.parse(JSON.stringify(j))); rebuild();
        // G334: every update is announced — the two registration inputs (the
        // finish panel's, the design flow's field) re-read the spec on it
        try { window.dispatchEvent(new CustomEvent('flydiy:specUpdated', { detail: j })); } catch (e) {} },
      // G2675 (BELLY-POD-2): A SECTION TAKEN OFF - the key removed, the aeroplane rebuilt. `update` merges and can only
      // write a value (a removed belly pod as `{ on: 0 }` is the same aeroplane in other bytes: another fingerprint,
      // a bought aeroplane "modified" by fitting and removing nothing); this door gives the spec its own bytes back
      remove: k => { if (!spec || !(k in spec)) return; spec = Object.assign({}, spec); delete spec[k]; rebuild();
        try { window.dispatchEvent(new CustomEvent('flydiy:specUpdated', { detail: { [k]: null } })); } catch (e) {} },
      // ...AND WHAT THAT DOOR WOULD PRODUCE, without walking through it
      // (G266.2): the snapshot calibrates its pitch and its wheel offset on
      // a frame built from the spec it is handed, and the game flies the
      // MERGED one — on the user's twin boom the join's fragment carried no
      // aft profile (a pod has no tail post to measure), the merge kept the
      // last one, and the two frames' body axes were 8.6 deg apart: the
      // drawn tail 0.26 m above the frame's at 4 m. The snapshot reads the
      // aeroplane that will fly, through this.
      preview: j => merge(spec, JSON.parse(JSON.stringify(j))),
      resolved: () => api.resolved(),
      // G2806: the built aeroplane's ledger (genFrame's bill by section) - the Furnishing column reads its own row
      ledger: () => (api.ledger ? api.ledger() : null),
      // a PERSIST door like the other two: the fleet rack and the gates read
      // it, and a stale answer here is the same lie in a smaller room
      json: () => { settleFloatCg(); commit();   // (WS-552: the settled float station)
                    return envelope(slotName || 'build', spec, plaque, log, true); },
      list: slotNames,
      // G2316 (GARAGE-RESIDENTS' swap): a saved build onto the stand - the fleet rack's own door (loadSlot)
      open: n => loadSlot(n),
      stock: () => STOCK.map(s => s.name),
      // G411: A BUILD AS A SPEC, WITHOUT OPENING IT. The parked aeroplanes
      // (src/viewer/parked.js) stand a stock design or one of your own beside
      // the taxiway; they need the whole spec the load door would produce and
      // nothing else the door does — no rebuild, no editor seed, no ribbon.
      // Both come back normalised the way `loadSpec` normalises (a stock
      // design is a cage and nothing else; `whole` fills the rest), as a copy.
      stockSpec: n => { const st = stockByName(n);
                        return st ? JSON.parse(JSON.stringify(whole(st.spec))) : null; },
      // THE DEFAULT LIST'S ROW n, the same way (the archetypes retired, 24 Dec: * World's parked 'list:<n>' keys, the world
      // editor's menu, parked_cook.js): a Promise of the WHOLE spec openListed would load - the raw list's row with a file
      // (not riding a branch, not deleted), its file fetched and unwrapped, the row's `over` laid on, `whole` - as a copy,
      // or null. It opens nothing: no loadSpec, no editor seed, no drawing
      listSpec: n => { planeLists();
                       return listsP.then(l => {
                         const p = (l || []).find(q => q && q.n === +n && q.file && !q.rides && !q.deleted);
                         if (!p || typeof fetch !== 'function') return null;
                         return fetch(p.file.split('/').map(encodeURIComponent).join('/')).then(r => (r.ok ? r.text() : null)).then(t => {
                           if (!t) return null;
                           const g = unwrap(t); for (const k in p.over || {}) g.spec[k] = Object.assign({}, g.spec[k], p.over[k]);
                           return JSON.parse(JSON.stringify(whole(g.spec))); });
                       }).catch(() => null); },
      // PREM-S2 (G2230, GQ7): ...WEARING ITS OUTSIDE WEAR (the airframe stationed outside chalks with the flown hours:
      // playerWearSpec's copy, `finish.weather` raised, quantised - visual only), so a parked prop signed by its
      // finish shows it; `{ bare: true }` is the saved spec as it was saved
      slotSpec: (n, o) => { const t = lsGet(SLOT + n); if (!t) return null;
                       try {
                         let sp = whole(unwrap(t).spec);
                         const w = (!(o && o.bare) && api.wear) ? (+api.wear(n) || 0) : 0;
                         if (w > 0 && typeof playerWearSpec === 'function') sp = playerWearSpec(sp, w);
                         return JSON.parse(JSON.stringify(sp));
                       }
                       catch (e) { return null; } },
      // G2220: ...AND ITS PICTURE PAGES (the envelope's images, or null): a parked capture of a slot wears its own
      slotImages: n => { const t = lsGet(SLOT + n); if (!t) return null;
                         try { return unwrap(t).images || null; } catch (e) { return null; } },
      name: () => slotName,
      log: () => log,
      // the plaque and the logbook are WRITTEN here and read by the bench
      // (G64): one place a result about a build is kept, beside the build.
      // They persist WITHOUT rebuilding — a result is not a design change, and
      // routing it through `rebuild` would tear down and re-derive the whole
      // aeroplane every time a test wrote down what it found.
      plaque: v => (v === undefined ? plaque : (plaque = v, writeWip(), plaque)),
      // LIVERY-MANAGER: the build's saved liveries ({ liveries, livery } or null), read and written by the Finish tab's
      // picker (livery_ui.js); a write is kept at once (the working build), the slot on the next Save
      liveries: v => (v === undefined ? livs : (livs = v || null, writeWip(), livs)),
      // REF-WIZARD: the build's reference block, the same way (ref_block.js holds the door: REF_BLOCK.bind below)
      ref: v => (v === undefined ? refB : (refB = v || null, writeWip(), refB)),
      // ...and another saved build's, for the picker's "Copy from": its saved liveries, else the one it wears ({ name,
      // liveries: [...], livery }); null when the slot is gone or unreadable
      slotLiveries: n => { const t = lsGet(SLOT + n); if (!t) return null;
                           try { const g = unwrap(t), L = lvOf(g);
                                 return L ? { name: n, liveries: L.liveries, livery: L.livery } : { name: n, liveries: null, livery: null, spec: whole(g.spec) }; }
                           catch (e) { return null; } },
      // note fires for every bench test AND from logFlight (which pushes its
      // flight row first), so the logbook redraws itself on both
      note: row => { log.tests.push(row); writeWip(); renderLog(); },
      save: saveAs,
      // the editor's own doors into the shelf (2026-09-03): `touch` is the
      // debounced autosave a slider fires, `commit` the immediate one every
      // persist takes. See the note on `commit` above.
      touch, commit, onCommit, exportFile,
      // CANDIDATE OFFICIAL: the pool's index (a promise of its planes), one onto the stand (unnamed, no plaque), and
      // every saved build in one file - the design flow's new-aeroplane cards read the first two
      planeLists, openListed, officialPool, isBeta, isDev, shotKey,   // (shotKey: RETAKE-PICTURE) (BETA: the flag, for New Plane and the Fleet)
      // LISTED-1 (WS-695 side find, A0 27 Dec): the list row on the stand, while it is the plane opened from it - fiche_board.js
      // reads it for a retaken picture's listFile / listRow. BETA-TRIAGE (b1d2216c5f, 3 Dec) appended its comment on this
      // line's left and left the property INSIDE the comment: GARAGE_SPEC.listed was undefined for 24 days (GATE PLANEFICHE
      // matched the commented text). Its own line, out of any comment; the gate now reads only live code.
      listed: () => (listedRow && listedRow.spec === spec ? { file: listedRow.file, row: listedRow.row } : null),
      // THE FLEET (fleet_screen.js): the saved builds as data and their doors
      fleet: fleetModel, fleetDo: fleetVerbs,
      // THE VEHICLES (A0 for the user, 15 Nov): builds/lists/vehicles.json in its two layers (VEHICLE_KIND.layers; each row's
      // `layer` validated | candidate, validated first), the switches showVehicles / showCandidates applied - fleet_screen.js's door
      vehicleLists: vehicleList,
      candidates, openCandidate: loadCandidate, exportAll: exportAllFile,
      load: n => { const t = lsGet(SLOT + n); if (!t) return;
                   const g = unwrap(t); loadSpec(g.spec, n, g.plaque, g.log, null, lvOf(g), g.ref); },
    };
  } catch (e) {}

  // the shelf only makes sense while the garage build is selected — but it
  // lives INSIDE the editor panel now, which is garage-only already, so this
  // only has to follow the aircraft select for the case where the panel is
  // left open over a fleet aeroplane. Since G135 no PLAYER can reach that
  // case (the menu holds the garage build alone); the listener stays because
  // the gates still switch aeroplane through that same select, and a shelf
  // offering file operations over a gate subject would be the old bug back.
  const acSel = $('selAc');
  const sync = () => { host.style.display = api.isGen() ? '' : 'none'; };
  if (acSel) acSel.addEventListener('change', () => setTimeout(sync, 0));
  sync();
  // ...BUT THE LISTENER ABOVE NEVER FIRES FOR A PLAYER. Boot calls this init
  // while the PA-18 seed is still the aircraft, so the sync() above hides the
  // shelf — and every later switch TO the garage build (the boot's own, the
  // birth flow's apply) sets the select programmatically, which fires no
  // 'change' event. The whole file ribbon read "unsaved · new" with no save
  // door. So setAircraft itself re-syncs through this handle; the gates'
  // hand-driven select keeps the listener.
  try { if (window.GARAGE_SPEC) window.GARAGE_SPEC.syncShelf = sync; } catch (e) {}
}
