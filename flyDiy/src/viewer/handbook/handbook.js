/* Builder's handbook - the page builder.  HANDBOOK.render(root, page) builds one page from a plain description.
   A page:  { num, short ('Wings': the header is '02 · Wings'), title, sections?:[{title, sub}] (each step names its section with sec: index), picture:{w, le, xle, ppm}, images:{id:url}, planes:{id:{body, wing}},
              legend:[{icon:'cg'|'np'|'bar', color?, key, name?, def}], steps:[...] }
   A step:  { tag, kind:'good'|'bad'|'warn'|'fix', name, line, regen?, dur (s), scene:'flight'|'ground'|'garage',
              plane (a planes id), wing (m, + aft, the wing's station against the picture), cg, np (m on the ruler),
              pivot? ('x% y%', default the CG; ground and garage steps pivot on the main wheels at page.wheels),
              wide? (true: a ground or garage scene a size up, for a big plane drawn small),
              water? (true: a ground scene on a lake - the strip is water up to a grassy bank at its end; give it dig: the floats sink below the surface),
              small? (true: a glide scene a size down - a short field and its two hedges, glide.far),
              dig? (true: the plane is cut at the ground line - a leg that folds or a propeller that strikes sinks out of sight, not through the runway),
              hand:{ icon:'stick'|'slider', labels:[[t,'text'], ...] }, verdictAt (s), gust?:{at, x?, y?, angle?},
              fail?|ok?:{at (s), why:'2-3 words', title?:'FAIL'|'SUCCESS', pos?:'l'|'r'} (a red X or a green tick slams in at the moment) (a big red X slams into the top of the sky and holds),
              inset?:{plane (a top-view planes id), span (m)} (a small top view in the corner of a side-view step),
              crash?:{at (s)} (a shake; the plane's own pitch + tip keys nose it over),
              keys:{ fly:[[t,[x%,y%]]], pitch:[[t,deg]], up:[[t,y%]], roll:[[t,cqw]], lift:[[t,scaleY]], arrows:[[t,op]],
                     stick:[[t,deg]], slider:[[t,-1..1]], tip:[[t,[dx,dy]]] (cqw of the plane box: keeps the nose on the ground in a nose-over), wing:[[t,m]], cg:[[t,m]], np:[[t,m]], bar:[[t,0..1]] } }
     every channel may be [keys, ease]; times are seconds from the step's start; 'bar' cross-fades the margin bar from
     barColors[0] to barColors[1].
   Rules: bad -> fix -> good (or good -> change -> bad when the symptom's view cannot show the cause); every term on screen is in the legend, spelled out; at most two pictures. */
(function () {
  const HANDBOOK = {};
  const STICK = `<svg viewBox="0 0 64 64"><path d="M14 56 H50" stroke="#a59d8f" stroke-width="3" stroke-linecap="round"/><g class="sk"><path d="M32 54 V14" stroke="#f0b36a" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="12" r="6" fill="#f0b36a"/></g><g class="arr" transform="translate(13 6)"><path d="M44 10 a24 24 0 0 1 10 14" fill="none" stroke="#f0b36a" stroke-width="2.5"/><path d="M50 26 l5 -1 l-1 -5" fill="none" stroke="#f0b36a" stroke-width="2.5" stroke-linecap="round"/></g></svg>`;
  // WS-775 part 2 (A0 28 Dec, the HP's lesson 06: "empty" printed over "loaded"): the two end words stand OUTWARD from the track's
  // ends (the first ends at x 14, the second starts at x 50: 36 units apart whatever their length) and hang into the hand
  // column's sides (the svg's overflow is visible; 56 px a side on the desktop, 28 on a phone - "upright", the longest, fits)
  const SLIDER = ends => `<svg viewBox="0 0 64 64"><text x="14" y="22" font-size="11" fill="#a59d8f" text-anchor="end" font-family="inherit">${ends[0]}</text><text x="50" y="22" font-size="11" fill="#a59d8f" font-family="inherit">${ends[1]}</text><path d="M8 40 H56" stroke="#a59d8f" stroke-width="4" stroke-linecap="round"/><g class="knob"><circle cx="32" cy="40" r="8" fill="#f0b36a"/></g></svg>`;
  // the starter tiles (a preset pick): n tiles, the picked one lit
  const TILES = (n, on) => `<svg viewBox="0 0 64 64">` + Array.from({ length: n }, (_, i) => { const w = (60 - 3 * (n - 1)) / n, x = 2 + i * (w + 3);
    return `<rect x="${x.toFixed(1)}" y="${32 - w / 2}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" rx="2.5" fill="${i === on ? '#f0b36a' : 'none'}" stroke="${i === on ? '#f0b36a' : '#a59d8f'}" stroke-width="2"/>`; }).join('') + `</svg>`;
  // the rudder pedals (piloting): the pushed one goes forward (keys.pedal: -1 the left .. 1 the right)
  const PEDALS = `<svg viewBox="0 0 64 64"><path d="M8 56 H56" stroke="#a59d8f" stroke-width="3" stroke-linecap="round"/><g class="pl"><rect x="9" y="26" width="17" height="24" rx="3" fill="none" stroke="#f0b36a" stroke-width="3"/></g><g class="pr"><rect x="38" y="26" width="17" height="24" rx="3" fill="none" stroke="#f0b36a" stroke-width="3"/></g></svg>`;
  const GUST = `<svg viewBox="0 0 60 100"><g fill="none" stroke="#e9e2d4" stroke-width="4.5" stroke-linecap="round" opacity=".85"><path d="M44 100 V30 a9 9 0 1 0 -9 -9"/><path d="M27 112 V12 a10 10 0 1 1 10 -10"/><path d="M10 92 V40 a7 7 0 1 0 -7 -7"/></g></svg>`;
  const XMARK = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="#ea6a4a" stroke-width="8"/><path d="M31 31 L69 69 M69 31 L31 69" stroke="#ea6a4a" stroke-width="11" stroke-linecap="round"/></svg>`;
  const TICK = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="#93c25b" stroke-width="8"/><path d="M28 52 L44 68 L73 34" fill="none" stroke="#93c25b" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const stampHTML = st => !st ? '' : `<div class="hb-x ${st.k}${st.pos ? ' ' + st.pos : ''}"><div class="hb-x-in">${st.k === 'ok' ? TICK : XMARK}<div><b>${esc(st.title || (st.k === 'ok' ? 'SUCCESS' : 'FAIL'))}</b>${st.why ? `<span>${esc(st.why)}</span>` : ''}</div></div></div>`;
  const RWY = `<div class="hb-rwy"><div class="grass"></div><div class="tar"></div><div class="cl"></div>` +
    Array.from({ length: 20 }, (_, i) => `<i class="lt" style="left:${230 + 40 * i}cqw"></i>`).join('') + `<i class="lt end" style="left:204cqw"></i><i class="lt end" style="left:214cqw"></i><div class="hb-hedge"></div><div class="thr"></div><div class="wat"></div><div class="bank"></div></div>`;
  const GAUGE = (g) => `<div class="hb-gauge${g && g.pos ? ' ' + g.pos : ''}"><svg viewBox="0 0 100 64"><circle class="hot" cx="50" cy="50" r="47" fill="none" stroke="#ea6a4a" stroke-width="3" opacity="0"/><path d="M10.00 50.00 A40 40 0 0 1 90.00 50.00" fill="none" stroke="#3a352e" stroke-width="7"/><path d="M15.38 29.96 A40 40 0 0 1 83.57 28.25" fill="none" stroke="#93c25b" stroke-width="7"/><path d="M83.57 28.25 A40 40 0 0 1 90.00 50.00" fill="none" stroke="#ea6a4a" stroke-width="7"/><path d="M17.00 50.00 L22.00 50.00" stroke="#a59d8f" stroke-width="1.6"/><path d="M26.67 26.67 L30.20 30.20" stroke="#a59d8f" stroke-width="1.6"/><path d="M50.00 17.00 L50.00 22.00" stroke="#a59d8f" stroke-width="1.6"/><path d="M73.33 26.67 L69.80 30.20" stroke="#a59d8f" stroke-width="1.6"/><path d="M83.00 50.00 L78.00 50.00" stroke="#a59d8f" stroke-width="1.6"/><g class="nd"><path d="M50 50 L14 50" stroke="#f4efe6" stroke-width="3.2" stroke-linecap="round"/></g><circle cx="50" cy="50" r="4.5" fill="#f4efe6"/><text x="50" y="63" font-size="9" fill="#a59d8f" text-anchor="middle" font-family="inherit">${esc(g && g.label || 'oil')}</text></svg></div>`;
  const MARK = { good: '✓', bad: '✗', warn: '✗', fix: '→', show: '' }, COL = { good: '#93c25b', bad: '#ea6a4a', warn: '#e6a13a', fix: '#e9e2d4', show: '#e9e2d4' };
  // the body's sections (series 2): one colour each, the tint and its label
  const ZCOL = { nose: '#7fd6a8', cabin: '#6fb2ff', pax: '#b69cff', taper: '#5fd8e4', boom: '#ff92b4', tail: '#f3e27a', frame: '#8fd3ff' };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const split = (spec, ease) => !spec ? null : Array.isArray(spec[0]) && Array.isArray(spec[0][0]) ? spec : [spec, ease];

  HANDBOOK.render = function (root, page) {
    const pic = page.picture, PX = x => (pic.le + (x - pic.xle) * pic.ppm) / pic.w * 100;   // metres -> % of the picture (= cqw)
    if (Object.keys(page.images).length > 3) console.warn('handbook: more than three pictures cost loading time');
    const n = page.steps.length;
    // the page: '02 · Wings' and the section's title (one per section, cross-faded) on the left, the pilot's hand on the
    // right (one per step, shown with its step), the stage, then the definitions at the bottom
    const secs = page.sections || [{ title: page.title, sub: page.catch }];
    const hands = page.steps.map((s, i) => `<div class="hb-hand" id="hbh${i + 1}">${s.hand.icon === 'none' ? '' : s.hand.icon === 'slider' ? SLIDER(s.hand.ends || ['fore', 'aft']) : s.hand.icon === 'tiles' ? TILES(s.hand.n || 5, s.hand.on) : s.hand.icon === 'pedals' ? PEDALS : STICK}` +
      `<div class="hb-lab">${(s.hand.labels || []).map(h => `<span>${esc(h[1])}</span>`).join('')}</div></div>`).join('');
    root.innerHTML = `<div class="hb${page.theme ? ' hb-' + page.theme : ''}"><div class="hb-top"><div class="hb-head"><div class="hb-eyebrow">${page.theme === 'pilot' ? '<i class="hb-badge">Piloting</i>' : ''}${esc(page.num)} · ${esc(page.short || page.title)}</div>` +
      `<div class="hb-secs">` + secs.map((c, j) => `<div class="hb-sec" id="hbs${j + 1}"${page.sections ? '' : ' style="opacity:1"'}><h2>${esc(c.title)}</h2>${c.sub ? `<span>${esc(c.sub)}</span>` : ''}</div>`).join('') +
      `</div></div><div class="hb-hands">${hands}</div></div><div class="hb-stage"></div><div class="hb-legend">` +
      page.legend.map(l => `<div class="li"><i class="${l.icon}"${l.color ? ` style="background:${l.color};color:${l.color}"` : ''}></i><b>${esc(l.key)}</b><span>${l.name ? `<em>${esc(l.name)}:</em> ` : ''}${esc(l.def)}</span></div>`).join('') +
      `</div></div>`;
    const stage = root.querySelector('.hb-stage');
    // a plane: one picture; a body and a wing that slides (planes.x.wing); or a top view whose span changes (planes.x.top, with marks:[{span, kind:'good'|'bad'}] = tip lines;
    // the panels between top.root and top.tip metres from the centreline stretch, the tips beyond move - exact for a
    // constant-chord panel)
    const pc = v => v.toFixed(3) + '%';
    const planeHTML = P => P.crop ? cropHTML(P) : planeHTML0(P);
    // a part of a picture, enlarged (planes.x.crop = [x0, y0, x1, y1] % of the picture; picture:{w, h}): the tail in an inset
    const cropHTML = P => { const [x0, y0, x1, y1] = P.crop, sx = 100 / (x1 - x0), Q = { ...P, crop: null };
      return `<div class="hb-crop" style="aspect-ratio:${((x1 - x0) * P.pw / ((y1 - y0) * P.ph)).toFixed(4)}"><div style="position:absolute;width:${(sx * 100).toFixed(3)}%;left:${(-x0 * sx).toFixed(3)}%;top:${(-y0 / (y1 - y0) * 100).toFixed(3)}%">${planeHTML0(Q)}</div></div>`; };
    // THE BODY'S SECTIONS (planes.x.zl = [{img, mask, zones:[{key, x:[a, b] %, yb (% of the picture: the body's bottom there), label, row?}]}]):
    // one layer per render, cross-faded (keys.ly = {i: keys}); each section a tint through the body-only mask (the wing, the
    // struts, the wheels in front stay untinted) and a label on a leader line under the plane, in rows that never collide
    // (keys.zt = {'i.key': keys} or s.zon = ['i.key', ...]: the tint and its label together)
    const zonesHTML = P => P.zl.map((L, i) => {
      const M = page.images[L.mask], mk = `-webkit-mask-image:url(${M});-webkit-mask-size:100% 100%;mask-image:url(${M});mask-size:100% 100%`;
      const rows = [], est = z => (z.label.length * 0.56 * 2.9 + 3) / 2;   // half a label's width, % of the plane (a phone's 10 px floor)
      const lab = L.zones.filter(z => z.label).map(z => ({ ...z, c: (z.x[0] + z.x[1]) / 2 })).sort((a, b) => a.c - b.c);
      // rows: greedy, no two labels of a row share a span; a zone may pin its own row (row: n) to keep a deeper leader clear
      const span = z => [z.c - est(z), z.c + est(z)], hit = (z, o) => { const [a0, a1] = span(z), [b0, b1] = span(o); return a0 < b1 && b0 < a1; };
      for (const z of lab.filter(z => z.row != null)) (rows[z.row] = rows[z.row] || []).push(z);
      for (const z of lab.filter(z => z.row == null)) { let r = 0; while ((rows[r] || []).some(o => hit(z, o))) r++; (rows[r] = rows[r] || []).push(z); z.row = r; }
      return `<div class="hb-zly l${i}"><img src="${page.images[L.img]}" alt="">` +
        L.zones.map(z => `<i class="hb-zt z${i}-${z.key}" style="clip-path:inset(0 ${pc(100 - z.x[1])} 0 ${pc(z.x[0])});background:${ZCOL[z.tint || z.key]}a8;${mk}"></i>`).join('') +
        lab.map(z => `<div class="hb-zlab z${i}-${z.key}" style="left:${pc(z.c)};top:${pc(z.yb)};--row:${z.row};color:${ZCOL[z.tint || z.key]}"><i></i><b>${esc(z.label)}</b></div>`).join('') + `</div>`; }).join('');
    // A SECTION BESIDE ITS SIDE VIEW (planes.x.sec = {vb:[w, h], layers:[svg markup...], side:[picture ids...], cut (x % of the side
    // view), notes:[[{key, x, y (% of the side view: the point), label, dn (the label under it)}] per layer]}): side by side, stacked on a phone; layer i of
    // the section and of the side view fade together (keys.ly, as the zones'); the measures (class hb-sl z{i}-{key} in the markup)
    // and the notes show with keys.zt / s.zon
    const secHTML = P => { const s = P.sec;
      return `<div class="hb-secw"><div class="hb-secA"><svg viewBox="0 0 ${s.vb[0]} ${s.vb[1]}">` + s.layers.map((g, i) => `<g class="hb-zly l${i}">${g}</g>`).join('') + `</svg></div>` +
        `<div class="hb-secB">` + s.side.map((im, i) => `<div class="hb-zly l${i}"><img src="${page.images[im]}" alt="">` +
          ((s.notes || [])[i] || []).map(n => noteHTML(n, i)).join('') + `</div>`).join('') +
        (s.cut != null ? `<i class="hb-cut" style="left:${pc(s.cut)}"></i>` : '') + `</div></div>`; };
    // NOTES OVER LAYERS (planes.x.lay = {side:[picture ids], notes:[[{key, x, y, label, dir?:'up'|'dn'|'r'|'l', h? (cqw: the leader)}] per layer]}):
    // renders of one part cross-faded as the zones' layers (keys.ly), each with its notes on leader lines (keys.zt / s.zon)
    const noteHTML = (n, i) => `<div class="hb-snote${n.dn || n.dir === 'dn' ? ' dn' : n.dir === 'r' ? ' r' : n.dir === 'l' ? ' l' : ''} z${i}-${n.key}" style="left:${pc(n.x)};top:${pc(n.y)}${n.h != null ? `;--h:${n.h}cqw` : ''}"><i></i><b>${esc(n.label)}</b></div>`;
    const layHTML = P => `<div class="hb-layw">` + P.lay.side.map((im, i) => `<div class="hb-zly l${i}"><img src="${page.images[im]}" alt="">` +
      ((P.lay.notes || [])[i] || []).map(n => noteHTML(n, i)).join('') + `</div>`).join('') + `</div>`;
    const planeHTML0 = P => {
      if (P.zl) return zonesHTML(P);
      if (P.lay) return layHTML(P);
      if (P.sec) return secHTML(P);
      if (P.top && P.top.len) { const t = P.top, L = t.len, w = t.w, h = t.h, c = t.c, src = page.images[t.img], X = v => v / w * 100, Y = v => v / h * 100;
        const a = Y(L.band[0]), b = Y(L.band[1]);
        return `<img src="${src}" alt="" style="clip-path:inset(0 0 ${pc(100 - a)} 0)">` +
          `<img class="hb-tp bm" src="${src}" alt="" style="clip-path:inset(${pc(a)} 0 ${pc(100 - b)} 0);transform-origin:50% ${pc(a)}">` +
          `<img class="hb-tp bt" src="${src}" alt="" style="clip-path:inset(${pc(b)} 0 0 0)">` +
          (t.marks || []).map(m => [-1, 1].map(sg => { const x0 = c + sg * L.markX[0] * t.ppm, x1 = c + sg * L.markX[1] * t.ppm;
            return `<i class="hb-tipmk h ${m.kind}" style="left:${pc(X(Math.min(x0, x1)))};width:${pc(X(Math.abs(x1 - x0)))};top:${pc(Y(L.markRow + m.len * t.ppm))}"></i>`; }).join('')).join(''); }
      if (P.top) { const t = P.top, w = t.w, h = t.h, c = t.c, r = c - t.root * t.ppm, R = c + t.root * t.ppm, q = c - t.tip * t.ppm, Q = c + t.tip * t.ppm;
        const T = t.band[0] / h * 100, B = 100 - t.band[1] / h * 100, src = page.images[P.top.img], X = v => v / w * 100;
        const oy = t.chord ? pc(T) : '50%';   // a top view whose chord changes too: the band's rows scale from its leading edge
        const base = t.chord ? `<img src="${src}" alt="" style="clip-path:inset(0 0 ${pc(100 - T)} 0)">` +
            `<img class="hb-tp cm" src="${src}" alt="" style="clip-path:inset(${pc(T)} ${pc(100 - X(R))} ${pc(B)} ${pc(X(r))});transform-origin:50% ${pc(T)}">` +
            `<img class="hb-tp cb" src="${src}" alt="" style="clip-path:inset(${pc(100 - B)} 0 0 0)">`
          : `<img src="${src}" alt="" style="clip-path:polygon(0 0,100% 0,100% ${pc(T)},${pc(X(R))} ${pc(T)},${pc(X(R))} ${pc(100 - B)},100% ${pc(100 - B)},100% 100%,0 100%,0 ${pc(100 - B)},${pc(X(r))} ${pc(100 - B)},${pc(X(r))} ${pc(T)},0 ${pc(T)})">`;
        return base +
          `<img class="hb-tp pl" src="${src}" alt="" style="clip-path:inset(${pc(T)} ${pc(100 - X(r))} ${pc(B)} ${pc(X(q))});transform-origin:${pc(X(r))} ${oy}">` +
          `<img class="hb-tp pr" src="${src}" alt="" style="clip-path:inset(${pc(T)} ${pc(100 - X(Q))} ${pc(B)} ${pc(X(R))});transform-origin:${pc(X(R))} ${oy}">` +
          `<img class="hb-tp tl" src="${src}" alt="" style="clip-path:inset(${pc(T)} ${pc(100 - X(q))} ${pc(B)} 0);transform-origin:50% ${oy}">` +
          `<img class="hb-tp tr" src="${src}" alt="" style="clip-path:inset(${pc(T)} 0 ${pc(B)} ${pc(X(Q))});transform-origin:50% ${oy}">` +
          (t.marks || []).map(m => [-1, 1].map(sg => `<i class="hb-tipmk ${m.kind}" style="left:${pc(X(c + sg * m.span / 2 * t.ppm))};top:${pc(T - 6)};height:${pc(100 - B - T + 12)}"></i>`).join('')).join(''); }
      // a body and its fin as a layer that scales about its root (planes.x.fin = {img, origin:'x% y%'}), ticks:[{x:[a, b], y, kind}] (% of the picture) = short level lines
      if (P.fin) return `<img src="${page.images[P.img]}" alt=""><img class="hb-fin" src="${page.images[P.fin.img]}" alt="" style="transform-origin:${P.fin.origin}">` +
        (P.ticks || []).map(m => `<i class="hb-tipmk h ${m.kind}" style="left:${m.x[0]}%;width:${m.x[1] - m.x[0]}%;top:${m.y}%"></i>`).join('');
      // two renders of the same card cross-faded (planes.x.fade = the second picture's id), with marks:[{y (px of the picture), kind}] = short lines beside both tips
      if (P.fade) return `<img class="hb-fade0" src="${page.images[P.img]}" alt=""><img class="hb-fade" src="${page.images[P.fade]}" alt="">` +
        (P.marks || []).map(m => [[-5, -1], [101, 105]].map(([a, b]) => `<i class="hb-tipmk h ${m.kind}" style="left:${a}%;width:${b - a}%;top:${pc(m.y / P.h * 100)}"></i>`).join('')).join('');
      // a front view whose wing panels fold about their roots (planes.x.fold = {l, r (picture ids, each one panel), root:[xl, xr, y] %}): keys.fold = [[t, deg]] (+ = the tips up)
      if (P.fold) return `<img src="${page.images[P.img]}" alt=""><img class="hb-fl l" src="${page.images[P.fold.l]}" alt="" style="transform-origin:${P.fold.root[0]}% ${P.fold.root[2]}%">` +
        `<img class="hb-fl r" src="${page.images[P.fold.r]}" alt="" style="transform-origin:${P.fold.root[1]}% ${P.fold.root[2]}%">`;
      if (P.wing) return `<img src="${page.images[P.body]}" alt=""><img class="hb-wing" src="${page.images[P.wing]}" alt="">`;
      return `<img src="${page.images[P.img]}" alt="">`;
    };
    // the glide: a ground line (cqh of the sky), the rough, a hedge, the field, and labels under the ground
    const glideHTML = g => `<div class="hb-gl" style="top:${g.ground}cqh"><div class="hb-gl-line"></div>` +
      `<div class="hb-gl-field" style="left:${g.field[1]}cqw;width:${g.field[0] - g.field[1]}cqw"></div>` +
      `<div class="hb-gl-hedge" style="left:${g.field[0]}cqw"></div>` +
      (g.far ? `<div class="hb-gl-hedge far" style="left:${g.field[1]}cqw"></div>` : '') +
      (g.marks || []).map(m => `<div class="hb-mk${m.right ? ' r' : ''}" style="${m.right ? 'right:' + (100 - m.x) : 'left:' + m.x}cqw"><i></i>${esc(m.text)}</div>`).join('') + `</div>`;
    const css = []; let t0 = 0;
    const T = page.steps.reduce((a, s) => a + s.dur, 0);
    const K = (name, keys, f) => `@keyframes ${name} {` + keys.map(([t, v]) => ` ${(t / T * 100).toFixed(3)}% { ${f(v)} }`).join('') + ` 100% { ${f(keys[keys.length - 1][1])} } }`;
    const A = (sel, name, ease = 'linear') => css.push(`${sel} { animation:${name} ${T}s ${ease} infinite }`);
    const op = v => `opacity:${v}`, tr = v => `transform:translate(${v[0]}%, ${v[1]}%)`, rot = v => `transform:rotate(${v}deg)`;
    const sc = v => `transform:scaleY(${v})`, tx = v => `transform:translateX(${v}cqw)`, ty = v => `transform:translateY(${v}%)`;
    page.steps.forEach((s, i) => {
      const id = `hb${i + 1}`, sel = '#' + id, kk = s.keys || {}, ground = s.scene !== 'flight', onGround = s.scene === 'ground' || s.scene === 'garage';
      const posts = s.cg != null;
      const cgK = kk.cg || [[0, s.cg]], npK = kk.np || [[0, s.np]], wgK = kk.wing || [[0, s.wing || 0]];
      const cg0 = posts ? PX(cgK[0][1]) : 0, np0 = posts ? PX(npK[0][1]) : 0;
      const wy = page.wheels ? parseFloat(page.wheels.split(' ')[1]) : NaN, gy = wy && Math.abs(wy - 96.6) > .2 ? ` style="top:${wy}%"` : '';   // the ground line at the picture's own wheels
      const pivot = s.pivot || (ground ? page.wheels : `${cg0.toFixed(2)}% 58%`);
      const P = page.planes[s.plane];
      const g = s.gust ? `<div class="hb-gust" style="left:${s.gust.x ?? 90}%;top:${s.gust.y ?? -6}cqw;transform:rotate(${s.gust.angle ?? -28}deg)">${GUST}</div>` : '';
      const bars = (s.barColors || [s.barColor]).map((c, j) => `<div class="hb-bar b${j}" style="left:${cg0.toFixed(2)}%;background:${c}${j ? ';opacity:0' : ''}"></div>`).join('');
      stage.insertAdjacentHTML('beforeend', `<div class="hb-step${onGround ? ' hb-ground' : ''} hb-sc-${s.scene}${s.race ? ' hb-sc-race' : ''}${s.wide ? ' hb-wide' : ''}${s.small ? ' hb-small' : ''}" id="${id}">
        <div class="hb-sky${s.earth ? ' earth' : ''}">${s.gauge ? GAUGE(s.gauge) : ''}${s.inset ? `<div class="hb-inset"><div class="hb-inset-pl">${planeHTML(page.planes[s.inset.plane])}</div></div>` : ''}<div class="hb-shake">${s.scene === 'glide' ? glideHTML(s.glide) : ''}${stampHTML(s.fail ? { ...s.fail, k: 'fail' } : s.ok ? { ...s.ok, k: 'ok' } : null)}${s.xwind ? `<div class="hb-xrwy"><i class="thr"></i></div>` + (s.xwind === 'calm' ? '' : `<div class="hb-wind">${[8, 21, 34, 47, 60, 73, 86].map((y, j) => `<i style="top:${y}cqh;left:${-100 - 9 * j}cqw"></i>`).join('')}</div>`) : ''}${s.earth ? `<div class="hb-earth">${s.race ? `<i class="hb-gmk"></i>${s.race === 'bushes' ? '' : `<i class="hb-pylon" style="left:calc(50% - var(--w) * 0.487)"><b></b></i>`}` : ''}</div>` : ''}${s.ghost ? `<div class="hb-fly hb-ghost"><div class="hb-pitch" style="transform:rotate(${s.ghost.pitch || 0}deg);transform-origin:${s.ghost.pivot || '50% 50%'}">${planeHTML(page.planes[s.ghost.plane])}</div></div>` : ''}<div class="hb-fly">${s.scene === 'ground' ? (gy ? RWY.replace('class="hb-rwy"', 'class="hb-rwy"' + gy) : RWY).replace('class="hb-rwy"', s.water ? 'class="hb-rwy water"' : 'class="hb-rwy"') : s.scene === 'garage' ? `<div class="hb-floor"${gy}></div>` : ''}${g}${s.dig && wy ? `<div class="hb-dig" style="clip-path:inset(-400% -400% ${(100 - wy).toFixed(2)}% -400%)">` : ''}<div class="hb-up"><div class="hb-tip"><div class="hb-pitch" style="transform-origin:${pivot}">
          ${s.shadow ? `<img class="hb-shadow" src="${page.images[P.img]}" alt="">` : ''}${planeHTML(P)}${s.arc ? `<svg class="hb-arc" viewBox="0 0 100 50" style="left:${s.arc[0]}%;top:${s.arc[1]}%"><path d="M86 40 A44 30 0 0 0 16 34" fill="none" stroke="#9fd2f5" stroke-width="6" stroke-linecap="round"/><path d="M8 22 L14 40 L30 30" fill="none" stroke="#9fd2f5" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>` : ''}${s.dot ? `<i class="hb-dot" style="left:${s.dot[0]}%;top:${s.dot[1]}%"></i>` : ''}
          ${posts ? bars + `
          <div class="hb-anc hb-np" style="left:${np0.toFixed(2)}%"><div class="hb-shift"><div class="hb-cnt"><div class="hb-lift"><div class="hb-vl"></div><div class="hb-ah"></div></div><div class="hb-ball"></div></div></div></div>
          <div class="hb-anc hb-cg" style="left:${cg0.toFixed(2)}%"><div class="hb-shift"><div class="hb-cnt"><div class="hb-vl"></div><div class="hb-ah"></div><div class="hb-ball"></div></div></div></div>` : ''}
        </div></div></div>${s.dig && wy ? '</div>' : ''}</div></div></div>
        <div class="hb-foot">${s.tag ? `<div class="hb-tag">${esc(s.tag)}</div>` : ''}<div class="hb-row">
          <div class="hb-verdict" style="color:${COL[s.kind]}"><b>${s.mark ?? MARK[s.kind]} ${esc(s.name)}</b>${s.line ? `<span>${esc(s.line)}</span>` : ''}${s.regen ? `<span class="regen">${esc(s.regen)}</span>` : ''}</div>
        </div></div></div>`);
      // local step time -> loop time; every channel holds its first value before the step and its last one after
      const at = keys => { const k = keys.map(([t, v]) => [t0 + t, v]); return k[0][0] > 0 ? [[0, k[0][1]], ...k] : k; };
      const ch = (name, spec, f, el, defEase = 'linear') => {
        const sp = split(spec, defEase); if (!sp) return; css.push(K(id + name, at(sp[0]), f)); A(el[0] === '#' ? el : sel + ' ' + el, id + name, sp[1]);
      };
      const e = 0.42, d = s.dur;
      css.push(K(id + 'v', i === 0 ? [[0, 0], [e, 1], [d - e, 1], [d, 0]] : [[0, 0], [t0, 0], [t0 + e, 1], [t0 + d - e, 1], [t0 + d, 0]], op)); A(sel + ', #hbh' + (i + 1), id + 'v');
      ch('R', kk.rwy, v => `transform:translateY(calc(var(--w) * ${v}))`, '.hb-xrwy'); ch('W', kk.wind, tx, '.hb-wind');
      ch('S', kk.shadow, tr, '.hb-shadow');
      // the oil gauge (s.gauge): the needle 0..1 of the dial (left = cold), a red ring that pulses when it runs hot; the earth sinking as the plane climbs (plane widths)
      ch('N', kk.needle && [split(kk.needle, 'ease-in-out')[0], split(kk.needle, 'ease-in-out')[1]], v => `transform:rotate(${(v * 180).toFixed(1)}deg)`, '.hb-gauge .nd', 'ease-in-out');
      if (s.gauge && !kk.needle && s.needle != null) css.push(`${sel} .hb-gauge .nd { transform:rotate(${(s.needle * 180).toFixed(1)}deg) }`);
      // the CG as a dot riding with the plane (s.dot = [x%, y%] of the picture; keys.dot = [[t, [dx, dy]]] in cqw of the plane box)
      ch('D', kk.dot, v => `transform:translate(${v[0]}cqw, ${v[1]}cqw)`, '.hb-dot', 'ease-in-out');
      { const fs = split(kk.fold, 'ease-in-out'); if (fs) { ch('L', fs, rot, '.hb-fl.l'); ch('J', [fs[0].map(([t, v]) => [t, -v]), fs[1]], rot, '.hb-fl.r'); }
        else if (s.fold != null) css.push(`${sel} .hb-fl.l { transform:rotate(${s.fold}deg) } ${sel} .hb-fl.r { transform:rotate(${-s.fold}deg) }`); }
      if (P && (P.zl || P.sec || P.lay)) { (P.zl || (P.sec ? P.sec.layers : P.lay.side)).forEach((L, j) => { if (kk.ly && kk.ly[j]) ch('Ly' + j, kk.ly[j], op, '.hb-zly.l' + j, 'ease-in-out'); else css.push(`${sel} .hb-zly.l${j} { opacity:${s.ly ? s.ly[j] ?? 0 : 0} }`); });
        for (const k in (kk.zt || {})) ch('Zt' + k.replace('.', '_'), kk.zt[k], op, '.z' + k.replace('.', '-'), 'ease-in-out');
        for (const k of (s.zon || [])) css.push(`${sel} .z${k.replace('.', '-')} { opacity:1 }`); }
      ch('A', kk.arc, op, '.hb-arc', 'ease-in-out');   // the swing's arrow at the nose (s.arc = [x%, y%] of the plane: its box's top left)
      ch('O', kk.hot, op, '.hb-gauge .hot'); ch('E', kk.earth, v => `transform:translateY(calc(var(--w) * ${v}))`, '.hb-earth');
      if (kk.fin) ch('Z', [split(kk.fin, 'ease-in-out')[0], 'ease-in-out'], v => `transform:scale(${v})`, '.hb-pitch .hb-fin'); else if (s.fin != null) css.push(`${sel} .hb-pitch .hb-fin { transform:scale(${s.fin}) }`);
      if (s.inset && s.inset.fin != null) css.push(`${sel} .hb-inset .hb-fin { transform:scale(${s.inset.fin}) }`);
      ch('M', kk.move, v => `transform:translate(calc(var(--w) * ${v[0]}), calc(var(--w) * ${v[1]}))`, '.hb-fly:not(.hb-ghost)');   // plane widths: the same path at every size
      if (kk.fade) { ch('X', kk.fade, op, '.hb-fade'); const fs = split(kk.fade, 'linear'); ch('Y', [fs[0].map(([t, v]) => [t, 1 - v]), fs[1]], op, '.hb-fade0'); }
      else if (s.fade != null) css.push(`${sel} .hb-fade { opacity:${s.fade} } ${sel} .hb-fade0 { opacity:${1 - s.fade} }`);
      ch('x', kk.fly, tr, '.hb-fly:not(.hb-ghost)'); ch('G', kk.ghost, tr, '.hb-ghost'); ch('P', kk.pylon, v => `transform:translateX(calc(var(--w) * ${v}))`, '.hb-pylon'); ch('Q', kk.pylon, v => `transform:translateX(calc(var(--w) * ${v}))`, '.hb-gmk');   // the bushes ride with it: the ground moves   // the pylon: plane lengths from the nose
      const ps = split(kk.pitch, 'ease-in-out');
      if (ps) { ch('p', ps, rot, '.hb-pitch'); ch('q', [ps[0].map(([t, v]) => [t, -v]), ps[1]], rot, '.hb-cnt'); }
      ch('u', kk.up, ty, '.hb-up', 'ease-in-out'); ch('i', kk.tip, v => `transform:translate(${v[0]}cqw, ${v[1]}cqw)`, '.hb-tip'); ch('r', kk.roll, tx, '.hb-rwy'); ch('l', kk.lift, sc, '.hb-lift', 'ease-in-out');
      ch('a', kk.arrows, op, '.hb-vl, ' + sel + ' .hb-ah');
      if (kk.stick) { ch('s', kk.stick, rot, `#hbh${i + 1} .sk`, 'ease-in-out'); ch('w', split(kk.stick)[0].map(([t, v]) => [t, v > 12 ? 1 : 0]), op, `#hbh${i + 1} .arr`); }
      { const pd = split(kk.pedal, 'ease-in-out'); if (pd) { ch('el', [pd[0].map(([t, v]) => [t, -Math.max(0, -v) * 12]), pd[1]], v => `transform:translateY(${v}px)`, `#hbh${i + 1} .pl`);
          ch('er', [pd[0].map(([t, v]) => [t, -Math.max(0, v) * 12]), pd[1]], v => `transform:translateY(${v}px)`, `#hbh${i + 1} .pr`); } }
      ch('k', kk.slider && [split(kk.slider, 'ease-in-out')[0].map(([t, v]) => [t, v * 22]), 'ease-in-out'], v => `transform:translateX(${v}px)`, `#hbh${i + 1} .knob`);
      // the span of a top view: its panels scale, its tips move (the plan step's plane, or the small inset of a side-view step)
      const spanCSS = (P, spec, pre) => {
        const t = P.top, b0 = t.semi, cq = m => m * t.ppm / t.w * 100;
        const sk = Array.isArray(spec) && Array.isArray(spec[0]) ? split(spec, 'ease-in-out') : [[[0, spec || 2 * b0]], 'linear'];
        const k = sp => (sp / 2 - (b0 - t.tip) - t.root) / (t.tip - t.root), dl = sp => cq(sp / 2 - b0);
        const fk = (f, keys) => keys.map(([tt, v]) => [tt, f(v)]);
        const one = (cls, f, fmt) => { if (sk[0].length > 1) ch(pre + cls, [fk(f, sk[0]), sk[1]], fmt, (pre ? '.hb-inset ' : '') + '.hb-tp.' + cls); else css.push(`${sel} ${pre ? '.hb-inset ' : ''}.hb-tp.${cls} { ${fmt(f(sk[0][0][1]))} }`); };
        const sx = v => `transform:scaleX(${v.toFixed(4)})`;
        if (t.chord) {   // value: span, or [span, chord] (metres)
          const S_ = v => Array.isArray(v) ? v[0] : v, kc = v => (Array.isArray(v) ? v[1] : t.chord) / t.chord, bh = (t.band[1] - t.band[0]) / t.h * 100;
          one('pl', v => [k(S_(v)), kc(v)], a => `transform:scale(${a[0].toFixed(4)}, ${a[1].toFixed(4)})`); one('pr', v => [k(S_(v)), kc(v)], a => `transform:scale(${a[0].toFixed(4)}, ${a[1].toFixed(4)})`);
          one('tl', v => [-dl(S_(v)), kc(v)], a => `transform:translateX(${a[0].toFixed(3)}cqw) scaleY(${a[1].toFixed(4)})`); one('tr', v => [dl(S_(v)), kc(v)], a => `transform:translateX(${a[0].toFixed(3)}cqw) scaleY(${a[1].toFixed(4)})`);
          one('cm', kc, v => `transform:scaleY(${v.toFixed(4)})`); one('cb', v => (kc(v) - 1) * bh, v => `transform:translateY(${v.toFixed(3)}%)`);
        } else { one('pl', k, sx); one('pr', k, sx); one('tl', v => -dl(v), tx); one('tr', dl, tx); }
      };
      // the length of a top view (planes.x.top.len): the band's rows scale, the rows below move up (value: metres, - = shorter)
      const lenCSS = (P, spec, pre) => {
        const t = P.top, L = t.len, bl = L.band[1] - L.band[0];
        const sk = Array.isArray(spec) ? split(spec, 'ease-in-out') : [[[0, spec || 0]], 'linear'];
        const fk = (f, keys) => keys.map(([tt, v]) => [tt, f(v)]);
        const one = (cls, f, fmt) => { if (sk[0].length > 1) ch(pre + cls, [fk(f, sk[0]), sk[1]], fmt, (pre ? '.hb-inset ' : '') + '.hb-tp.' + cls); else css.push(`${sel} ${pre ? '.hb-inset ' : ''}.hb-tp.${cls} { ${fmt(f(sk[0][0][1]))} }`); };
        one('bm', v => (bl + v * t.ppm) / bl, v => `transform:scaleY(${v.toFixed(4)})`);
        one('bt', v => v * t.ppm / t.h * 100, v => `transform:translateY(${v.toFixed(3)}%)`);
      };
      const cutCSS = (P, spec, pre) => P.top.len ? lenCSS(P, spec, pre) : spanCSS(P, spec, pre);
      if (s.plane && page.planes[s.plane].top) cutCSS(page.planes[s.plane], kk.len || kk.span || s.len || s.span, '');
      if (s.inset && page.planes[s.inset.plane].top) cutCSS(page.planes[s.inset.plane], s.inset.len ?? s.inset.span, 'I');
      ch('t', kk.path, v => `transform:translate(calc(${v[0]}cqw - var(--w) * 0.206), calc(${v[1]}cqh - var(--w) * 0.368))`, '.hb-fly');
      // the wing, the posts and the margin bar: moved in cqw from where they were placed
      const px = (keys, base) => keys.map(([t, v]) => [t, PX(v) - base]);
      if (kk.wing || s.wing) css.push(`${sel} .hb-wing { transform:translateX(${(PX(wgK[0][1]) - PX(0)).toFixed(3)}cqw) }`);
      ch('g', kk.wing && [px(split(kk.wing)[0], PX(0)), 'ease-in-out'], tx, '.hb-wing');
      ch('c', kk.cg && [px(split(kk.cg)[0], cg0), 'ease-in-out'], tx, '.hb-cg .hb-shift');
      ch('n', kk.np && [px(split(kk.np)[0], np0), 'ease-in-out'], tx, '.hb-np .hb-shift');
      if (posts) { // the bar runs from the CG to the NP: translate with the CG, scale to the gap (negative when the NP is ahead)
        const ts = [...new Set([...cgK, ...npK].map(k => k[0]))].sort((a, b) => a - b);
        const lerp = (K2, t) => { let a = K2[0]; for (const b of K2) { if (b[0] >= t) { if (b[0] === a[0]) return b[1]; const f = (t - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * f; } a = b; } return a[1]; };
        const bk = ts.map(t => [t, [PX(lerp(cgK, t)) - cg0, PX(lerp(npK, t)) - PX(lerp(cgK, t))]]);
        const bf = v => `transform:translateX(${v[0].toFixed(3)}cqw) scaleX(${(v[1] || 0.001).toFixed(3)})`;
        if (bk.length > 1) ch('b', [bk, 'ease-in-out'], bf, '.hb-bar'); else css.push(`${sel} .hb-bar { ${bf(bk[0][1])} }`);
        ch('m', kk.bar && [split(kk.bar)[0], 'ease-in-out'], op, '.hb-bar.b1');
      }
      (s.hand.labels || []).forEach(([ht], j) => {   // the hand labels cross-fade
        const L = s.hand.labels, nx = L[j + 1] ? L[j + 1][0] : d + 1;
        const k = j === 0 ? [[0, 1], [nx - .15, 1], [nx + .15, 0]] : [[0, 0], [ht - .15, 0], [ht + .15, 1], [nx - .15, 1], [nx + .15, 0]];
        css.push(K(`${id}h${j}`, at(k.filter(x => x[0] <= d)), op)); A(`#hbh${i + 1} .hb-lab span:nth-child(${j + 1})`, `${id}h${j}`);
      });
      css.push(K(id + 'z', at([[0, 0], [s.verdictAt, 0], [s.verdictAt + .36, 1], [d - .4, 1], [d - .05, 0]]), op)); A(sel + ' .hb-verdict', id + 'z');
      if (s.crash) { const a = s.crash.at;
        const sh = [[0, [0, 0]], [a, [0, 0]], [a + .05, [-9, 0]], [a + .12, [8, 0]], [a + .19, [-6, 0]], [a + .26, [5, 0]], [a + .33, [-3, 0]], [a + .42, [0, 0]]];
        ch('H', sh, v => `transform:translate(${v[0]}px, ${v[1]}px)`, '.hb-shake'); }
      const stamp = s.fail || s.ok;
      if (stamp) { const a = stamp.at; ch('f', [[0, 0], [a, 0], [a + .22, 1], [d - .4, 1], [d - .05, 0]], op, '.hb-x');
        ch('F', [[[0, 1.4], [a, 1.4], [a + .24, .95], [a + .42, 1]], 'ease-out'], v => `transform:scale(${v})`, '.hb-x-in'); }
      if (s.gust) { const a = s.gust.at; ch('y', [[[0, -120], [a, -120], [a + 1.6, 70]], 'ease-in'], ty, '.hb-gust svg'); ch('o', [[0, 0], [a, 0], [a + .25, 1], [a + 1.2, 1], [a + 1.6, 0]], op, '.hb-gust'); }
      t0 += d;
    });
    if (page.sections) page.sections.forEach((c, j) => {   // a section shows from its first step's start to its last step's end
      let a = 0, b = 0, t = 0, seen = false; page.steps.forEach(st => { if (st.sec === j) { if (!seen) a = t; seen = true; b = t + st.dur; } t += st.dur; });
      const e = .42, k = a === 0 ? [[0, 0], [e, 1], [b - e, 1], [b, 0]] : [[0, 0], [a, 0], [a + e, 1], [b - e, 1], [b, 0]];
      css.push(K('hbs' + j, k, op)); A('#hbs' + (j + 1), 'hbs' + j); });
    css.push(`@media (prefers-reduced-motion: reduce) { .hb-stage * { animation:none !important } #hb1, #hbh1, #hb1 .hb-verdict, #hbh1 .hb-lab span:first-child, #hbs1 { opacity:1 } }`);
    const st = document.createElement('style'); st.textContent = css.join('\n'); root.appendChild(st);
    return { duration: T };
  };
  if (typeof window !== 'undefined') window.HANDBOOK = HANDBOOK;
  if (typeof module !== 'undefined') module.exports = HANDBOOK;
})();
