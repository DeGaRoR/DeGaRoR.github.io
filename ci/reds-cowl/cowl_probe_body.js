// REDS probe body (never to land): _cage_join.js measure()'s cowl-deck inputs, re-read from the page's own globals
// (window.CAGE_GEAR.AF, CAGE_WING, CAGE_UI.P, CAGE2). The same body runs in node (FLYDIY_JOIN_PROBE) and in Chrome.
var out = {};
try {
  var AF = window.CAGE_GEAR && window.CAGE_GEAR.AF, W = window.CAGE_WING, P = window.CAGE_UI ? window.CAGE_UI.P : {};
  out.hasAF = !!AF; if (!AF) return out;
  out.z0 = AF.z0; out.z1 = AF.z1;
  var zCab = W && W.anchor ? W.anchor.zCab : 2.0; out.zCab = zCab; out.wAnchor = !!(W && W.anchor);
  var zs = Math.max(AF.z0 + 0.05, Math.min(AF.z1 - 0.05, zCab - 0.3)); out.zs = zs;
  var top = AF.surf(zs, Math.PI), bot = AF.surf(zs, 0); out.topZs = top; out.botZs = bot;
  out.cabH = top[1] - bot[1]; out.halfW = AF.halfWAt(zs); var yD = bot[1]; out.yD = yD;
  var zFw = AF.z1, fwOk = false;
  try {
    var C2 = window.CAGE2, CSp = C2.cageSpec(Object.assign({}, P)), R = C2.cageResolve(CSp), FS = (C2.CAGE_UNIT || 1) * (P.planeScale || 1);
    var zOf2 = C2.cageNamedZ(R, FS), fw = C2.cageFirewallZ(zOf2); out.fwRaw = fw; out.FS = FS; out.planeScale = P.planeScale;
    if (fw != null) { zFw = fw; fwOk = true; }
  } catch (e) { out.fwErr = String(e && e.message || e); }
  out.zFw = zFw; out.fwOk = fwOk;
  var zCowl = Math.min(AF.z1 - 0.02, zFw + 0.10); out.zCowl = zCowl;
  var sc = AF.surf(zCowl, Math.PI); out.surfCowl = sc;
  out.cowlDeck = (sc[1] - yD) / out.cabH;
  var S = window.GARAGE_SPEC && window.GARAGE_SPEC.get ? window.GARAGE_SPEC.get() : null;
  out.specCowlDeck = S && S.fuselage ? S.fuselage.cowlDeck : null;

  try {
    var sh = window.CAGE_COWL_SHELLS; out.shells = sh ? sh.length : null;
    if (sh && sh.length && typeof THREE !== "undefined") {
      var s0 = sh[0], chain = [], o = s0;
      while (o) { chain.push({ name: o.name || "", type: o.type, p: o.position && o.position.toArray().map(function(v){return +v.toFixed(5)}), q: o.quaternion && o.quaternion.toArray().map(function(v){return +v.toFixed(5)}), s: o.scale && o.scale.toArray().map(function(v){return +v.toFixed(5)}) }); o = o.parent; }
      out.chain = chain;
      var q = new THREE.Vector3(), mn = [1e9,1e9,1e9], mx = [-1e9,-1e9,-1e9], n = 0;
      for (var i = 0; i < sh.length; i++) { var r = sh[i]; while (r.parent) r = r.parent; r.updateMatrixWorld(true);
        sh[i].traverse(function (m) { if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return; var pos = m.geometry.attributes.position;
          for (var k = 0; k < pos.count; k++) { q.fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld); n++; for (var a = 0; a < 3; a++) { var v = q.getComponent(a); if (v < mn[a]) mn[a] = v; if (v > mx[a]) mx[a] = v; } } }); }
      out.shellWorldBox = { n: n, min: mn.map(function(v){return +v.toFixed(4)}), max: mx.map(function(v){return +v.toFixed(4)}) };
    }
  } catch (e) { out.shellErr = String(e && e.message || e); }
  out.ring = []; for (var k = 0; k <= 8; k++) { var z = AF.z0 + (AF.z1 - AF.z0) * k / 8, a = AF.surf(z, Math.PI), b = AF.surf(z, 0); out.ring.push([+z.toFixed(4), a && +a[1].toFixed(5), b && +b[1].toFixed(5), +AF.halfWAt(z).toFixed(5)]); }
} catch (e) { out.err = String(e && e.stack || e).slice(0, 400); }
return out;
