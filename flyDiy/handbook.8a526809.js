// GENERATED FILE - DO NOT EDIT. Built from src/viewer/handbook/handbook.css, src/viewer/handbook/handbook.js, src/viewer/handbook/page01_balance.js, src/viewer/handbook/page02_wing.js, src/viewer/handbook/page03_tail.js, src/viewer/handbook/page04_cooling.js, src/viewer/handbook/page05_materials.js, src/viewer/handbook/page06_wheels.js, src/viewer/handbook/page07_body.js, src/viewer/handbook/page08_fin.js, src/viewer/handbook/page09_pilot.js, src/viewer/handbook/boot_hb.js by tools/build.js (HANDBOOK-5/6).
// The builder's handbook on the loading screen: asked for by the page's hb_loader.js with an async tag (never while the
// lessons are hidden); it puts its sheet into the page, registers window.HANDBOOK, window.HANDBOOK_PAGES and BOOT.hb, and joins a loading screen already up.
(function () { try { var d = document; if (!d || !d.createElement || d.getElementById('hbStyle')) return; var s = d.createElement('style'); s.id = 'hbStyle';
  s.textContent = "/* Builder's handbook - the page kit. One page = a title, a catch phrase, a legend of the terms, then pairs of steps\n   (good vs bad), each a single CSS animation of an official plane. Transforms and opacity only: the compositor plays\n   them while the loading page is frozen. Sizes of the plane's furniture are in cqw of the plane box, so it scales. */\n.hb { position:absolute; inset:0; display:flex; flex-direction:column; padding:34px 48px 112px; gap:18px; color:#f4efe6; font-family:'IBM Plex Sans',system-ui,sans-serif; }\n.hb-top { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; }\n.hb-head { flex:1; min-width:0; }\n.hb-secs { display:grid; } .hb-sec { grid-area:1/1; opacity:0; will-change:opacity; }\n.hb-sec h2 { font-size:clamp(30px, 4.4vw, 54px); line-height:1.02; font-weight:650; letter-spacing:-.02em; margin:8px 0 0; }\n.hb-sec span { display:block; font-size:clamp(15px, 1.7vw, 20px); color:#f0b36a; margin-top:8px; font-weight:500; }\n.hb-hands { display:grid; flex:none; width:170px; padding-top:6px; } .hb-hands .hb-hand { grid-area:1/1; opacity:0; will-change:opacity; }\n.hb-eyebrow { font-size:13px; font-weight:600; letter-spacing:.2em; text-transform:uppercase; color:#a59d8f; }\n.hb h1 { font-size:clamp(28px, 4.2vw, 50px); line-height:1; font-weight:600; letter-spacing:-.02em; margin:10px 0 0; }\n.hb-catch { font-size:clamp(15px, 1.9vw, 24px); color:#f0b36a; margin-top:10px; font-weight:500; }\n.hb-legend { display:flex; flex-wrap:wrap; justify-content:center; gap:6px 28px; font-size:14px; color:#cfc7b8; flex:none; }\n.hb-legend .li { display:flex; align-items:center; gap:8px; }\n.hb-legend b { font-weight:700; color:#f4efe6; } .hb-legend em { font-style:normal; font-weight:600; color:#f4efe6; }\n.hb-legend i { width:16px; height:16px; border-radius:50%; box-sizing:border-box; }\n.hb-legend i.cg { border:3px solid #ffb257; background:conic-gradient(#ffb257 0 25%, #2a2723 0 50%, #ffb257 0 75%, #2a2723 0); }\n.hb-legend i.np { border:3.5px solid #63d3cc; }\n.hb-legend i.bar { width:22px; height:7px; border-radius:3px; }\n.hb-legend i.dot { width:10px; height:10px; margin:0 3px; }\n.hb-stage { position:relative; flex:1; min-height:0; overflow:hidden; }\n.hb-step { position:absolute; inset:0; opacity:0; will-change:opacity; display:flex; flex-direction:column; }\n/* the sky: where the plane flies; nothing else lives in it */\n.hb-sky { position:relative; flex:1; min-height:0; container-type:size; }\n.hb-fly { --w:min(40cqw, 100cqh); position:absolute; left:50%; top:28%; width:var(--w); margin-left:calc(var(--w) / -2); will-change:transform; container-type:inline-size; }\n.hb-ground .hb-fly { --w:min(40cqw, 82cqh); top:calc(80cqh - var(--w) * 0.367); }\n.hb-up, .hb-tip, .hb-pitch { position:relative; will-change:transform; }\n.hb-pitch img { width:100%; display:block; }\n.hb-pitch img.hb-wing, .hb-pitch img.hb-tp { position:absolute; left:0; top:0; will-change:transform; }\n/* the top view (a garage step that changes the span) */\n.hb-sc-plan .hb-fly { --w:min(40cqw, 128cqh); top:calc(50cqh - var(--w) * 0.3235); }\n/* the glide: the plane small, flown along a path in the sky's own units */\n.hb-sc-glide .hb-fly { --w:min(14cqw, 30cqh); left:0; top:0; margin-left:0; }\n.hb-gl { position:absolute; left:0; right:0; height:0; }\n.hb-gl-line { position:absolute; left:0; right:0; top:0; height:2px; background:rgba(244,239,230,.35); }\n.hb-gl-field { position:absolute; top:-1px; height:6px; background:#7d9a45; border-radius:2px; }\n.hb-gl-hedge { position:absolute; top:-20px; width:26px; height:20px; margin-left:0; border-radius:8px 8px 2px 2px; background:#3f4a2a; box-shadow:12px 2px 0 -2px #3f4a2a; }\n.hb-mk { position:absolute; top:10px; font-size:12px; color:#a59d8f; white-space:nowrap; }\n.hb-mk i { position:absolute; left:0; top:-10px; width:1px; height:8px; background:#a59d8f; }\n.hb-mk.r { text-align:right; } .hb-mk.r i { left:auto; right:0; }\n.hb-floor { position:absolute; left:-60cqw; right:-60cqw; top:96.6%; height:.8cqw; background:linear-gradient(90deg, rgba(244,239,230,0), rgba(244,239,230,.35) 20%, rgba(244,239,230,.35) 80%, rgba(244,239,230,0)); }\n.hb-shift { position:absolute; left:0; top:0; width:0; height:0; will-change:transform; }\n/* force lines: points ride on the body, lines are counter-rotated so they stay vertical */\n.hb-anc { position:absolute; top:58%; width:0; height:0; }\n.hb-cnt { position:absolute; left:0; top:0; width:0; height:0; transform-origin:0 0; will-change:transform; }\n.hb-vl { position:absolute; left:-.25cqw; width:.5cqw; border-radius:.3cqw; top:-24cqw; height:44cqw; }\n.hb-cg .hb-vl { background:linear-gradient(#ffb25700, #ffb257 30%); }\n.hb-np .hb-vl { background:linear-gradient(#63d3cc, #63d3cc 70%, #63d3cc00); }\n.hb-ah { position:absolute; width:0; height:0; border-left:1.5cqw solid transparent; border-right:1.5cqw solid transparent; margin-left:-1.5cqw; }\n.hb-cg .hb-ah { top:20cqw; border-top:2.6cqw solid #ffb257; }\n.hb-np .hb-ah { top:-26.4cqw; border-bottom:2.6cqw solid #63d3cc; }\n.hb-lift { position:absolute; left:0; top:0; width:0; height:0; transform-origin:0 0; will-change:transform; }\n.hb-ball { position:absolute; width:3.6cqw; height:3.6cqw; margin:-1.8cqw 0 0 -1.8cqw; border-radius:50%; box-sizing:border-box; }\n.hb-cg .hb-ball { border:.6cqw solid #ffb257; background:conic-gradient(#ffb257 0 25%, #2a2723 0 50%, #ffb257 0 75%, #2a2723 0); }\n.hb-np .hb-ball { border:.8cqw solid #63d3cc; background:rgba(42,39,35,.7); }\n.hb-bar { position:absolute; top:58%; width:1cqw; height:1.2cqw; margin-top:-.6cqw; transform-origin:0 50%; will-change:transform, opacity; }\n/* tip lines on a top view: where the good (green) and the bad (red) wingtips sit */\n.hb-tipmk { position:absolute; width:max(2px, .5cqw); margin-left:min(-1px, -.25cqw); border-radius:2px; }\n.hb-tipmk.good { background:#93c25b; } .hb-tipmk.bad { background:#ea6a4a; }\n/* the inset: the plane seen from above, small, in the corner of a side-view step (shows what the side view cannot) */\n.hb-inset { position:absolute; left:2.5cqw; top:4cqh; width:min(21cqw, 38cqh); padding:min(1.2cqw, 2cqh); border-radius:10px; background:rgba(244,239,230,.07); border:1px solid rgba(244,239,230,.16); }\n.hb-inset-pl { position:relative; container-type:inline-size; }\n.hb-inset img { width:100%; display:block; } .hb-inset img.hb-tp { position:absolute; left:0; top:0; }\n/* the FAIL stamp: a big red X and two or three words, at the top of the sky (above the plane) */\n.hb-x { position:absolute; left:0; right:0; top:4cqh; display:flex; justify-content:center; opacity:0; will-change:opacity; pointer-events:none; }\n.hb-x.l { justify-content:flex-start; padding-left:5cqw; } .hb-x.l .hb-x-in { transform-origin:0 50%; } .hb-x.r { justify-content:flex-end; padding-right:5cqw; }\n.hb-x-in { display:flex; align-items:center; gap:min(2.4cqh, 1.6cqw); will-change:transform; }\n.hb-x svg { width:min(22cqh, 15cqw); height:min(22cqh, 15cqw); flex:none; }\n.hb-x b { display:block; font-size:min(12cqh, 8cqw); line-height:1; font-weight:800; letter-spacing:.06em; color:#ea6a4a; } .hb-x.ok b { color:#93c25b; }\n.hb-x span { display:block; font-size:min(5.4cqh, 4.4cqw); line-height:1.15; font-weight:600; color:#f4efe6; margin-top:min(1.2cqh, .8cqw); white-space:nowrap; }\n/* the crash: the scene shaken */\n.hb-shake { position:absolute; inset:0; will-change:transform; }\n.hb-rwy .hb-hedge { position:absolute; left:116cqw; width:24cqw; top:-14cqw; height:14.6cqw; border-radius:7cqw 9cqw 1cqw 1cqw; background:#3f4a2a; box-shadow:inset 0 2cqw 0 #4c5933; }\n/* gust: wind streaks that sweep behind the plane */\n.hb-gust { position:absolute; width:20cqw; margin-left:-10cqw; opacity:0; will-change:opacity; }\n.hb-gust svg { display:block; width:100%; overflow:visible; will-change:transform; }\n/* runway: side view, scrolls under the plane; the end lights sit at 210 cqw */\n.hb-rwy { position:absolute; left:-800cqw; width:1000cqw; top:96.6%; height:1.6cqw; will-change:transform; }\n.hb-rwy .tar { position:absolute; left:210cqw; right:0; top:0; height:1.6cqw; background:#6b665d; }\n.hb-rwy .cl { position:absolute; left:210cqw; right:0; top:.5cqw; height:.5cqw; background:repeating-linear-gradient(90deg, rgba(244,239,230,.75) 0 8cqw, transparent 8cqw 20cqw); }\n.hb-rwy .grass { position:absolute; left:-900cqw; width:2900cqw; top:0; height:1.6cqw; background:#5d6b3c; }\n.hb-rwy .lt { position:absolute; top:-2.2cqw; width:.5cqw; height:2.2cqw; background:#ddd5c4; }\n.hb-rwy .lt::after { content:''; position:absolute; left:-.5cqw; top:-1cqw; width:1.5cqw; height:1.2cqw; border-radius:50%; background:#f4efe6; }\n.hb-rwy .lt.end::after { background:#ff4a2e; box-shadow:0 0 1.5cqw #ff4a2e; }\n/* the foot: step tag, the pilot's hand, the verdict - always below the sky */\n.hb-foot { flex:none; height:70px; display:flex; flex-direction:column; align-items:center; gap:8px; padding-top:8px; }\n.hb-tag { font-size:12px; font-weight:600; letter-spacing:.14em; text-transform:uppercase; color:#a59d8f; }\n.hb-row { display:flex; align-items:center; justify-content:center; gap:20px; max-width:100%; }\n.hb-hand { text-align:center; font-size:15px; line-height:1.25; color:#f0b36a; }\n.hb-hand svg { width:58px; height:58px; display:block; margin:0 auto 3px; overflow:visible; }\n.hb-hand .sk { transform-origin:32px 54px; transform-box:view-box; will-change:transform; }\n.hb-hand .arr { opacity:0; }\n.hb-hand .knob { will-change:transform; }\n.hb-lab { display:grid; } .hb-lab span { grid-area:1/1; opacity:0; will-change:opacity; }\n.hb-verdict { width:min(760px, calc(100vw - 96px)); text-align:center; opacity:0; will-change:opacity; }\n.hb-verdict b { display:block; font-size:26px; font-weight:700; line-height:1.15; }\n.hb-verdict span { display:block; font-size:15px; color:#b3ab9d; margin-top:3px; }\n.hb-verdict .regen { font-size:11px; color:#e0573a; letter-spacing:.04em; }\n@media (max-width:700px) {\n  .hb { padding:20px 16px 112px; gap:10px; }\n  .hb-inset { width:min(28cqw, 30cqh); left:2cqw; } .hb-eyebrow { font-size:11.5px; } .hb-sec h2 { font-size:25px; margin-top:6px; } .hb-sec span { font-size:13.5px; margin-top:5px; }\n  .hb-hands { width:96px; padding-top:2px; }\n  .hb-legend { font-size:12px; gap:3px 8px; flex-direction:column; align-items:flex-start; } .hb-legend .li { align-items:baseline; gap:6px; } .hb-legend .li b { flex:none; } .hb-legend i { width:12px; height:12px; } .hb-legend i.bar { width:18px; height:6px; }\n  .hb-fly { --w:min(88cqw, 110cqh); } .hb-ground .hb-fly { --w:min(88cqw, 70cqh); } .hb-sc-plan .hb-fly { --w:min(86cqw, 128cqh); } .hb-sc-glide .hb-fly { --w:min(26cqw, 30cqh); } .hb-mk { font-size:10.5px; }\n  .hb-foot { height:66px; gap:6px; } .hb-tag { font-size:10.5px; }\n  .hb-hand { font-size:12px; } .hb-hand svg { width:40px; height:40px; }\n  .hb-row { gap:12px; } .hb-verdict { width:calc(100vw - 32px); } .hb-verdict b { font-size:18px; } .hb-verdict span { font-size:12.5px; }\n  .hb-verdict .regen { display:none; }\n}\n\n.hb-tipmk.h { height:max(2px, .5cqw); margin-left:0; margin-top:min(-1px, -.25cqw); }\n.hb-rwy .thr { position:absolute; left:984cqw; width:14cqw; top:0; height:1.6cqw; background:repeating-linear-gradient(90deg, #eee8dc 0 1.4cqw, transparent 1.4cqw 2.6cqw); }\n.hb-earth { position:absolute; left:-3%; right:-3%; bottom:0; height:12cqh; z-index:1; background:linear-gradient(#5d6b3c 0 1cqh, #34362a 1cqh); }\n.hb-x { z-index:3; }\n.hb-sky.earth { overflow:hidden; }\n.hb-sky.earth .hb-fly { top:calc(88cqh - var(--w) * 0.50); }\n\n.hb-sc-race .hb-fly, .hb-sc-race .hb-earth { --w:min(30cqw, 62cqh); }\n.hb-ghost { opacity:.42; }\n.hb-pylon { position:absolute; bottom:100%; width:max(3px, .5cqw); height:calc(var(--w) * .5); margin-left:max(-1.5px, -.25cqw); background:#e9e2d4; border-radius:2px; }\n.hb-pylon b { position:absolute; left:100%; top:0; width:calc(var(--w) * .09); height:calc(var(--w) * .06); background:repeating-conic-gradient(#f4efe6 0 25%, #2b2722 0 50%) 0 0 / calc(var(--w) * .03) calc(var(--w) * .03); }\n@media (max-width:700px) { .hb-sc-race .hb-fly, .hb-sc-race .hb-earth { --w:min(46cqw, 34cqh); } }\n\n/* the front view: a roll (the pitch channel turns the picture in its plane), the plane placed on the ground line in plane widths */\n.hb-pitch img.hb-fade { position:absolute; left:0; top:0; opacity:0; will-change:opacity; }\n.hb-sc-front .hb-fly { --w:min(46cqw, 100cqh); }\n.hb-sc-front .hb-sky.earth .hb-fly { top:calc(88cqh - var(--w) * 0.60); }\n.hb-sc-frontplan .hb-fly { --w:min(60cqw, 190cqh); top:calc(50cqh - var(--w) * 0.126); }\n@media (max-width:700px) { .hb-sc-front .hb-fly { --w:min(90cqw, 100cqh); } .hb-sc-frontplan .hb-fly { --w:min(80cqw, 190cqh); } }\n\n/* the crosswind scene: seen from above, the camera on the plane; the field, the runway (its threshold at its bottom end, coming\n   down the screen), wind streaks blowing across, the plane's shadow closing in until the wheels touch */\n.hb-sc-xwind .hb-sky { overflow:hidden; }\n.hb-sc-xwind .hb-fly, .hb-sc-xwind .hb-xrwy { --w:min(20cqw, 34cqh); }\n.hb-sc-xwind .hb-fly { top:calc(64cqh - var(--w) * 0.181); }\n.hb-field { position:absolute; inset:0; background:#4a5531; -webkit-mask-image:linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent); mask-image:linear-gradient(90deg, transparent, #000 10%, #000 90%, transparent); }\n.hb-xrwy { position:absolute; left:50%; width:calc(var(--w) * 1.8); margin-left:calc(var(--w) * -0.9); top:calc(64cqh - var(--w) * 38.3); height:calc(var(--w) * 30); background:#6b665d linear-gradient(90deg, transparent calc(50% - var(--w) * 0.012), rgba(244,239,230,.8) 0 calc(50% + var(--w) * 0.012), transparent 0) center / 100% calc(var(--w) * 0.9) repeat-y; will-change:transform; }\n.hb-xrwy::before { content:''; position:absolute; inset:0; background:repeating-linear-gradient(transparent 0 calc(var(--w) * 0.45), #6b665d 0 calc(var(--w) * 0.9)); }\n.hb-xrwy .thr { position:absolute; left:6%; right:6%; bottom:calc(var(--w) * 0.1); height:calc(var(--w) * 0.5); background:repeating-linear-gradient(90deg, #eee8dc 0 calc(var(--w) * 0.06), transparent 0 calc(var(--w) * 0.14)); }\n.hb-wind { position:absolute; inset:0; will-change:transform; }\n.hb-wind i { position:absolute; width:300cqw; height:max(2px, .3cqh); background:repeating-linear-gradient(90deg, rgba(244,239,230,.32) 0 5cqw, transparent 0 22cqw); }\n.hb-pitch img.hb-shadow { position:absolute; left:0; top:0; filter:brightness(0); opacity:.35; will-change:transform; }\n.hb-pitch img.hb-fin, .hb-inset img.hb-fin { position:absolute; left:0; top:0; will-change:transform; }\n@media (max-width:700px) { .hb-sc-xwind .hb-fly, .hb-sc-xwind .hb-xrwy { --w:min(40cqw, 26cqh); } }\n\n/* the race's ground: bushes of two sizes on the ground line, riding with the pylon, so the ground is seen to move */\n.hb-gmk { position:absolute; bottom:100%; left:calc(50% - var(--w) * 15); width:calc(var(--w) * 30); height:calc(var(--w) * .07); will-change:transform;\n  background:radial-gradient(ellipse 50% 100% at 50% 100%, #3f4a2a 0 96%, transparent 100%) 0 100% / calc(var(--w) * .16) calc(var(--w) * .07) repeat-x,\n             radial-gradient(ellipse 50% 100% at 50% 100%, #4c5933 0 96%, transparent 100%) calc(var(--w) * .3) 100% / calc(var(--w) * .1) calc(var(--w) * .045) repeat-x;\n  -webkit-mask-image:repeating-linear-gradient(90deg, #000 0 calc(var(--w) * .16), transparent 0 calc(var(--w) * .55), #000 0 calc(var(--w) * .66), transparent 0 calc(var(--w) * 1.27));\n  mask-image:repeating-linear-gradient(90deg, #000 0 calc(var(--w) * .16), transparent 0 calc(var(--w) * .55), #000 0 calc(var(--w) * .66), transparent 0 calc(var(--w) * 1.27)); }\n\n.hb-pitch img.hb-shadow + img { position:relative; }   /* the plane above its own shadow */\n.hb-crop { position:relative; overflow:hidden; }\n.hb-crop > div > img:first-child { position:relative; }\n.hb-inset { z-index:2; }\n/* the oil gauge: top right of the sky (page 04) */\n.hb-gauge { position:absolute; right:3cqw; top:4cqh; width:min(19cqw, 34cqh); z-index:2; padding:min(1cqw, 1.6cqh); border-radius:10px; background:rgba(244,239,230,.07); border:1px solid rgba(244,239,230,.16); }\n.hb-gauge svg { display:block; width:100%; overflow:visible; }\n.hb-gauge .nd { transform-box:view-box; transform-origin:50px 50px; will-change:transform; }\n.hb-gauge.l { right:auto; left:2.5cqw; }\n/* under the inset (a square inset picture): the same column, the same width */\n.hb-gauge.u { right:auto; left:2.5cqw; width:min(21cqw, 38cqh); top:calc(4cqh + min(21cqw, 38cqh) + 2cqh); }\n@media (max-width:700px) { .hb-gauge { width:min(26cqw, 30cqh); right:2cqw; } .hb-gauge.l { left:2cqw; }\n  .hb-gauge.u { left:2cqw; width:min(28cqw, 30cqh); top:calc(4cqh + min(28cqw, 30cqh) + 1.5cqh); } }\n/* a close-up of the nose from ahead, cross-faded in the garage step (page 04) */\n.hb-sc-face .hb-fly { --w:min(42cqw, 74cqh); top:calc(50cqh - var(--w) * 0.5); }\n@media (max-width:700px) { .hb-sc-face .hb-fly { --w:min(76cqw, 60cqh); } }\n.hb-dot { position:absolute; width:4.6cqw; height:4.6cqw; margin:-2.3cqw 0 0 -2.3cqw; box-shadow:0 0 0 .45cqw #2a2723; border-radius:50%; box-sizing:border-box; border:.6cqw solid #ffb257; background:conic-gradient(#ffb257 0 25%, #2a2723 0 50%, #ffb257 0 75%, #2a2723 0); will-change:transform; z-index:1; }\n.hb-pitch img.hb-fl { position:absolute; left:0; top:0; will-change:transform; }\n/* the gauge under a wide inset (the fiche's nose cut, 700 x 440) */\n.hb-gauge.uw { right:auto; left:2.5cqw; width:min(21cqw, 38cqh); top:calc(4cqh + min(21cqw, 38cqh) * 0.66 + 2cqh); }\n/* the fiche's nose cut, big, in the garage step (page 04B) */\n.hb-sc-cut .hb-fly { --w:min(66cqw, 140cqh); top:calc(50cqh - var(--w) * 0.3143); }\n@media (max-width:700px) { .hb-gauge.uw { left:2cqw; width:min(28cqw, 30cqh); top:calc(4cqh + min(28cqw, 30cqh) * 0.66 + 1.5cqh); }\n  .hb-sc-cut .hb-fly { --w:min(94cqw, 100cqh); } }\n/* a big plane in a small picture (the Cessna): the ground scenes a size up on the desktop */\n.hb-ground.hb-wide .hb-fly { --w:min(50cqw, 115cqh); }\n@media (max-width:700px) { .hb-ground.hb-wide .hb-fly { --w:min(94cqw, 70cqh); } }\n/* series 2, the body's sections: the layers stacked, the tints through the body mask, the labels on leader lines under the plane */\n.hb-sc-body .hb-fly { --w:min(92cqw, 176cqh); top:calc(44cqh - var(--w) * 0.25); }\n@media (max-width:700px) { .hb-sc-body .hb-fly { --w:min(96cqw, 168cqh); } }\n.hb-zly { position:relative; will-change:opacity; }\n.hb-zly ~ .hb-zly { position:absolute; left:0; top:0; width:100%; }\n.hb-zly img { width:100%; display:block; }\n.hb-zt { position:absolute; inset:0; opacity:0; will-change:opacity; }\n.hb-zt::after { content:''; }\n.hb-zly .hb-zt { background-blend-mode:normal; }\n.hb-pitch .hb-zt { filter:none; }\n.hb-zlab { position:absolute; width:0; bottom:calc(-1 * (2.4cqw + var(--row) * 5.2cqw)); opacity:0; will-change:opacity; }\n.hb-zlab i { position:absolute; left:-1px; top:0; bottom:0; width:2px; background:currentColor; opacity:.8; }\n.hb-zlab i::before { content:''; position:absolute; left:-3px; top:-4px; width:8px; height:8px; border-radius:50%; background:currentColor; }\n.hb-zlab b { position:absolute; top:100%; left:0; transform:translateX(-50%); padding-top:.5cqw; white-space:nowrap; font-weight:650; font-size:clamp(10px, 2.15cqw, 17px); letter-spacing:.01em; }\n.hb-legend i.sw { width:12px; height:12px; border-radius:3px; }\n/* a section beside its side view (07B, 07C): side by side; stacked on a phone */\n.hb-sc-sect .hb-fly { --w:min(94cqw, 270cqh); top:50%; transform:translateY(-50%); }\n.hb-secw { display:flex; align-items:center; gap:2%; }\n.hb-secA { width:36%; flex:none; } .hb-secA svg { width:100%; display:block; overflow:visible; }\n.hb-secB { position:relative; flex:1; container-type:inline-size; }\n.hb-secA .hb-sl { opacity:0; will-change:opacity; }\n.hb-secA text { font:600 26px 'IBM Plex Sans', system-ui, sans-serif; fill:#d9d2c4; }\n.hb-secA .hi text { fill:#f3c969; }\n.hb-cut { position:absolute; top:4%; bottom:4%; width:0; border-left:2px dashed #f3c969; opacity:.9; }\n.hb-snote { position:absolute; width:0; height:0; opacity:0; will-change:opacity; color:#f3c969; }\n.hb-snote i { position:absolute; left:-1px; bottom:0; width:2px; height:calc(var(--h, 13cqw)); background:currentColor; }\n.hb-snote i::after { content:''; position:absolute; left:-3px; bottom:-4px; width:8px; height:8px; border-radius:50%; background:currentColor; }\n.hb-snote b { position:absolute; left:0; bottom:calc(var(--h, 13cqw) + 2px); transform:translateX(-50%); white-space:nowrap; font-size:clamp(11px, 2.3cqw, 17px); font-weight:650; }\n@media (max-width:700px) {\n  .hb-sc-sect .hb-fly { --w:min(96cqw, 100cqh); }\n  .hb-secw { flex-direction:column; gap:1.5cqw; } .hb-secA { width:100%; } .hb-secB { width:100%; flex:none; } }\n.hb-legend i.dash { width:18px; height:0; border-radius:0; background:none !important; border-top:2.5px dashed currentColor; }\n.hb-legend i.arr { width:18px; height:2.5px; border-radius:0; position:relative; }\n.hb-legend i.arr::after { content:''; position:absolute; right:-2px; top:-4px; border-left:7px solid currentColor; border-top:5px solid transparent; border-bottom:5px solid transparent; }\n.hb-snote.dn i { bottom:auto; top:0; } .hb-snote.dn i::after { bottom:auto; top:-4px; }\n.hb-snote.dn b { bottom:auto; top:calc(var(--h, 13cqw) + 3px); }\n.hb-snote.dn { --h:8cqw; }\n/* series 3, the fin: one part's renders cross-faded (planes.x.lay), the body fading out to the left; notes may point sideways */\n.hb-sc-tail .hb-fly { --w:min(52cqw, 98cqh); top:50%; transform:translateY(-50%); }\n.hb-sc-tailp .hb-fly { --w:min(48cqw, 83cqh); top:50%; transform:translateY(-50%); }\n.hb-layw { position:relative; }\n.hb-layw .hb-zly img { -webkit-mask-image:linear-gradient(90deg, transparent, #000 24%); mask-image:linear-gradient(90deg, transparent, #000 24%); }\n.hb-snote.r i, .hb-snote.l i { bottom:auto; top:-1px; height:2px; width:var(--h, 8cqw); }\n.hb-snote.r i { left:0; } .hb-snote.l i { left:auto; right:0; }\n.hb-snote.r i::after { bottom:auto; top:-3px; left:-4px; } .hb-snote.l i::after { bottom:auto; top:-3px; left:auto; right:-4px; }\n.hb-snote.r b, .hb-snote.l b { bottom:auto; top:0; transform:translateY(-50%); }\n.hb-snote.r b { left:calc(var(--h, 8cqw) + 5px); } .hb-snote.l b { left:auto; right:calc(var(--h, 8cqw) + 5px); }\n@media (max-width:700px) { .hb-sc-tail .hb-fly { --w:min(80cqw, 98cqh); } .hb-sc-tailp .hb-fly { --w:min(78cqw, 83cqh); } }\n/* series 4, piloting (page.theme 'pilot'): its own accent - the sky's blue for the eyebrow, a badge, the hand icons */\n.hb-pilot .hb-eyebrow { color:#9fd2f5; }\n.hb-badge { display:inline-block; font-style:normal; font-size:10.5px; letter-spacing:.16em; padding:2px 7px 1px; margin-right:10px; border-radius:3px; background:#9fd2f5; color:#1d2a33; vertical-align:1px; }\n.hb-pilot .hb-hand svg [fill=\"#f0b36a\"] { fill:#9fd2f5; } .hb-pilot .hb-hand svg [stroke=\"#f0b36a\"] { stroke:#9fd2f5; }\n.hb-arc { position:absolute; width:50%; opacity:0; will-change:opacity; overflow:visible; }\n/* a short field (the glide scene a size down): the plane smaller, a hedge at each end (glide.far: the far one stands left of the field) */\n.hb-sc-glide.hb-small .hb-fly { --w:min(11cqw, 22cqh); }\n.hb-small .hb-gl-hedge { width:3cqw; height:2.6cqw; top:-2.6cqw; box-shadow:1.4cqw .3cqw 0 -.3cqw #3f4a2a; }\n.hb-small .hb-gl-hedge.far { transform:translateX(-100%); }\n@media (max-width:700px) { .hb-sc-glide.hb-small .hb-fly { --w:min(17cqw, 20cqh); } .hb-small .hb-gl-hedge { width:5cqw; height:4.4cqw; top:-4.4cqw; } }\n/* the lake (step.water): the strip becomes water up to a grassy bank at its end; the plane is cut at the surface (step.dig) */\n.hb-rwy .wat, .hb-rwy .bank { display:none; }\n.hb-rwy.water .tar, .hb-rwy.water .cl, .hb-rwy.water .lt, .hb-rwy.water .thr { display:none; }\n.hb-rwy.water .grass { width:1110cqw; }\n.hb-rwy.water .wat { display:block; position:absolute; left:210cqw; width:1800cqw; top:0; height:10cqw; background:linear-gradient(180deg, #5d7f94 0, #3f5b6c 1.2cqw, rgba(42,60,72,0) 10cqw); }\n.hb-rwy.water .wat::before { content:''; position:absolute; left:0; right:0; top:0; height:.5cqw; background:repeating-linear-gradient(90deg, rgba(232,240,244,.55) 0 5cqw, transparent 5cqw 13cqw); }\n.hb-rwy.water .bank { display:block; position:absolute; left:150cqw; width:62cqw; top:-5cqw; height:5cqw; background:#5d6b3c; border-radius:0 6cqw 0 0; box-shadow:inset 0 1.2cqw 0 #6a7a45; }\n\n/* ==== IN THE GAME (BUILDERS-HANDBOOK-1, 2026-12-16): the handbook on the loading screen - #bootHb, filled by\n   handbook/boot_hb.js. Everything above is the page kit, every class .hb-*; below, the game's own rules. ==== */\n/* HANDBOOK-6 (20 Dec, A0: index.html nearly full): this sheet rides in handbook.\u003ch8>.js, put into the page by the file\n   before a chapter is drawn (never a chapter unstyled); index.html keeps handbook_page.css alone: the 'show lessons' /\n   'hide lessons' button, the one thing on screen before the file arrives. dev.html links both. */\n#bootHb { position:absolute; inset:0; pointer-events:none; }\n#bootHb[hidden] { display:none; }\n#bootHb .bootHbPage { position:absolute; inset:0; }\n/* the loading picture stays, the same one, and dims as the chapter fades in over it (boot_hb.js pictureFirst) */\n#bootHb::before { content:''; position:absolute; inset:0; background:linear-gradient(180deg, rgba(20,18,16,.80) 0%, rgba(18,16,14,.84) 60%, rgba(14,12,10,.90) 100%); animation:hbFade 1.4s ease both; }\n#bootHb .bootHbPage.hbIn { animation:hbFade 1s ease .5s both; }\n#bootHb .bootHbPage.hbSwap { animation:hbFade .25s ease both; }\n#boot.hbOn #bootShots figcaption { display:none; }\n#bootHbPick { animation:hbFade 1s ease .5s both; }\n@keyframes hbFade { from { opacity:0; } to { opacity:1; } }\n/* THE PROGRESS: the brand, the step, the one global bar and its per cent, and UNDER them what is being done right now\n   (the user, 19 Dec: \"they hide some detail feedback on the loading, and I think they shouldn't; wait is shorter when we\n   get frequent status updates\"): the step's words, the assets' ticker, the shaders' count. Still one bar (16 Dec) */\n#boot.hbLine :is(#bootCard, #bootShaderHead, #bootShaderText, #bootShaderBar) { display:none !important; }\n#boot.hbLine :is(#bootWhy, #bootTick, #bootShader) { flex-basis:100%; min-height:0; margin:0; padding:0; border:0; background:none; max-width:none; }\n#boot.hbLine :is(#bootWhy, #bootTick):empty { display:none; }\n#boot.hbLine #bootShaderN { font-size:12px; line-height:1.45; margin:0; color:#c0b8ac; }\n#boot.hbLine #bootPanel { flex-direction:row; flex-wrap:wrap; align-items:center; gap:6px 14px; }\n#boot.hbLine #bootPhase { min-height:0; }\n#boot.hbLine #bootBar { width:180px; }\n#boot.hbLine #bootMusic { margin-top:0; }\n#boot.hbLine #bootPanel > :is(#bootNote, #bootRoute) { flex-basis:100%; }\n/* the picker: the chapter before / after, bottom right, a finger's size */\n#bootHbPick { position:absolute; right:32px; bottom:22px; pointer-events:auto; display:flex; align-items:center; gap:10px;\n  font:500 12px/1 'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif; letter-spacing:.04em; color:#c0b8ac; white-space:nowrap; }\n#bootHbPick button { width:36px; height:36px; padding:0 0 3px; border-radius:18px; cursor:pointer; touch-action:manipulation;\n  font:400 22px/1 'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif; color:#f4efe6; background:rgba(255,255,255,.06);\n  border:1px solid rgba(255,255,255,.18); -webkit-tap-highlight-color:transparent; }\n#bootHbPick button:active { background:rgba(255,255,255,.18); }\n#bootHbPick .hbN { color:#8f887b; margin-left:4px; }\n/* the first boot's setup screen holds the top left (desktop): the chapter takes the rest of the screen */\nhtml:not(.phone) #boot.hbOn:has(#bootSetup:not([hidden])) #bootHb .bootHbPage { left:396px; }\n/* the roll-out's route sits under the bar (desktop): the legend keeps above it */\nhtml:not(.phone) #boot.hbOn:has(#bootRoute:not([hidden])) #bootHb .hb { padding-bottom:max(150px, calc(var(--hbPanelH, 0px) + 16px)); }\n/* WS-775: the progress panel's measured height (boot_hb.js --hbPanelH) - the legend never falls on its lines when it grows */\nhtml:not(.phone) #boot.hbOn #bootHb .hb { padding-bottom:max(112px, calc(var(--hbPanelH, 0px) + 16px)); }\n@media (max-width:900px) {\n  #bootHbPick { right:16px; bottom:12px; gap:6px; }\n  #bootHbPick .hbTopic { display:none; }\n  #boot.hbLine #bootPanel { width:calc(100% - 32px - 168px); }\n  #boot.hbLine #bootBar { flex:1; min-width:60px; }\n}\n/* a phone held sideways (phone.css WS-097: the panel is a column on the side away from the aeroplane): the chapter in\n   a short wide screen - the furniture smaller, the picker on the panel's other side */\n@media (orientation:landscape) and (max-height:520px) {\n  #bootHb .hb { padding:10px 20px 62px; gap:6px; }\n  #bootHb .hb h1, #bootHb .hb-sec h2 { font-size:22px; margin-top:4px; }\n  #bootHb .hb-eyebrow { font-size:10px; letter-spacing:.16em; }\n  #bootHb .hb-legend { font-size:11px; gap:2px 16px; }\n  #bootHb :is(.hb-snote, .hb-zlab) b { font-size:10px; }\n  #bootHb .hb-snote.z1-le:not(.l):not(.r):not(.dn) b { transform:translateX(-80%); }   /* 08C: the longer leading edge's label clears the fin */\n  #bootHb .hb-foot { height:40px; gap:2px; padding-top:2px; }\n  #boot.hbLine #bootPanel { width:min(340px, 42%); }\n  html.phone #boot[data-fside=\"r\"] #bootHbPick { right:auto; left:calc(16px + env(safe-area-inset-left)); }\n}\n/* a phone, either way up (19 Dec): with a chapter on, the brand and the build's number leave - they pushed the panel up\n   into the legend - the bar takes the panel's width, and the bug pill waits (it stood on the bar) */\n@media (max-width:900px), (orientation:landscape) and (max-height:520px) {\n  #boot.hbOn :is(#bootBrand, #bootBuild) { display:none; }\n  #boot.hbLine #bootMeter { flex:1 1 100%; min-width:0; }\n  body:has(#boot.hbOn) #bugPill { visibility:hidden; }\n}\n";
  (d.head || d.documentElement).appendChild(s); } catch (e) {} })();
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

/* Builder's handbook 01 - Balance.  Two chapters, each a stand-alone loop: good -> change to bad -> bad -> change back to
   good, with a SUCCESS and a FAIL stamp at the moment it works or fails. Principles only: no numbers on screen.
   Measured (genAidBalance on the official Cub, builds/cub_2026-09-20_corrected.json, wing station spec.wings[0].xLE, + aft;
   cBar 1.70 m):
     as built:            CG 0.664 m, NP 0.965 m, margin 17.7 %   (the game's band: comfortable 5 to 40 %)
     wing 0.8 m forward:  CG 0.487 m, NP 0.244 m, margin -14.3 %  (unstable: the neutral point ahead of the weight)
     wing 0.9 m back:     CG 0.842 m, NP 1.619 m, margin 45.7 %   (past the game's 40 % nose-heavy line)
   NOT MODELLED by the game's aids: the elevator running out of authority at a forward balance (it only warns). The
   nose-heavy take-off that cannot raise its nose is the handbook's picture (FAA PHAK, weight and balance: a forward centre
   of gravity needs more elevator to rotate and to flare), not a simulated outcome; the hedge crash is its picture too.
   Pictures: the Cub without its wing, and its wing with the struts, from one plane_shot profile (the wing slides). */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const AS_BUILT = { cg: 0.664, np: 0.965 }, FWD = { cg: 0.487, np: 0.244 }, HEAVY = { cg: 0.842, np: 1.619 };
const GREEN = '#8dbb55', RED = '#e0573a', AMBER = '#e6a13a';
const roll = [[0, 0], [0.5, 0], [2.1, 30], [3.6, 110], [5.1, 240], [6.6, 400], [9.05, 680], [12.4, 1062]];
const rollBad = [[0, 0], [0.5, 0], [2.1, 30], [3.6, 110], [5.1, 240], [6.6, 400], [8.1, 580], [8.75, 660], [8.9, 664]];
// the nose-over: pitch about the main wheels, and the offset (cqw of the plane box) that keeps the lowest point of the nose on
// the ground past -24 deg (measured on cub_side.webp's outline: [deg, dx, dy]); tips over to -63, settles at -60
const NOSE_TAB = [[0, 0.0, 0.0], [-1, 0.0, 0.0], [-2, 0.0, 0.0], [-3, 0.0, 0.0], [-4, 0.0, 0.0], [-5, 0.0, 0.0], [-6, 0.0, 0.0], [-7, 0.0, 0.0], [-8, 0.0, 0.0], [-9, 0.0, 0.0], [-10, 0.0, 0.0], [-11, 0.0, 0.0], [-12, 0.0, 0.0], [-13, 0.0, 0.0], [-14, 0.0, 0.0], [-15, 0.0, 0.0], [-16, 0.0, 0.0], [-17, 0.0, 0.0], [-18, 0.0, 0.0], [-19, 0.0, 0.0], [-20, 0.0, 0.0], [-21, 0.0, 0.0], [-22, 0.0, 0.0], [-23, 0.0, 0.0], [-24, 0.0, -0.14], [-25, -0.01, -0.51], [-26, -0.02, -0.88], [-27, -0.04, -1.25], [-28, -0.06, -1.61], [-29, -0.09, -1.98], [-30, -0.13, -2.35], [-31, -0.17, -2.71], [-32, -0.23, -3.08], [-33, -0.28, -3.44], [-34, -0.35, -3.8], [-35, -0.41, -4.16], [-36, -0.49, -4.52], [-37, -0.57, -4.88], [-38, -0.66, -5.24], [-39, -0.76, -5.59], [-40, -0.86, -5.95], [-41, -0.96, -6.3], [-42, -1.08, -6.65], [-43, -1.19, -7.0], [-44, -1.32, -7.34], [-45, -1.45, -7.69], [-46, -1.59, -8.03], [-47, -1.73, -8.37], [-48, -1.88, -8.7], [-49, -2.04, -9.04], [-50, -2.2, -9.37], [-51, -2.36, -9.7], [-52, -2.53, -10.02], [-53, -2.71, -10.34], [-54, -2.9, -10.66], [-55, -3.08, -10.98], [-56, -3.28, -11.29], [-57, -3.48, -11.6], [-58, -3.68, -11.9], [-59, -3.89, -12.21], [-60, -4.11, -12.5], [-61, -4.33, -12.8], [-62, -4.56, -13.09], [-63, -4.79, -13.37], [-64, -5.02, -13.66], [-65, -5.26, -13.93], [-66, -5.51, -14.21], [-67, -5.76, -14.48], [-68, -6.01, -14.74], [-69, -6.27, -15.0], [-70, -6.54, -15.26], [-71, -6.81, -15.51], [-72, -7.08, -15.76], [-73, -7.36, -16.0], [-74, -7.64, -16.24], [-75, -7.92, -16.47], [-76, -8.21, -16.7], [-77, -8.51, -16.92], [-78, -8.8, -17.13], [-79, -9.1, -17.35], [-80, -9.41, -17.55]];
const noseAt = th => { const k = Math.max(0, Math.min(NOSE_TAB.length - 1, -th)), i = Math.floor(k), f = k - i, A = NOSE_TAB[i], B = NOSE_TAB[Math.min(i + 1, NOSE_TAB.length - 1)];
  return [+(A[1] + (B[1] - A[1]) * f).toFixed(2), +(A[2] + (B[2] - A[2]) * f).toFixed(2)]; };
const NOSE_OVER = (a, th0 = 0) => { const P = [], Tp = [];
  const th = t => t <= .6 ? th0 + (-63 - th0) * Math.pow(t / .6, 1.7) : t <= .78 ? -63 + 5 * Math.sin((t - .6) / .18 * Math.PI / 2) : -58 - 2 * Math.sin(Math.min(1, (t - .78) / .2) * Math.PI / 2);
  for (let t = 0; t <= 1.0001; t += .05) { const v = +th(t).toFixed(2); P.push([+(a + t).toFixed(3), v]); Tp.push([+(a + t).toFixed(3), noseAt(v)]); }
  return { pitch: P, tip: [[0, [0, 0]], ...Tp] }; };
const TO_CRASH = NOSE_OVER(8.75, -9);
// the garage steps: the wing slides, the posts follow, the margin bar changes colour
const MOVE = (from, to, A, B, cA, cB, name) => ({ kind: 'fix', dur: 6, scene: 'garage', plane: 'cub', wing: from, ...A,
  barColors: [cA, cB], verdictAt: 3.6, name, mark: to < from ? '←' : '→', hand: { icon: 'slider' },
  keys: { pitch: [[0, 0]], slider: [[0, from], [1.0, from], [3.4, to]], wing: [[0, from], [1.0, from], [3.4, to]],
          cg: [[0, A.cg], [1.0, A.cg], [3.4, B.cg]], np: [[0, A.np], [1.0, A.np], [3.4, B.np]], bar: [[0, 0], [1.8, 0], [3.0, 1]] } });
const PICS = { picture: { w: 1551, le: 378, xle: 0.285, ppm: 216 }, wheels: '20.6% 96.6%',
  images: { body: 'cub_side_body.webp', wing: 'cub_side_wing.webp' }, planes: { cub: { body: 'body', wing: 'wing' } } };
const LEGEND = (barColor) => [
  { icon: 'cg', key: 'centre of gravity', def: 'the centre of the weight forces' },
  { icon: 'np', key: 'neutral point', def: "where a gust's extra lift pushes" },
  { icon: 'bar', color: barColor, key: 'margin', def: 'the gap between them' } ];
const GUST_IN = [[0, [130, 0]], [1.62, [30, 0]], [2.16, [8, 0]]];
const PAGE01A = { num: '01', short: 'Balance', title: 'Weight ahead of the lift', ...PICS, legend: LEGEND(GREEN),
  steps: [
    { kind: 'good', name: 'Stable', dur: 8, scene: 'flight', plane: 'cub', ...AS_BUILT, barColor: GREEN, verdictAt: 4.6,
      gust: { at: 1.2 }, ok: { at: 4.4, pos: 'r' }, hand: { icon: 'stick' },
      keys: { fly: [...GUST_IN, [3.06, [-16, -22]], [3.96, [-45, -12]], [4.86, [-80, -14]], [5.94, [-135, -14]], [8, [-240, -14]]],
              pitch: [[0, -10], [1.8, -10], [2.25, 0], [3.06, -14], [3.96, -8.5], [4.68, -10]],
              lift: [[0, .7], [1.98, .7], [2.52, 1.35], [3.42, .9], [4.32, .7]] } },
    MOVE(0, -0.8, AS_BUILT, FWD, GREEN, RED, 'Move the wing forward'),
    { kind: 'bad', name: 'Unstable', dur: 7.6, scene: 'flight', plane: 'cub', wing: -0.8, ...FWD, barColor: RED, verdictAt: 3.7,
      gust: { at: 1.2 }, fail: { at: 3.5, pos: 'r' }, hand: { icon: 'stick' },
      keys: { fly: [...GUST_IN, [3.06, [-6, -25]], [3.96, [-14, -70]], [4.86, [-18, -135]], [5.94, [-20, -200]]],
              pitch: [[[0, -10], [1.8, -10], [2.25, -1], [3.06, 12], [3.96, 35], [4.86, 70], [5.94, 110]], 'ease-in'],
              lift: [[0, .7], [1.98, .7], [2.7, 1.35]], arrows: [[0, 1], [3.6, 1], [4.32, 0]] } },
    MOVE(-0.8, 0, FWD, AS_BUILT, RED, GREEN, 'Move the wing back') ] };
const PAGE01B = { num: '01', short: 'Balance', title: 'Weight not too far ahead', ...PICS, legend: LEGEND(GREEN),
  steps: [
    { kind: 'good', name: 'Balanced', dur: 12.4, scene: 'ground', plane: 'cub', ...AS_BUILT, barColor: GREEN, verdictAt: 9.4,
      ok: { at: 9.2, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll, stick: [[0, 0], [1, 0], [1.5, 24]],
              pitch: [[0, 0], [4.3, 0], [5.1, 2.5]], up: [[0, 0], [4.3, 0], [5.5, -15], [6.9, -32], [9.05, -58], [12.4, -76]] } },
    MOVE(0, 0.9, AS_BUILT, HEAVY, GREEN, AMBER, 'Move the wing back'),
    { kind: 'warn', name: 'Nose heavy', dur: 12.4, scene: 'ground', plane: 'cub', wing: 0.9, ...HEAVY, barColor: AMBER, verdictAt: 9.0,
      crash: { at: 8.75 }, fail: { at: 8.75, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: rollBad, fly: [[[0, [0, 0]], [7.6, [0, 0]], [8.75, [14, 0]]], 'ease-in-out'],
              stick: [[0, 0], [1, 0], [1.5, 24], [2.9, 24], [3.25, 6], [3.7, 26], [4.6, 26], [4.95, 6], [5.4, 26], [6.3, 26], [6.65, 6], [7.1, 26], [8, 26], [8.35, 6], [8.6, 26], [8.9, 26], [9.2, 0]],
              pitch: [[0, 0], [1.72, 0], [2.82, -10], [3.4, -10.3], [4.0, -7.4], [4.8, -10.5], [5.7, -7.3], [6.5, -10.5], [7.4, -7.2], [8.2, -9], ...TO_CRASH.pitch], tip: TO_CRASH.tip } },
    MOVE(0.9, 0, HEAVY, AS_BUILT, AMBER, GREEN, 'Move the wing forward') ] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE01A, { id: '01A', topic: 'build' }), Object.assign(PAGE01B, { id: '01B', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE01A, PAGE01B };
})();

/* Builder's handbook 02 - Wings.  Two chapters, each a stand-alone loop: good -> change to bad -> bad -> change back to
   good, with a SUCCESS and a FAIL stamp at the moment it works or fails. The loading screen shows a chapter for as long as
   it needs (the loop runs on) and may pick chapters at random. Principles only: no numbers on screen (they stay here, as the evidence);
   text kept to the title, the verdict names and the stamps.
   The order is reversed against page 01 on purpose: a side view cannot show a span, so the page shows the right plane,
   then the wing shortened in the garage (seen from above), then what the short wing does - the cause comes before the crash.
   Numbers: genShakedown on the official Cub (builds/cub_2026-09-20_corrected.json, spec.wings[0].span / cage.wgSpan):
     span 7 m:    take-off run 246 m, glide ratio (L/D) 6.5, stall 18.9 m/s
     span 10.7 m: take-off run 157 m, glide ratio 8.1,      stall 16.0 m/s   (as built)
   Glide distance = glide ratio x height: from 300 m, 1.95 km (7 m) and 2.43 km (10.7 m); the hedge stands at 2 km, the
   field runs from 2.05 to 2.6 km. The crashes (into the hedge past the strip, into the hedge short of the field) are the
   picture of the numbers, not a simulated outcome: the game does not grow hedges at runway ends. */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const roll = [[0, 0], [0.5, 0], [2.1, 30], [3.6, 110], [5.1, 240], [6.6, 400], [9.05, 680], [12.4, 1062]];
const rollBad = [[0, 0], [0.5, 0], [2.1, 30], [3.6, 110], [5.1, 240], [6.6, 400], [8.1, 580], [8.75, 660], [8.9, 664]];
const KM = x => 86 - 31.5 * x;             // km from where the engine stops -> cqw of the sky
const GLIDE = { ground: 86, field: [KM(2.05), KM(2.6)],
  marks: [{ x: 98, right: true, text: 'engine stops' }, { x: KM(2.05), text: 'field' }] };
// the nose-over: pitch about the main wheels, and the offset (cqw of the plane box) that keeps the lowest point of the nose on
// the ground past -24 deg (measured on cub_side.webp's outline: [deg, dx, dy]); tips over to -63, settles at -60
const NOSE_TAB = [[0, 0.0, 0.0], [-1, 0.0, 0.0], [-2, 0.0, 0.0], [-3, 0.0, 0.0], [-4, 0.0, 0.0], [-5, 0.0, 0.0], [-6, 0.0, 0.0], [-7, 0.0, 0.0], [-8, 0.0, 0.0], [-9, 0.0, 0.0], [-10, 0.0, 0.0], [-11, 0.0, 0.0], [-12, 0.0, 0.0], [-13, 0.0, 0.0], [-14, 0.0, 0.0], [-15, 0.0, 0.0], [-16, 0.0, 0.0], [-17, 0.0, 0.0], [-18, 0.0, 0.0], [-19, 0.0, 0.0], [-20, 0.0, 0.0], [-21, 0.0, 0.0], [-22, 0.0, 0.0], [-23, 0.0, 0.0], [-24, 0.0, -0.14], [-25, -0.01, -0.51], [-26, -0.02, -0.88], [-27, -0.04, -1.25], [-28, -0.06, -1.61], [-29, -0.09, -1.98], [-30, -0.13, -2.35], [-31, -0.17, -2.71], [-32, -0.23, -3.08], [-33, -0.28, -3.44], [-34, -0.35, -3.8], [-35, -0.41, -4.16], [-36, -0.49, -4.52], [-37, -0.57, -4.88], [-38, -0.66, -5.24], [-39, -0.76, -5.59], [-40, -0.86, -5.95], [-41, -0.96, -6.3], [-42, -1.08, -6.65], [-43, -1.19, -7.0], [-44, -1.32, -7.34], [-45, -1.45, -7.69], [-46, -1.59, -8.03], [-47, -1.73, -8.37], [-48, -1.88, -8.7], [-49, -2.04, -9.04], [-50, -2.2, -9.37], [-51, -2.36, -9.7], [-52, -2.53, -10.02], [-53, -2.71, -10.34], [-54, -2.9, -10.66], [-55, -3.08, -10.98], [-56, -3.28, -11.29], [-57, -3.48, -11.6], [-58, -3.68, -11.9], [-59, -3.89, -12.21], [-60, -4.11, -12.5], [-61, -4.33, -12.8], [-62, -4.56, -13.09], [-63, -4.79, -13.37], [-64, -5.02, -13.66], [-65, -5.26, -13.93], [-66, -5.51, -14.21], [-67, -5.76, -14.48], [-68, -6.01, -14.74], [-69, -6.27, -15.0], [-70, -6.54, -15.26], [-71, -6.81, -15.51], [-72, -7.08, -15.76], [-73, -7.36, -16.0], [-74, -7.64, -16.24], [-75, -7.92, -16.47], [-76, -8.21, -16.7], [-77, -8.51, -16.92], [-78, -8.8, -17.13], [-79, -9.1, -17.35], [-80, -9.41, -17.55]];
const noseAt = th => { const k = Math.max(0, Math.min(NOSE_TAB.length - 1, -th)), i = Math.floor(k), f = k - i, A = NOSE_TAB[i], B = NOSE_TAB[Math.min(i + 1, NOSE_TAB.length - 1)];
  return [+(A[1] + (B[1] - A[1]) * f).toFixed(2), +(A[2] + (B[2] - A[2]) * f).toFixed(2)]; };
const NOSE_OVER = (a, th0 = 0) => { const P = [], Tp = [];
  const th = t => t <= .6 ? th0 + (-63 - th0) * Math.pow(t / .6, 1.7) : t <= .78 ? -63 + 5 * Math.sin((t - .6) / .18 * Math.PI / 2) : -58 - 2 * Math.sin(Math.min(1, (t - .78) / .2) * Math.PI / 2);
  for (let t = 0; t <= 1.0001; t += .05) { const v = +th(t).toFixed(2); P.push([+(a + t).toFixed(3), v]); Tp.push([+(a + t).toFixed(3), noseAt(v)]); }
  return { pitch: P, tip: [[0, [0, 0]], ...Tp] }; };
const TO_CRASH = NOSE_OVER(8.75), GL_CRASH = NOSE_OVER(6.1, -2);
// the garage steps: the span slider, there and back
const SPAN = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'plan', plane: 'cubTop', span: from, verdictAt: 3.6, name, mark: to < from ? '→←' : '←→',
  hand: { icon: 'slider', ends: ['short', 'long'] },
  keys: { slider: [[0, from > to ? 0 : -1], [1.0, from > to ? 0 : -1], [3.4, from > to ? -1 : 0]], span: [[0, from], [1.0, from], [3.4, to]] } });
const SHORTEN = SPAN(10.7, 7, 'Shorten the wing'), LENGTHEN = SPAN(7, 10.7, 'Lengthen the wing');
const PICS = { picture: { w: 1551, le: 378, xle: 0.285, ppm: 216 }, wheels: '20.6% 96.6%',
  images: { side: 'cub_side.webp', top: 'cub_top.webp' },
  planes: { cub: { img: 'side' },
            cubTop: { top: { img: 'top', w: 1000, h: 647, c: 500, ppm: 93.37, semi: 5.35, root: 1.6, tip: 4.3, band: [137, 298],
                           marks: [{ span: 10.7, kind: 'good' }, { span: 7, kind: 'bad' }] } } } };
const SPAN_DEF = { icon: 'dot', color: '#e9e2d4', key: 'span', def: 'the length of the wing, tip to tip' };
const PAGE02A = { num: '02', short: 'Wings', title: 'Short strips need span', ...PICS, legend: [SPAN_DEF],
  steps: [
    { kind: 'good', name: 'Good wing', dur: 12.4, scene: 'ground', plane: 'cub', verdictAt: 9.4,
      ok: { at: 9.2, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTop', span: 10.7 },
      keys: { roll, stick: [[0, 0], [1.8, 0], [2.3, -10], [4.0, -10], [4.4, 16], [5.2, 16], [5.8, 6]],
              pitch: [[0, 0], [2.2, 0], [3.0, -10], [4.1, -10], [4.9, -6]], up: [[0, 0], [4.3, 0], [5.5, -15], [6.9, -32], [9.05, -58], [12.4, -76]] } },
    SHORTEN,
    { kind: 'bad', name: 'Short wing', dur: 12.4, scene: 'ground', plane: 'cub', verdictAt: 9.0,
      crash: { at: 8.75 }, fail: { at: 8.75, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTop', span: 7 },
      keys: { roll: rollBad, fly: [[[0, [0, 0]], [7.6, [0, 0]], [8.75, [14, 0]]], 'ease-in-out'],
              stick: [[0, 0], [2, 0], [2.5, -10], [4.2, -10], [4.6, 22], [5.3, 22], [5.7, -4], [6.2, -4], [6.6, 24], [7.3, 24], [7.6, 0], [7.9, 0], [8.2, 26], [8.8, 26], [9.1, 0]],
              pitch: [[0, 0], [2.4, 0], [3.4, -10], [4.4, -10], [5.1, -3], [5.7, -3], [6.1, -9], [6.6, -9], [7.3, -1], [7.7, -1], [8.0, -6], [8.2, -6], ...TO_CRASH.pitch], tip: TO_CRASH.tip } },
    LENGTHEN ] };
const PAGE02B = { num: '02', short: 'Wings', title: 'Good glides need span', ...PICS,
  legend: [SPAN_DEF],
  steps: [
    { kind: 'good', name: 'Good wing', dur: 10.4, scene: 'glide', plane: 'cub', glide: GLIDE, verdictAt: 6.3,
      ok: { at: 6.1, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTop', span: 10.7 },
      keys: { path: [[0, [86, 12]], [5.6, [KM(2.43) + 5, 80.5]], [6.1, [KM(2.43), 86]], [6.9, [KM(2.43) - 2.5, 86]]],
              pitch: [[0, -12], [5.5, -12], [6.1, -1], [6.9, 0]] } },
    SHORTEN,
    { kind: 'bad', name: 'Short wing', dur: 10.4, scene: 'glide', plane: 'cub', glide: GLIDE, verdictAt: 6.3,
      crash: { at: 6.1 }, fail: { at: 6.1, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTop', span: 7 },
      keys: { path: [[0, [86, 12]], [5.7, [KM(1.95) + 4, 81]], [6.1, [KM(1.95), 86]], [6.3, [KM(1.95) - 0.5, 86]]],
              pitch: [[0, -12], [5.6, -12], [6.0, -2], ...GL_CRASH.pitch], tip: GL_CRASH.tip } },
    LENGTHEN ] };


/* 02D - Long thin wings glide further. The same area, shaped long and thin or short and deep (the aspect ratio).
   Numbers (genShakedown, the handbook Cub (CLAIMS.md)): 10.7 x 1.7 m: glide ratio 8.1, take-off run 157 m, climb 2.96 m/s;
   7.5 x 2.43 m (the same area): glide ratio 6.1, take-off 148 m, climb 2.12 m/s. From 300 m: 2.43 km against 1.83 km
   (the field from 2.05 km). The crash short of the field is the picture of the numbers. */
const CHORD_DEF = { icon: 'dot', color: '#e9e2d4', key: 'chord', def: 'the depth of the wing, front to back' };
const PICS_C = { ...PICS, planes: { ...PICS.planes,
  cubTopC: { top: { ...PICS.planes.cubTop.top, chord: 1.7, marks: [{ span: 10.7, kind: 'good' }, { span: 7.5, kind: 'bad' }] } } } };
const THIN = [10.7, 1.7], STUBBY = [7.5, 2.43];
const SHAPE = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'plan', plane: 'cubTopC', span: from, verdictAt: 3.6, name, mark: to[0] < from[0] ? '→←' : '←→',
  hand: { icon: 'slider', ends: ['stubby', 'thin'] },
  keys: { slider: [[0, from[0] > to[0] ? 0 : -1], [1.0, from[0] > to[0] ? 0 : -1], [3.4, from[0] > to[0] ? -1 : 0]], span: [[0, from], [1.0, from], [3.4, to]] } });
const GL_CRASH_D = NOSE_OVER(6.0, -2);
const PAGE02D = { num: '02', short: 'Wings', title: 'Long thin wings glide further', ...PICS_C, legend: [SPAN_DEF, CHORD_DEF],
  steps: [
    { kind: 'good', name: 'Good wing', dur: 10.4, scene: 'glide', plane: 'cub', glide: GLIDE, verdictAt: 6.3,
      ok: { at: 6.1, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTopC', span: THIN },
      keys: { path: [[0, [86, 12]], [5.6, [KM(2.43) + 5, 80.5]], [6.1, [KM(2.43), 86]], [6.9, [KM(2.43) - 2.5, 86]]],
              pitch: [[0, -12], [5.5, -12], [6.1, -1], [6.9, 0]] } },
    SHAPE(THIN, STUBBY, 'Shorten and widen the wing'),
    { kind: 'bad', name: 'Stubby wing', dur: 10.4, scene: 'glide', plane: 'cub', glide: GLIDE, verdictAt: 6.2,
      crash: { at: 6.0 }, fail: { at: 6.0, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTopC', span: STUBBY },
      keys: { path: [[0, [86, 12]], [5.6, [KM(1.83) + 4, 81]], [6.0, [KM(1.83), 86]], [6.2, [KM(1.83) - 0.5, 86]]],
              pitch: [[0, -13], [5.5, -13], [5.9, -2], ...GL_CRASH_D.pitch], tip: GL_CRASH_D.tip } },
    SHAPE(STUBBY, THIN, 'Lengthen and narrow the wing') ] };


/* 02C - Fast planes need small wings. A race to a pylon against the ghost of the plane before the change.
   Numbers (genShakedown, the handbook Cub (CLAIMS.md)): 10.7 x 1.7 m: cruise 31.3 m/s, stall 16.0 m/s; 7 x 1.2 m: cruise 35.6 m/s,
   stall 21.8 m/s (and a take-off run of 333 m against 157: the price, page 02A). The race keeps the ratio of the cruise
   speeds (0.88). The pylon race is the picture of the numbers. */
const AREA_DEF = { icon: 'dot', color: '#e9e2d4', key: 'wing area', def: 'the size of the wing: its span times its chord' };
const PICS_S = { ...PICS, planes: { ...PICS.planes,
  cubTopS: { top: { ...PICS.planes.cubTop.top, chord: 1.7, marks: [{ span: 7, kind: 'good' }, { span: 10.7, kind: 'bad' }] } } } };
const SMALL = [7, 1.2], BIG = [10.7, 1.7], CGP = '29.6% 58%';
const SIZE = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'plan', plane: 'cubTopS', span: from, verdictAt: 3.6, name, mark: to[0] < from[0] ? '→←' : '←→',
  hand: { icon: 'slider', ends: ['small', 'big'] },
  keys: { slider: [[0, from[0] > to[0] ? 0 : -1], [1.0, from[0] > to[0] ? 0 : -1], [3.4, from[0] > to[0] ? -1 : 0]], span: [[0, from], [1.0, from], [3.4, to]] } });
// the camera follows the plane: the pylon comes in along the ground (plane lengths from its nose), the ghost drifts ahead or
// falls back by the speed difference (12 % of the distance flown)
const RACE_STEP = (good) => ({ kind: good ? 'good' : 'bad', name: good ? 'Good wing' : 'Big wing', dur: 8.5, scene: 'flight', earth: true, race: true,
  plane: 'cub', pivot: CGP, ghost: { plane: 'cub', pitch: -10, pivot: CGP }, verdictAt: 5.7, hand: { icon: 'stick' },
  ...(good ? { ok: { at: 5.5, pos: 'r' } } : { fail: { at: 5.5, pos: 'r' } }), inset: { plane: 'cubTopS', span: good ? SMALL : BIG },
  keys: { fly: [[0, [0, 0]]], pitch: [[0, -10]], stick: [[0, 0]],
          ghost: [[[0, [0, -70]], [0.5, [0, -70]], [5.5, [good ? 34 : -34, -70]], [8.5, [good ? 54 : -54, -70]]], 'linear'],
          pylon: [[[0, good ? -2.8 : -3.14], [0.5, good ? -2.8 : -3.14], [5.5, good ? 0 : -0.34], [8.5, good ? 1.68 : 1.34]], 'linear'] } });
const PAGE02C = { num: '02', short: 'Wings', title: 'Fast planes need small wings', ...PICS_S, legend: [AREA_DEF],
  steps: [RACE_STEP(true), SIZE(SMALL, BIG, 'Grow the wing'), RACE_STEP(false), SIZE(BIG, SMALL, 'Shrink the wing')] };
/* 02E - Dihedral levels the wings. Seen from the front: a gust lifts one wing; hands off the stick.
   Numbers (genDesignCheck, the handbook Cub (CLAIMS.md), spec.wings[0].dihedral / cage.wgDihedral; the garage allows 0 to 6 deg):
     6 deg: roll from sideslip (Clb) -0.13 (pass), spiral mode: a bank doubles in 122 s (pass: 'stable or slower than 20 s')
     0 deg: Clb -0.021 (pass, barely),            spiral: a bank doubles in 12.9 s (warn: 'a bank of 5 deg becomes 10 in
            12.9 s, then tightens into a spiral dive'); as built (1 deg) 15.2 s (warn).
   The game's spiral at 6 deg is nearly neutral, not strongly self-levelling: the roll back to level shows the sideslip's roll
   (six times the flat wing's), the handbook's picture of dihedral (FAA PHAK, lateral stability). The flat wing's roll-off is the
   spiral the check names, its time squeezed (13 s to double becomes 2 s): the tip strike is its picture, not a simulated outcome.
   Pictures: the handbook Cub (CLAIMS.md) with the dihedral at 6 and 0 deg, both through the page's own join, rendered by plane_shot (the
   front orthographic cut, the same box and scale: 130 px/m), cross-faded in the garage step. */
const DIHEDRAL = { icon: 'dot', color: '#e9e2d4', key: 'dihedral', def: 'the wings tilted up towards the tips, seen from the front' };
const FRONT = { w: 1395, h: 352 }, FPIV = '50% 53%';
const PICS_E = { images: { f6: 'cub_front6.webp', f0: 'cub_front0.webp' },
  planes: { front6: { img: 'f6' }, front0: { img: 'f0' },
            frontFade: { ...FRONT, img: 'f6', fade: 'f0', marks: [{ y: 35, kind: 'good' }, { y: 103, kind: 'bad' }] } } };
const TILT = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'frontplan', plane: 'frontFade', pivot: FPIV, fade: from ? 0 : 1, verdictAt: 3.6, name, mark: to < from ? '↓' : '↑',
  hand: { icon: 'slider', ends: ['flat', 'tilted'] },
  keys: { slider: [[0, from < to ? -1 : 0], [1.0, from < to ? -1 : 0], [3.4, from < to ? 0 : -1]],
          fade: [[[0, from ? 0 : 1], [1.0, from ? 0 : 1], [3.4, to ? 0 : 1]], 'ease-in-out'] } });
const GUST_E = { at: 0.3, x: 84, y: 2, angle: 180 };   // from below, under the right wing
const PAGE02E = { num: '02', short: 'Wings', title: 'Dihedral levels the wings', ...PICS_E, legend: [DIHEDRAL],
  steps: [
    { kind: 'good', name: 'Good wing', dur: 9, scene: 'front', earth: true, plane: 'front6', pivot: FPIV, verdictAt: 6.1,
      gust: GUST_E, ok: { at: 5.9, pos: 'r' }, hand: { icon: 'stick' },
      keys: { pitch: [[0, 0], [1.5, 0], [2.1, -20], [2.6, -23], [3.6, -14], [4.6, -5], [5.4, 1], [6.0, 0]],
              move: [[[0, [0, 0]], [1.8, [0, 0]], [3.2, [-0.03, 0.005]], [4.8, [-0.02, 0]], [6.0, [0, 0]]], 'ease-in-out'], stick: [[0, 0]] } },
    TILT(6, 0, 'Flatten the wing'),
    { kind: 'bad', name: 'Flat wing', dur: 9, scene: 'front', earth: true, plane: 'front0', pivot: FPIV, verdictAt: 4.8,
      gust: GUST_E, crash: { at: 4.6 }, fail: { at: 4.6, pos: 'r' }, hand: { icon: 'stick' },
      keys: { pitch: [[[0, 0], [1.5, 0], [2.1, -20], [2.6, -24], [3.2, -31], [3.8, -43], [4.3, -58], [4.6, -70], [4.85, -100], [5.0, -104]], 'linear'],
              move: [[[0, [0, 0]], [2.6, [0, 0]], [3.2, [-0.01, 0.005]], [3.8, [-0.03, 0.01]], [4.3, [-0.05, 0.02]], [4.6, [-0.06, 0.03]], [4.85, [-0.10, 0.466]], [5.0, [-0.11, 0.48]]], 'linear'],
              stick: [[0, 0]] } },
    TILT(0, 6, 'Tilt the wings up') ] };
  SH.p02 = { PICS, PAGE02A };   // page 05 races this take-off again
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE02A, { id: '02A', topic: 'build' }), Object.assign(PAGE02B, { id: '02B', topic: 'build' }), Object.assign(PAGE02C, { id: '02C', topic: 'build' }), Object.assign(PAGE02D, { id: '02D', topic: 'build' }), Object.assign(PAGE02E, { id: '02E', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE02A, PAGE02B, PAGE02C, PAGE02D, PAGE02E };
})();

/* Builder's handbook 03 - Tail.  Stand-alone looping chapters (good -> change to bad -> bad -> change back to good), with a
   SUCCESS and a FAIL stamp at the moment. Principles only: no numbers on screen (they stay here, as the evidence).
   Numbers: genDesignCheck on the official Cub (builds/cub_2026-09-20_corrected.json):
   A  tail length (spec.fuselage.tailArm and cage.boomLen together, the tail following): as built margin at the worst
      loading 0.039 (warn), tail power Vh 0.375 (pass); 1 m shorter (the picture's): margin 0.018 (warn), Vh 0.292 (warn),
      short-period damping 0.67 -> 0.62 (still pass), flare 1.07 x Vs (warn); 1.5 m shorter: the same verdicts. The tailplane moved 1.5 m forward on the same body
      (tail.place.dx -1.5): margin -0.025 FAIL ("below zero the aeroplane diverges in pitch: any bump grows").
      NOT PREDICTED by the game's check: the growing up-and-down. The swing the pilot feeds by chasing it, a little late
      (pilot-induced oscillation), is the handbook's picture (FAA PHAK: a less stable aeroplane is more sensitive in pitch;
      FAA AFH, porpoising) and the user's own flights with a short tail; the dive into the ground is its picture.
   B  tailplane size (tail.Sh x k, hSpan and hChord x sqrt k): as built flare 1.0 x Vs (pass), elevator Cm 0.168 (pass);
      half the area: flare 1.35 x Vs FAIL (full up elevator cannot reach the stall: it lands fast), elevator -0.004 FAIL.
      The nose-low touchdown, the bounce and the nose-over are the handbook's picture of a landing that cannot flare (FAA
      AFH, landing: a nose-low touchdown on the main wheels bounces; porpoising ends in a prop strike), not a simulated outcome.
   The card: the handbook Cub (the corrected official Cub, wingtip coloured, throttle moved in) - the only Cub of the
   handbook. Pictures: its profile; the same card with the boom 1 m shorter (fuselage.tailArm, cage.boomLen, tail.hX and
   tail.vX each -1 m) rendered by plane_shot and set at the same scale (220 px/m in the raw profiles) on the wheel line
   and the propeller tip (cub_side_short.webp); and its top view sliced twice (the boom between the wing and the tail scales; the tailplane's
   panels scale and its tips move). */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const NOSE_TAB = [[0, 0.0, 0.0], [-24, 0.0, -0.14], [-25, -0.01, -0.51], [-26, -0.02, -0.88], [-27, -0.04, -1.25], [-28, -0.06, -1.61], [-29, -0.09, -1.98], [-30, -0.13, -2.35], [-31, -0.17, -2.71], [-32, -0.23, -3.08], [-33, -0.28, -3.44], [-34, -0.35, -3.8], [-35, -0.41, -4.16], [-36, -0.49, -4.52], [-37, -0.57, -4.88], [-38, -0.66, -5.24], [-39, -0.76, -5.59], [-40, -0.86, -5.95], [-41, -0.96, -6.3], [-42, -1.08, -6.65], [-43, -1.19, -7.0], [-44, -1.32, -7.34], [-45, -1.45, -7.69], [-46, -1.59, -8.03], [-47, -1.73, -8.37], [-48, -1.88, -8.7], [-49, -2.04, -9.04], [-50, -2.2, -9.37], [-51, -2.36, -9.7], [-52, -2.53, -10.02], [-53, -2.71, -10.34], [-54, -2.9, -10.66], [-55, -3.08, -10.98], [-56, -3.28, -11.29], [-57, -3.48, -11.6], [-58, -3.68, -11.9], [-59, -3.89, -12.21], [-60, -4.11, -12.5], [-61, -4.33, -12.8], [-62, -4.56, -13.09], [-63, -4.79, -13.37], [-64, -5.02, -13.66]];
const noseAt = th => { if (th > -24) return [0, 0]; let A = NOSE_TAB[1]; for (const B of NOSE_TAB.slice(1)) { if (B[0] <= th) { const f = A[0] === B[0] ? 0 : (A[0] - th) / (A[0] - B[0]);
  return [+(A[1] + (B[1] - A[1]) * f).toFixed(2), +(A[2] + (B[2] - A[2]) * f).toFixed(2)]; } A = B; } return [A[1], A[2]]; };
const NOSE_OVER = (a, th0 = 0) => { const P = [], Tp = [];
  const th = t => t <= .6 ? th0 + (-63 - th0) * Math.pow(t / .6, 1.7) : t <= .78 ? -63 + 5 * Math.sin((t - .6) / .18 * Math.PI / 2) : -58 - 2 * Math.sin(Math.min(1, (t - .78) / .2) * Math.PI / 2);
  for (let t = 0; t <= 1.0001; t += .05) { const v = +th(t).toFixed(2); P.push([+(a + t).toFixed(3), v]); Tp.push([+(a + t).toFixed(3), noseAt(v)]); }
  return { pitch: P, tip: [[0, [0, 0]], ...Tp] }; };
const CGP = '29.6% 58%';                        // the flight pivot: the Cub's centre of gravity on the profile
const TOP = { img: 'top', w: 1000, h: 647, c: 500, ppm: 93.37 };
const PICS = { picture: { w: 1551, le: 378, xle: 0.285, ppm: 216 }, wheels: '20.6% 96.6%',
  images: { side: 'cub_side.webp', short: 'cub_side_short.webp', top: 'cub_top.webp' },
  planes: { cub: { img: 'side' }, cubShort: { img: 'short' },
            cubTopBoom: { top: { ...TOP, len: { band: [330, 505], markRow: 585, markX: [1.55, 1.95] },
                                 marks: [{ len: 0, kind: 'good' }, { len: -1, kind: 'bad' }] } },
            cubTopStab: { top: { ...TOP, semi: 1.42, root: 0.14, tip: 1.0, band: [512, 647],
                                 marks: [{ span: 2.84, kind: 'good' }, { span: 2.0, kind: 'bad' }] } } } };
const TAILPLANE = { icon: 'dot', color: '#e9e2d4', key: 'tailplane', def: 'the small wing at the back; its hinged part, the elevator, lifts the nose' };
const ARM = { icon: 'dot', color: '#e9e2d4', key: 'tail length', def: 'how far the tailplane sits behind the wing' };
// the garage steps (top view): the tail's length, the tailplane's size
const LEN = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'plan', plane: 'cubTopBoom', len: from, verdictAt: 3.6, name, mark: to < from ? '↑' : '↓',
  hand: { icon: 'slider', ends: ['short', 'long'] },
  keys: { slider: [[0, from < to ? -1 : 0], [1.0, from < to ? -1 : 0], [3.4, from < to ? 0 : -1]], len: [[0, from], [1.0, from], [3.4, to]] } });
const STAB = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'plan', plane: 'cubTopStab', span: from, verdictAt: 3.6, name, mark: to < from ? '→←' : '←→',
  hand: { icon: 'slider', ends: ['small', 'big'] },
  keys: { slider: [[0, from < to ? -1 : 0], [1.0, from < to ? -1 : 0], [3.4, from < to ? 0 : -1]], span: [[0, from], [1.0, from], [3.4, to]] } });
const GUST_IN = [[0, [130, 0]], [1.62, [30, 0]], [2.16, [8, 0]]];
const PAGE03A = { num: '03', short: 'Tail', title: 'Steady flight needs a long tail', ...PICS, legend: [ARM, TAILPLANE],
  steps: [
    { kind: 'good', name: 'Good tail', dur: 9, scene: 'flight', earth: true, plane: 'cub', pivot: CGP, verdictAt: 6.1,
      gust: { at: 1.2 }, ok: { at: 5.9, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTopBoom', len: 0 },
      keys: { fly: [[...GUST_IN, [2.9, [3, -9]], [3.7, [-2, 5]], [4.5, [-6, -3]], [5.3, [-10, 1]], [6.1, [-24, 1]], [9, [-125, 6]]], 'linear'],
              pitch: [[0, -10], [1.8, -10], [2.3, -3], [3.1, -15], [3.9, -7.5], [4.7, -11.5], [5.5, -9.4], [6.2, -10]], stick: [[0, 0]] } },
    LEN(0, -1, 'Shorten the tail'),
    { kind: 'bad', name: 'Short tail', dur: 9, scene: 'flight', earth: true, plane: 'cubShort', pivot: CGP, verdictAt: 6.75,
      gust: { at: 1.2 }, crash: { at: 6.55 }, fail: { at: 6.55, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTopBoom', len: -1 },
      keys: { fly: [[...GUST_IN, [2.6, [7, -8]], [3.3, [6, 8]], [4.0, [5, -13]], [4.7, [4, 13]], [5.4, [3, -18]], [6.0, [2, 20]], [6.55, [1, 63]]], 'ease-in-out'],
              pitch: [[0, -10], [1.8, -10], [2.3, -3], [3.0, -18], [3.7, 0], [4.4, -25], [5.1, 7], [5.8, -36], [6.55, -55]],
              stick: [[0, 0], [2.5, 0], [2.9, -10], [3.4, 15], [4.1, -18], [4.8, 22], [5.5, -26], [6.1, 26], [6.55, 26], [7.2, 0]] } },
    LEN(-1, 0, 'Lengthen the tail') ] };
// the landing: the runway comes in from the left (roll < 0: the threshold is still ahead), the flare, the touchdown
const APPROACH = [[0, -560], [5.0, -130]];
const B_CRASH = NOSE_OVER(6.85, -13);
const PAGE03B = { num: '03', short: 'Tail', title: 'Flares need a big tailplane', ...PICS, legend: [TAILPLANE],
  steps: [
    { kind: 'good', name: 'Good tailplane', dur: 11.4, scene: 'ground', plane: 'cub', verdictAt: 6.7,
      ok: { at: 6.5, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTopStab', span: 2.84 },
      keys: { roll: [...APPROACH, [6.4, -40], [7.4, 0], [8.4, 33], [9.4, 50], [10.4, 57], [11.4, 59]],
              up: [[[0, -80], [5.0, -9], [5.7, -2.5], [6.4, 0]], 'linear'],
              pitch: [[0, -12], [4.9, -12], [6.3, 0]], stick: [[0, 0], [4.7, 0], [5.6, 18], [8.4, 18], [9.2, 8]] } },
    STAB(2.84, 2.0, 'Shrink the tailplane'),
    { kind: 'bad', name: 'Small tailplane', dur: 11.4, scene: 'ground', plane: 'cub', verdictAt: 7.05,
      crash: { at: 6.85 }, fail: { at: 6.85, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'cubTopStab', span: 2.0 },
      keys: { roll: [...APPROACH, [5.9, -62], [6.85, -4], [7.05, 0], [7.3, 1]],
              up: [[[0, -80], [5.0, -9], [5.9, 0], [6.05, -7], [6.2, -11], [6.35, -12], [6.5, -11], [6.65, -7], [6.85, 0]], 'linear'],
              pitch: [[0, -12], [4.9, -12], [5.6, -8], [5.9, -7], [6.3, -3.5], [6.85, -13], ...B_CRASH.pitch], tip: B_CRASH.tip,
              stick: [[0, 0], [4.7, 0], [5.4, 26], [7.2, 26], [7.6, 0]] } },
    STAB(2.0, 2.84, 'Grow the tailplane') ] };
/* 03C - Crosswinds need a big fin. Seen from above: a wind across the runway; the plane crabs into it on the approach, and
   the rudder (the fin's hinged part) swings the nose straight just before the wheels touch.
   Numbers (genDesignCheck, the handbook Cub (CLAIMS.md), cage.finHeight and cage.finChord x 0.5 through the page's own join: the fin and
   its rudder a quarter of the area): as built, full rudder holds a 13.6 kt crosswind (pass; the rule asks 6.2 kt, FAR 23.233);
   the small fin holds 9.0 kt (pass) and fails the tail volume (Vv 0.007, fail < 0.012: 'the fin is too small or too close').
   Fin x 0.7: 12.6 kt; x 0.35: 10.3 kt; x 0.12 (the full fin cut to an eighth): 4.6 kt (warn). The page's wind is one the big fin
   holds and the small one cannot (between 9 and 13.6 kt; no number on screen). The landing crabbed, the swerve and the
   ground loop are the handbook's picture of a crosswind beyond the rudder (FAA AFH, crosswind landings; ground loop), not
   a simulated outcome.
   Pictures: the top view; the side view without its fin and the fin as its own layer (plane_shot --hide fin, the same frame,
   keyed and cut: the fin scales about its root); three pictures. */
const SIDE_F = { img: 'nofin', fin: { img: 'fin', origin: '90.59% 71.91%' } };
const PICS_F = { picture: PICS.picture, wheels: PICS.wheels,
  images: { top: 'cub_top.webp', nofin: 'cub_side_nofin.webp', fin: 'cub_side_fin.webp' },
  planes: { top: { img: 'top' }, finned: { ...SIDE_F, crop: [60, 22, 100, 86], pw: 1551, ph: 591 },
            finGarage: { ...SIDE_F, ticks: [{ x: [99.5, 104], y: 33.84, kind: 'good' }, { x: [99.5, 104], y: 52.88, kind: 'bad' }] } } };
const FIN_DEF = { icon: 'dot', color: '#e9e2d4', key: 'fin', def: 'the upright surface at the tail; its hinged part, the rudder, swings the nose left and right' };
const XW_DEF = { icon: 'dot', color: '#e9e2d4', key: 'crosswind', def: 'wind blowing across the runway' };
const FIN = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'garage', plane: 'finGarage', fin: from, verdictAt: 3.6, name, mark: to < from ? '↓' : '↑',
  hand: { icon: 'slider', ends: ['small', 'big'] },
  keys: { slider: [[0, from < to ? -1 : 0], [1.0, from < to ? -1 : 0], [3.4, from < to ? 0 : -1]], fin: [[0, from], [1.0, from], [3.4, to]] } });
// the approach: the runway comes down the screen (plane widths); the threshold passes under the plane at 3.6 s, the wheels touch at 4.2
const APP_RWY = [[0, 0], [4.2, 9.7]], WIND = [[0, 0], [10, 140]], SHADOW = [[0, [14, 22]], [4.2, [0, 0]]];
const XW_PIV = '50% 28%';
const PAGE03C = { num: '03', short: 'Tail', title: 'Crosswinds need a big fin', ...PICS_F, legend: [FIN_DEF, XW_DEF],
  steps: [
    { kind: 'good', name: 'Good fin', dur: 10, scene: 'xwind', xwind: true, shadow: true, plane: 'top', pivot: XW_PIV, verdictAt: 5.6,
      ok: { at: 5.4, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'finned', fin: 1 },
      keys: { rwy: [[...APP_RWY, [5.4, 11.9], [6.6, 13.3], [7.8, 14.2], [10, 14.6]], 'ease-out'], wind: WIND, shadow: [SHADOW, 'ease-in'],
              pitch: [[0, -14], [3.3, -14], [4.0, 0]], move: [[0, [0, 0]]], stick: [[0, 0]] } },
    FIN(1, 0.5, 'Shrink the fin'),
    { kind: 'bad', name: 'Small fin', dur: 10, scene: 'xwind', xwind: true, shadow: true, plane: 'top', pivot: XW_PIV, verdictAt: 5.9,
      crash: { at: 5.7 }, fail: { at: 5.7, pos: 'r' }, hand: { icon: 'stick' }, inset: { plane: 'finned', fin: 0.5 },
      keys: { rwy: [[...APP_RWY, [5.0, 11.2], [5.7, 12.1], [6.4, 12.6], [7.0, 12.75]], 'ease-out'], wind: WIND, shadow: [SHADOW, 'ease-in'],
              pitch: [[[0, -14], [3.3, -14], [4.0, -8], [4.2, -8], [4.8, -20], [5.3, -55], [5.7, -115], [6.1, -175], [6.6, -205], [7.0, -212]], 'linear'],
              move: [[[0, [0, 0]], [4.2, [0, 0]], [4.8, [-0.08, 0]], [5.3, [-0.32, 0.02]], [5.7, [-0.66, 0.05]], [6.1, [-0.95, 0.08]], [6.6, [-1.12, 0.1]], [7.0, [-1.16, 0.1]]], 'linear'],
              stick: [[0, 0]] } },
    FIN(0.5, 1, 'Grow the fin') ] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE03A, { id: '03A', topic: 'build' }), Object.assign(PAGE03B, { id: '03B', topic: 'build' }), Object.assign(PAGE03C, { id: '03C', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE03A, PAGE03B, PAGE03C };
})();

/* 04 - Engine cooling. Two chapters: climbs need big inlets; hot air needs to get out.
   Numbers (genCooling / genCoolRows and the fiche's own cases, genFichePages: the handbook Cub (CLAIMS.md) through the page's join, so
   spec.cooling is measured off the drawn cowl):
   04A - the six inlet rows (cw_apW, apH, pairW, pairH, scoopW, scoopH: the cowl's 'inlets' group) scaled together:
     as built (face 0.057 m2): hot climb (38 C, full power at the best climb speed, FAR 23.1043) 2.08 x the air it needs,
                               pass; oil 90 C climbing, 57 C cruising;
     inlets x 0.5 (0.018 m2):  hot climb 0.86 FAIL (cool.climb: under 1.00), oil 128 C (red line 118); cruise 1.65, 89 C.
   04B - the cowl's 'air and exhaust exit' (cw_exitGap): the Cub draws none (the model then takes its outlet as sized); a
     drawn exit is the air's only way out, in series with the inlet (62_gen_aero: mdot = 1 / sqrt(sum 1 / mdot_i^2)):
     gap 0.20 (exit 0.079 m2): hot climb 1.66 pass, oil 97 C; cruise 3.16, 63 C;
     gap 0.065 (0.026 m2):     hot climb 0.82 FAIL, oil 131 C; cruise 1.57, 91 C (fine) - 'limited by the outlet'.
     (a bigger exit costs drag: 186 against 112 cm2 of cooling drag area - the fiche's 'what it costs'; not shown here)
   The pictures of 04B are the fiche's own drawing, the nose cut open (fiche_physics.js coolNose, the 38 C climb's air: cool
   in, hot out, the band as wide as the air passed, the dashed box the air it needs), its labels taken off.
   The game does not stop or weaken an engine that runs hot: the needle and the garage's row are the whole consequence,
   so the page shows the needle in the red and no more. The dial runs 20 -> 140 C (green 40-118, red 118-140). */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const INLET_DEF = { icon: 'dot', color: '#e9e2d4', key: 'inlets', def: 'the openings in the nose that let air in to cool the engine' };
const EXIT_DEF = { icon: 'dot', color: '#e9e2d4', key: 'exit', def: 'the opening under the engine where the warmed air leaves' };
const OIL_DEF = { icon: 'dot', color: '#ea6a4a', key: 'oil', def: 'the engine\'s temperature gauge; the red end is too hot' };
const CGP4 = '29.6% 58%';
const DIAL = T => +((T - 20) / 120).toFixed(3);   // C -> 0..1 of the dial
const PICS_4A = { images: { cub: 'cub_side.webp', big: 'cub_inlet_big.webp', small: 'cub_inlet_small.webp' },
  planes: { cub: { img: 'cub' }, insBig: { img: 'big' }, insSmall: { img: 'small' }, swap: { w: 260, h: 260, img: 'big', fade: 'small' } } };
const PICS_4B = { images: { cub: 'cub_side.webp', big: 'nose_exit_big.webp', small: 'nose_exit_small.webp' },
  planes: { cub: { img: 'cub' }, insBig: { img: 'big' }, insSmall: { img: 'small' }, swap: { w: 700, h: 440, img: 'big', fade: 'small' } } };
// the garage: the cause, big, cross-fading (scene: 'face' a square close-up, 'cut' the fiche's nose cut)
const SWAP = (scene, from, to, name) => ({ kind: 'fix', dur: 6, scene, plane: 'swap', fade: from === 'big' ? 0 : 1, verdictAt: 3.6, name,
  mark: to === 'small' ? '→←' : '←→', hand: { icon: 'slider', ends: ['small', 'big'] },
  keys: { slider: [[0, from === 'big' ? 0 : -1], [1.0, from === 'big' ? 0 : -1], [3.4, to === 'big' ? 0 : -1]],
          fade: [[[0, from === 'big' ? 0 : 1], [1.0, from === 'big' ? 0 : 1], [3.4, to === 'big' ? 0 : 1]], 'ease-in-out'] } });
// cruise, then full power and the nose up into a climb: the bushes slow, the ground sinks away; the camera follows the plane.
// T = [cruise C, climb C] (the fiche's oil); gp the gauge's place
const CLIMB = (good, name, T, gp) => ({ kind: good ? 'good' : 'bad', name, dur: 10.5, scene: 'flight', earth: true, race: 'bushes',
  plane: 'cub', pivot: CGP4, gauge: { pos: gp }, verdictAt: good ? 7.9 : 6.4, hand: { icon: 'stick' },
  ...(good ? { ok: { at: 7.7, pos: 'r' } } : { fail: { at: 6.2, pos: 'r' }, crash: { at: 6.2 } }), inset: { plane: good ? 'insBig' : 'insSmall' },
  keys: { pitch: [[0, -10], [2.6, -10], [3.6, -1], [10.5, -1]], stick: [[0, 0], [2.6, 0], [3.0, 16], [3.9, 5]],
          pylon: [[[0, -2.6], [2.6, -1.0], [10.5, 2.4]], 'linear'],
          earth: [[[0, 0], [3.2, 0], [10.5, 0.22]], 'ease-in'],
          needle: [[[0, DIAL(T[0])], [3.0, DIAL(T[0])], [good ? 8.2 : 6.8, DIAL(T[1])], [10.5, DIAL(T[1] + 1)]], 'ease-in-out'],
          ...(good ? {} : { hot: [[0, 0], [6.2, 0], [6.45, 1], [6.9, .25], [7.35, 1], [7.8, .25], [8.25, 1], [8.7, .25], [9.15, 1], [9.6, .25], [10.05, 1]] }) } });
const PAGE04A = { num: '04', short: 'Cooling', title: 'Climbs need big inlets', ...PICS_4A, legend: [INLET_DEF, OIL_DEF],
  steps: [CLIMB(true, 'Big inlets', [57, 90], 'u'), SWAP('face', 'big', 'small', 'Shrink the inlets'),
          CLIMB(false, 'Small inlets', [89, 128], 'u'), SWAP('face', 'small', 'big', 'Grow the inlets')] };
const PAGE04B = { num: '04', short: 'Cooling', title: 'Hot air needs to get out', ...PICS_4B, legend: [EXIT_DEF, OIL_DEF],
  steps: [CLIMB(true, 'Big exit', [63, 97], 'uw'), SWAP('cut', 'big', 'small', 'Shrink the exit'),
          CLIMB(false, 'Small exit', [91, 131], 'uw'), SWAP('cut', 'small', 'big', 'Open the exit')] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE04A, { id: '04A', topic: 'build' }), Object.assign(PAGE04B, { id: '04B', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE04A, PAGE04B };
})();

/* 05 - Materials. Two chapters: light planes take off sooner; build the wing for the weight.
   Numbers (genShakedown / genDesignCheck, the handbook Cub (CLAIMS.md) through the page's join; the garage's 'Construction' tile,
   cage.intCons, and its 'Wing structure' tile, cage.wgCons):
   05A - Construction 'Aluminium tube' (bolted 6061 tube under fabric, the ultralight's): 396 kg empty, take-off run 95 m,
         climb 3.74 m/s; 'Aluminium' (riveted sheet, a stressed skin): 514 kg, 179 m, 2.96 m/s. (As built, 'Steel tube':
         476 kg, 157 m.) Neither fails a garage row (the lighter body moves the CG aft: the ground stance drops to a warn).
         The race to the hedge reuses page 02A's take-off (157 against 246 m there, 95 against 179 m here): the hedge is the
         picture of the numbers, not a simulated outcome.
   05B - Wing structure 'Foot-launch D-tube' (the garage: 'hang-glider light; built for ~250 kg - heavier, it breaks'):
         427 kg, take-off 108 m, and no garage row fails - but its members are certified for 250 kg, so on the Cub it breaks
         where its physics says: the garage's destroy bench folds its spar at the root at 3.7 g (60_gen_spec, the dtube note;
         GATE LIGHTWING), under the 3.8 g a normal-category aeroplane must hold. The sturdy wing (as built) holds past it.
         Its springs are half as stiff (k x 0.5): the garage step's wobble. The pull-up is the picture of the bench's load;
         the fold is what the bench shows (the spar folding at its root), drawn on the fiche's front view. */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
  const { PICS, PAGE02A } = SH.p02;   // 05A races 02A's take-off
const TUBE_DEF = { icon: 'dot', color: '#e9e2d4', key: 'aluminium tube', def: 'a frame of bolted tubes covered in fabric' };
const SHEET_DEF = { icon: 'dot', color: '#e9e2d4', key: 'aluminium', def: 'a shell of riveted aluminium sheet' };
const UL_DEF = { icon: 'dot', color: '#e9e2d4', key: 'ultralight wing', def: 'the garage\'s foot-launch wing, built for a plane a fraction of the weight' };
const KG5 = kg => +((kg - 300) / 250).toFixed(3);   // the weight dial: 300 -> 550 kg
const W5 = { tube: KG5(396), sheet: KG5(514) };
const PICS_5A = { picture: PICS.picture, wheels: PICS.wheels, images: { side: 'cub_side.webp' }, planes: { cub: { img: 'side' } } };
const WGAUGE = { label: 'weight', pos: 'l' };
const BUILD5 = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'garage', plane: 'cub', verdictAt: 3.6, name, mark: '⇄', gauge: WGAUGE,
  hand: { icon: 'slider', ends: ['tube', 'sheet'] },
  keys: { slider: [[0, from === 'tube' ? -1 : 0], [1.0, from === 'tube' ? -1 : 0], [3.4, to === 'tube' ? -1 : 0]],
          needle: [[[0, W5[from]], [1.0, W5[from]], [3.4, W5[to]]], 'ease-in-out'] } });
const PAGE05A = { num: '05', short: 'Materials', title: 'Light planes take off sooner', ...PICS_5A, legend: [TUBE_DEF, SHEET_DEF],
  steps: [{ ...PAGE02A.steps[0], name: 'Light build', inset: null, gauge: WGAUGE, needle: W5.tube },
          BUILD5('tube', 'sheet', 'Build it in aluminium sheet'),
          { ...PAGE02A.steps[2], name: 'Heavy build', inset: null, gauge: WGAUGE, needle: W5.sheet },
          BUILD5('sheet', 'tube', 'Build it in aluminium tube')] };
/* 05B: the front view, the wing in two panels that fold at their roots (cub_fbody: the body, the struts and the centre
   section; cub_fwingL / R: the panels; the roots at 46.34 / 53.66 % across, 26 % down) */
const FPIV5 = '50% 53%';
const PICS_5B = { images: { fb: 'cub_front_body.webp', fl: 'cub_front_wingL.webp', fr: 'cub_front_wingR.webp' },
  planes: { front: { img: 'fb', fold: { l: 'fl', r: 'fr', root: [46.34, 53.66, 26.01] } } } };
const WOBBLE = { light: [[0, 0], [3.4, 0], [3.6, -4], [3.95, 3], [4.3, -2.2], [4.65, 1.4], [5.0, -0.7], [5.4, 0]],
                 sturdy: [[0, 0], [3.4, 0], [3.55, -1.5], [3.75, 1], [3.95, -0.5], [4.15, 0]] };
const WING5 = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'frontplan', plane: 'front', pivot: FPIV5, verdictAt: 3.6, name, mark: '⇄',
  hand: { icon: 'slider', ends: ['light', 'sturdy'] },
  keys: { slider: [[0, from === 'light' ? -1 : 0], [1.0, from === 'light' ? -1 : 0], [3.4, to === 'light' ? -1 : 0]], fold: [WOBBLE[to], 'ease-in-out'] } });
const PAGE05B = { num: '05', short: 'Materials', title: 'Build the wing for the weight', ...PICS_5B, legend: [UL_DEF],
  steps: [
    { kind: 'good', name: 'Sturdy wing', dur: 9, scene: 'front', earth: true, plane: 'front', pivot: FPIV5, verdictAt: 5.0,
      ok: { at: 4.8, pos: 'r' }, hand: { icon: 'stick' },
      keys: { stick: [[0, 0], [1.3, 0], [1.7, 22], [4.0, 22], [4.6, 6], [5.2, 0]],
              move: [[[0, [0, 0.28]], [1.6, [0, 0.28]], [4.2, [0, 0.08]], [6.5, [0, 0.04]]], 'ease-in-out'],
              fold: [[[0, 0], [1.6, 0], [2.3, 3.5], [4.0, 4], [5.0, 1.2], [6.0, 1]], 'ease-in-out'] } },
    WING5('sturdy', 'light', 'Fit an ultralight wing'),
    { kind: 'bad', name: 'Ultralight wing', dur: 9, scene: 'front', earth: true, plane: 'front', pivot: FPIV5, verdictAt: 3.9,
      crash: { at: 3.62 }, fail: { at: 3.75, pos: 'r' }, hand: { icon: 'stick' },
      keys: { stick: [[0, 0], [1.3, 0], [1.7, 22], [3.6, 22], [4.0, 0]],
              move: [[[0, [0, 0.28]], [1.6, [0, 0.28]], [3.5, [0, 0.13]], [3.62, [0, 0.15]], [3.9, [0.01, 0.26]], [4.6, [0.03, 0.6]], [5.6, [0.06, 1.3]]], 'linear'],
              fold: [[[0, 0], [1.6, 0], [2.3, 5], [3.0, 7.5], [3.45, 10], [3.62, 72], [3.75, 64], [3.9, 70], [4.2, 68]], 'linear'],
              pitch: [[[0, 0], [3.7, 0], [5.6, -16]], 'ease-in'] } },
    WING5('light', 'sturdy', 'Fit a sturdy wing') ] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE05A, { id: '05A', topic: 'build' }), Object.assign(PAGE05B, { id: '05B', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE05A, PAGE05B };
})();

/* 06 - Wheels. Two chapters: taildraggers need the wheels ahead; nose wheels need the mains behind.
   Numbers (genDesignAids aid.stance, the angle between the vertical through the main wheels and the line to the CG, in the
   design frame; the garage's band: a taildragger's mains 12-25 deg ahead of the CG - 'nose-over under 12'; a tricycle's
   15-25 deg behind - 'it sits on its tail when loaded aft under 15'):
   06A - the Cub (the handbook Cub (CLAIMS.md) through the join): as built 12.96 deg (pass, noseOver 22.8); the mains 0.25 m aft
         (s1AxZ) 2.17 deg, warn ('the mains 0.22 m forward'). The game's physics noses a taildragger over by itself when the
         wheels stop and the CG keeps going; the braking roll-out is the picture of the row, not a timed simulation.
         Pictures: plane_shot profiles of both cards (the variant's own ground attitude, shifted onto the base's ground
         line); the CG mapped from the stance row (1.26 m over the contact, the attitude 11.2 deg tail-down) to 28.3 % /
         53.5 % of the picture in both. The nose-over table of the mains-aft picture measured as page 02's (the propeller
         touches at -23 deg against -24 as built).
   06B - the Cessna 172R (official): as built 24.97 deg, warn - for its nose wheel's share, 0.33 against the band's 8-20 %
         (the game asks the mains aft; a code-against-handbook point, reported); the mains 0.35 m forward 9.82 deg, warn
         ('the mains 0.11 m aft'). The tip-back is the row's own words ('sits on its tail when loaded aft'): the CG moved
         aft by 0.33 m (a loaded back seat and baggage: about a C172's CG range) passes the forward mains and not the
         built ones. Pictures: both profiles (187 px/m, the mains at 33.8 and 29.5 %, the ground 89.17 %); the CG at
         27.3 % / 53.0 % from the row (1.14 m over the contact); the tail touches at 8.25 deg nose-up. */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const MAINS_DEF = { icon: 'dot', color: '#e9e2d4', key: 'main wheels', def: 'the two big wheels that carry the weight' };
const CG6_DEF = { icon: 'cg', key: 'centre of gravity', def: 'the centre of the weight forces' };
const NOSE_TAB_AFT = [[0, 0.0, 0.0], [-1, 0.0, 0.0], [-2, 0.0, 0.0], [-3, 0.0, 0.0], [-4, 0.0, 0.0], [-5, 0.0, 0.0], [-6, 0.0, 0.0], [-7, 0.0, 0.0], [-8, 0.0, 0.0], [-9, 0.0, 0.0], [-10, 0.0, 0.0], [-11, 0.0, 0.0], [-12, 0.0, 0.0], [-13, 0.0, 0.0], [-14, 0.0, 0.0], [-15, 0.0, 0.0], [-16, 0.0, 0.0], [-17, 0.0, 0.0], [-18, 0.0, 0.0], [-19, 0.0, 0.0], [-20, 0.0, 0.0], [-21, 0.0, 0.0], [-22, 0.0, 0.0], [-23, 0.0, 0.0], [-24, -0.01, -0.43], [-25, -0.03, -0.87], [-26, -0.06, -1.3], [-27, -0.09, -1.74], [-28, -0.13, -2.17], [-29, -0.18, -2.6], [-30, -0.24, -3.03], [-31, -0.3, -3.46], [-32, -0.37, -3.89], [-33, -0.45, -4.32], [-34, -0.54, -4.75], [-35, -0.63, -5.17], [-36, -0.73, -5.6], [-37, -0.84, -6.02], [-38, -0.96, -6.44], [-39, -1.08, -6.85], [-40, -1.21, -7.27], [-41, -1.35, -7.68], [-42, -1.5, -8.09], [-43, -1.65, -8.5], [-44, -1.81, -8.9], [-45, -1.97, -9.31], [-46, -2.15, -9.71], [-47, -2.33, -10.1], [-48, -2.51, -10.49], [-49, -2.71, -10.88], [-50, -2.91, -11.27], [-51, -3.12, -11.65], [-52, -3.33, -12.03], [-53, -3.55, -12.41], [-54, -3.78, -12.78], [-55, -4.01, -13.14], [-56, -4.25, -13.51], [-57, -4.5, -13.87], [-58, -4.75, -14.22], [-59, -5.01, -14.57], [-60, -5.27, -14.92], [-61, -5.54, -15.26], [-62, -5.82, -15.59], [-63, -6.1, -15.92], [-64, -6.39, -16.25], [-65, -6.69, -16.57], [-66, -6.98, -16.89], [-67, -7.29, -17.2], [-68, -7.6, -17.5], [-69, -7.91, -17.8]];
// the nose-over (page 02's, on a given table): pitch about the main wheels, the offset that keeps the nose on the ground
const noseOverOn = (TAB, a, th0 = 0) => { const at = th => { const k = Math.max(0, Math.min(TAB.length - 1, -th)), i = Math.floor(k), f = k - i, A = TAB[i], B = TAB[Math.min(i + 1, TAB.length - 1)];
    return [+(A[1] + (B[1] - A[1]) * f).toFixed(2), +(A[2] + (B[2] - A[2]) * f).toFixed(2)]; };
  const P = [], Tp = [];
  const th = t => t <= .6 ? th0 + (-63 - th0) * Math.pow(t / .6, 1.7) : t <= .78 ? -63 + 5 * Math.sin((t - .6) / .18 * Math.PI / 2) : -58 - 2 * Math.sin(Math.min(1, (t - .78) / .2) * Math.PI / 2);
  for (let t = 0; t <= 1.0001; t += .05) { const v = +th(t).toFixed(2); P.push([+(a + t).toFixed(3), v]); Tp.push([+(a + t).toFixed(3), at(v)]); }
  return { pitch: P, tip: [[0, [0, 0]], ...Tp] }; };
const PICS_6A = { picture: { w: 1551, le: 378, xle: 0.285, ppm: 216 }, wheels: '20.97% 96.62%',
  images: { side: 'cub_side.webp', aft: 'cub_side_aft.webp' },
  planes: { cub: { img: 'side' }, aft: { img: 'aft' }, gear: { w: 1551, h: 591, img: 'side', fade: 'aft' } } };
const CG6A = [28.3, 53.5], PIV_OK = '20.97% 96.62%', PIV_AFT = '24.27% 96.62%';
const ROLLOUT = [[0, 0], [1, 73], [2, 133], [3, 180], [4, 213], [5, 233], [6, 240], [9, 240]];
const OVER_AFT = noseOverOn(NOSE_TAB_AFT, 2.4, -11);
const GEAR6 = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'garage', plane: 'gear', pivot: '22.6% 96.62%', dot: CG6A, fade: from === 'ahead' ? 0 : 1,
  verdictAt: 3.6, name, mark: to === 'back' ? '→' : '←', hand: { icon: 'slider', ends: ['ahead', 'back'] },
  keys: { slider: [[0, from === 'ahead' ? -1 : 0], [1.0, from === 'ahead' ? -1 : 0], [3.4, to === 'ahead' ? -1 : 0]],
          fade: [[[0, from === 'ahead' ? 0 : 1], [1.0, from === 'ahead' ? 0 : 1], [3.4, to === 'ahead' ? 0 : 1]], 'ease-in-out'] } });
const PAGE06A = { num: '06', short: 'Wheels', title: 'Taildraggers need the wheels ahead', ...PICS_6A, legend: [MAINS_DEF, CG6_DEF],
  steps: [
    { kind: 'good', name: 'Wheels ahead', dur: 9, scene: 'ground', plane: 'cub', pivot: PIV_OK, dot: CG6A, verdictAt: 6.4,
      ok: { at: 6.2, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: [ROLLOUT, 'ease-out'], stick: [[0, -8], [2, -8], [2.8, 16], [6, 16], [6.6, 4]],
              pitch: [[0, -11], [2.0, -11], [3.6, 0]] } },
    GEAR6('ahead', 'back', 'Move the wheels back'),
    { kind: 'bad', name: 'Wheels too far back', dur: 9, scene: 'ground', plane: 'aft', pivot: PIV_AFT, dot: CG6A, verdictAt: 2.9,
      crash: { at: 2.65 }, fail: { at: 2.65, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: [[[0, 0], [1, 73], [2, 133], [2.4, 150], [2.65, 158], [3.0, 162], [3.2, 163]], 'linear'], stick: [[0, -8], [2, -8], [2.4, 16], [3.4, 22]],
              pitch: [[[0, -11], [2.4, -11], ...OVER_AFT.pitch.slice(1)], 'linear'], tip: OVER_AFT.tip } },
    GEAR6('back', 'ahead', 'Move the wheels forward') ] };
/* 06B: the Cessna on the ramp, the back seat and the baggage loaded: the CG goes aft */
const PICS_6B = { picture: { w: 1551, le: 0, xle: 0, ppm: 187 }, wheels: '33.8% 89.17%',
  images: { c: 'c172_side.webp', f: 'c172_side_fwd.webp' },
  planes: { c172: { img: 'c' }, fwd: { img: 'f' }, gear: { w: 1551, h: 591, img: 'c', fade: 'f' } } };
const CG6B = [27.3, 53.0], LOAD = 4.0;   // the CG's travel, % of the picture (0.33 m)
const LOADED = (good) => ({ kind: good ? 'good' : 'bad', name: good ? 'Mains well behind' : 'Mains too far forward', dur: 9, scene: 'garage', wide: true,
  plane: good ? 'c172' : 'fwd', pivot: good ? '33.8% 89.17%' : '29.52% 89.17%', dot: CG6B, verdictAt: good ? 6.4 : 4.4,
  ...(good ? { ok: { at: 6.2, pos: 'r' } } : { fail: { at: 4.15, pos: 'r' }, crash: { at: 4.15 } }), hand: { icon: 'slider', ends: ['empty', 'loaded'] },
  keys: { slider: [[0, -1], [1.0, -1], [5.6, 0]],
          dot: [[[0, [0, 0]], [1.0, [0, 0]], [5.6, [LOAD, 0]]], 'linear'],
          ...(good ? {} : { pitch: [[[0, 0], [3.6, 0], [4.15, 8.25], [4.4, 7.2], [4.6, 8.25], [4.75, 7.9], [4.9, 8.25]], 'ease-in'] }) } });
const GEAR6B = (from, to, name) => ({ kind: 'fix', dur: 6, scene: 'garage', wide: true, plane: 'gear', pivot: '31.6% 89.17%', dot: CG6B, fade: from === 'back' ? 0 : 1,
  verdictAt: 3.6, name, mark: to === 'fwd' ? '←' : '→', hand: { icon: 'slider', ends: ['ahead', 'back'] },
  keys: { slider: [[0, from === 'back' ? 0 : -1], [1.0, from === 'back' ? 0 : -1], [3.4, to === 'back' ? 0 : -1]],
          fade: [[[0, from === 'back' ? 0 : 1], [1.0, from === 'back' ? 0 : 1], [3.4, to === 'back' ? 0 : 1]], 'ease-in-out'] } });
const PAGE06B = { num: '06', short: 'Wheels', title: 'Nose wheels need the mains behind', ...PICS_6B, legend: [MAINS_DEF, CG6_DEF],
  steps: [LOADED(true), GEAR6B('back', 'fwd', 'Move the wheels forward'), LOADED(false), GEAR6B('fwd', 'back', 'Move the wheels back')] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE06A, { id: '06A', topic: 'build' }), Object.assign(PAGE06B, { id: '06B', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE06A, PAGE06B };
})();

/* 07 - Body (series 2: how the body is built). 07A: a body is a row of sections.
   The garage's own words (tools/_cage_parts.js, the Parts tree): Fuselage > Nose · deck, Cabin, Passenger bay, Taper section,
   Boom > Tail cone. The sections are the editor's own click zones (tools/_cage_gen.js cageBodyZones, CAGE_ZONE_RINGS):
   nose = firewall -> the windscreen's foot; cabin = the windscreen's foot -> its pillar; passenger bay -> its pillar;
   taper; boom -> the tail post; tail cone -> the end. Read off the handbook Cub (CLAIMS.md) through the join, in world metres:
     one bay:       nose 2.624..2.298 | cabin ..1.240 | bay ..-0.006 | boom ..-2.715 | tail cone ..-2.830
     two bays:      the second bay -0.006..-1.251 (1.245 m: the bay's length and its pillar); the boom and the cone move aft
     + taper (0.78): taper -1.251..-1.710; the boom and the cone 0.46 m further aft
   The engine's cowl, ahead of the firewall, is not a section of the body: it stays untinted.
   Pictures: quickshot side views in one fixed frame (side [-3.8,5.3,-1.31,1.39]: every render at one scale, the nose and
   the wing where they were), the background keyed; the masks: the body skin's visible pixels (bodymask.py: the 'sheet'
   layer's triangles nearest the eye, so the wing, the struts and the wheels in front of it stay untinted).
   The taper section is GREY in the game (its skin takes no livery when it is switched on: plane_shot shows it so too). */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const Z7 = (zs, lab) => zs.map(([key, x, yb]) => ({ key, x, yb, label: lab ? LAB7[key] : null }));
const LAB7 = { nose: 'Nose', cabin: 'Cabin', pax: 'Passenger bay', taper: 'Taper section', boom: 'Boom', tail: 'Tail cone' };
const L7_ONE = [['nose', [13.79, 17.37], 66.2], ['cabin', [17.37, 28.96], 68.8], ['pax', [28.96, 42.62], 66.6], ['boom', [42.62, 72.3], 58.2], ['tail', [72.3, 73.57], 52.2]];
const L7_TWO = [['nose', [13.79, 17.37], 66.2], ['cabin', [17.37, 28.96], 68.8], ['pax', [28.96, 42.62], 67.8], ['pax2', [42.62, 56.26], 65.2], ['boom', [56.26, 85.95], 58.2], ['tail', [85.95, 87.21], 52.2]];
const L7_TAP = [['nose', [13.79, 17.37], 66.2], ['cabin', [17.37, 28.96], 68.8], ['pax', [28.96, 42.62], 69.3], ['pax2', [42.62, 56.26], 69.3], ['taper', [56.26, 61.29], 66.2], ['boom', [61.29, 90.98], 58.2], ['tail', [90.98, 92.24], 52.2]];
const ZL7 = [{ img: 'one', mask: 'oneM', zones: Z7(L7_ONE, 1) }, { img: 'two', mask: 'twoM', zones: Z7(L7_TWO, 1) }, { img: 'tap', mask: 'tapM', zones: Z7(L7_TAP, 1) }];
for (const L of ZL7) for (const z of L.zones) if (z.key === 'pax2') { z.label = LAB7.pax; z.tint = 'pax'; }
const ON7 = (layer, keys) => keys.map(k => layer + '.' + k);
const ALL1 = ['nose', 'cabin', 'pax', 'boom', 'tail'], ALL2 = ['nose', 'cabin', 'pax', 'pax2', 'boom', 'tail'], ALL3 = ['nose', 'cabin', 'pax', 'pax2', 'taper', 'boom', 'tail'];
// a section lighting up: from 0 to 1 over 0.4 s at t
const UP7 = t => [[0, 0], [t, 0], [t + 0.4, 1]];
// a fix step's labels and tints: the old layer's go out before the pictures cross-fade (1.4-2.6 s), the new layer's come in
// after, so two layers' labels never stand on each other
const SWAP7 = (a, ka, b, kb) => Object.fromEntries([...ka.map(k => [a + '.' + k, [[0, 1], [1.0, 1], [1.35, 0]]]), ...kb.map(k => [b + '.' + k, [[0, 0], [2.65, 0], [3.0, 1]]])]);
const PAGE07A = { num: '07', short: 'Body', title: 'A body is a row of sections',
  picture: { w: 1300, le: 0, xle: 0, ppm: 142.45 },
  images: { one: 'body_j_y.webp', oneM: 'body_j_m.webp', two: 'body_pax2_y.webp', twoM: 'body_pax2_m.webp', tap: 'body_p2t_y.webp', tapM: 'body_p2t_m.webp' },
  planes: { body: { zl: ZL7 } },
  legend: [
    { icon: 'sw', color: '#7fd6a8', key: 'nose', def: 'from the engine\'s firewall to the windscreen' },
    { icon: 'sw', color: '#6fb2ff', key: 'cabin', def: 'the pilot\'s seat' },
    { icon: 'sw', color: '#b69cff', key: 'passenger bay', def: 'a row of seats each' },
    { icon: 'sw', color: '#5fd8e4', key: 'taper section', def: 'narrows the body, if you want one' },
    { icon: 'sw', color: '#ff92b4', key: 'boom', def: 'carries the tail' },
    { icon: 'sw', color: '#f3e27a', key: 'tail cone', def: 'closes the end' } ],
  steps: [
    { kind: 'show', name: 'Nose to tail', dur: 8, scene: 'body', plane: 'body', hand: { icon: 'none' }, ly: [1, 0, 0],
      keys: { zt: { '0.nose': UP7(0.6), '0.cabin': UP7(1.5), '0.pax': UP7(2.4), '0.boom': UP7(3.3), '0.tail': UP7(4.2) } } },
    { kind: 'fix', name: 'Add a passenger bay', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['one', 'two'] },
      keys: { zt: SWAP7(0, ALL1, 1, ALL2), slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 0: [[0, 1], [1.4, 1], [2.6, 0]], 1: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Add a taper section', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['off', 'on'] },
      keys: { zt: SWAP7(1, ALL2, 2, ALL3), slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 1: [[0, 1], [1.4, 1], [2.6, 0]], 2: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Back to one bay, no taper', dur: 6, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['plain', 'long'] },
      keys: { zt: SWAP7(2, ALL3, 0, ALL1), slider: [[0, 1], [1.0, 1], [2.6, -1]], ly: { 2: [[0, 1], [1.4, 1], [2.6, 0]], 0: [[0, 0], [1.4, 0], [2.6, 1]] } } } ] };

/* 07B - the reference section; 07C - the waist. The garage's own words (the Fuselage's "reference section" rows): roof height,
   keel height, waist height, half width, roof half-width. The frames ahead and aft take values DERIVED from it (measured: the keel
   moves the windscreen's foot and the cabin rings, the passenger and the boom rings stay; tools/ref_match/rings.js) - never
   "copied". The section is cut at z 1.5 m (world), in the cabin, where the body takes the reference section; the side views share
   07A's fixed frame, the cut at 26.1 % of the picture. Cards (through the join, from the handbook Cub (CLAIMS.md)): keel = keelY -1.15;
   kr = keelY -1.15 + roofHalfW 0.25; waist = waistY 0.4 (+ the registration's regC 0.15 -> -0.1: it sits 'metres above the waist',
   and at 0.15 over a raised waist it runs off the top of the boom; under the band it stays whole); wlow = waistY -0.25.
   Measured in the sections: above the waist the sides lean in to the roof, below it they drop straight to the keel's
   rounding - the body is widest from the waist down. The waist band (the Cub's black stripe) is painted along the waist. */
const SEC7 = {"j":{"d":"M352 40L269 41L247 44L242 48L238 74L220 225L218 364L220 386L225 404L235 418L252 426L275 430L302 431L358 431L385 430L408 426L425 418L435 404L440 386L442 364L440 225L420 58L418 48L413 44L391 41Z","w":0.065,"k":-0.624,"hx":0.368,"rx":0.305,"band":48.26},"keel":{"d":"M352 40L269 41L247 44L242 48L238 74L222 201L220 225L219 378L220 409L225 436L235 457L252 469L275 476L302 478L358 478L385 476L408 469L425 457L435 436L440 409L441 378L440 225L420 58L418 48L413 44L391 41Z","w":0.065,"k":-0.779,"hx":0.368,"rx":0.305,"band":48.26},"kr":{"d":"M343 40L295 41L281 44L277 48L220 225L219 378L220 409L225 436L235 457L252 469L283 476L358 478L385 476L408 469L425 457L435 436L440 409L441 378L440 225L383 48L379 44L374 42Z","w":0.065,"k":-0.779,"hx":0.367,"rx":0.202,"band":48.26},"waist":{"d":"M352 40L269 40L247 42L242 45L238 62L222 145L220 162L218 359L220 384L225 403L235 417L252 426L275 430L302 431L377 430L408 426L425 417L435 403L440 384L442 359L440 162L438 145L420 52L418 45L413 42Z","w":0.272,"k":-0.624,"hx":0.368,"rx":0.31,"band":42.52},"wlow":{"d":"M352 40L287 40L256 43L247 45L242 52L240 65L220 295L219 369L220 387L225 404L235 418L252 426L275 430L302 432L385 430L408 426L425 418L435 404L440 387L441 369L440 295L422 88L418 52L413 45L404 43Z","w":-0.17,"k":-0.625,"hx":0.368,"rx":0.302,"band":52.66}};
// the section's drawing: 300 units a metre, the centreline at x 330, 0 m at y 244 (sec7_data / gen7bc.py)
const SX = 330, SM = 300, SU = m => 244 - m * SM, AMB = '#f3c969', INK = '#d9d2c4';
const S7 = {
  ol: d => `<path d="${d}" fill="rgba(255,154,31,.16)" stroke="#efe7d8" stroke-width="4" stroke-linejoin="round"/>`,
  gh: d => `<path d="${d}" fill="none" stroke="#efe7d8" stroke-opacity=".38" stroke-width="2.5" stroke-dasharray="8 7"/>`,
  cl: `<line x1="${SX}" y1="20" x2="${SX}" y2="${SU(-0.84)}" stroke="#efe7d8" stroke-opacity=".3" stroke-width="2" stroke-dasharray="4 8"/>`,
  ah: (x, y, s) => `<path d="M${x} ${y}l${-15 * s} -8v16z" stroke="none"/>` };
// a height: a dashed line across the section, its name at the left; a width: an arrow out from the centreline (or across), its
// name at the right, clear of
// the section's widest box
const HGT7 = (i, key, m, label, hi) => `<g class="hb-sl z${i}-${key}${hi ? ' hi' : ''}"><line x1="${SX - 150}" x2="${SX + 125}" y1="${SU(m)}" y2="${SU(m)}" stroke="${hi ? AMB : INK}" stroke-width="3" stroke-dasharray="10 6"/><text x="${SX - 160}" y="${SU(m) + 9}" text-anchor="end">${label}</text></g>`;
const WID7 = (i, key, m, x, label, hi, both) => { const y = SU(m), x1 = SX + x * SM - 3, x0 = both ? SX - x * SM + 3 : SX, c = hi ? AMB : INK;
  return `<g class="hb-sl z${i}-${key}${hi ? ' hi' : ''}" stroke="${c}" fill="${c}"><line x1="${x0}" x2="${x1 - 8}" y1="${y}" y2="${y}" stroke-width="3"/>${S7.ah(x1, y, 1)}${both ? S7.ah(x0, y, -1) : `<circle cx="${SX}" cy="${y}" r="5" stroke="none"/>`}<text x="${Math.max(x1 + 18, SX + 0.4 * SM)}" y="${y + 9}" stroke="none">${label}</text></g>`; };
// 07B: the five measures of each card; hi = the one the step changes
const REF7 = (i, n, hi) => { const v = SEC7[n];
  return (i ? S7.gh(SEC7.j.d) : '') + S7.cl + S7.ol(v.d) + HGT7(i, 'roof', 0.68, 'roof height', hi === 'roof') + HGT7(i, 'waist', v.w, 'waist height', hi === 'waist') +
    HGT7(i, 'keel', v.k, 'keel height', hi === 'keel') + WID7(i, 'half', v.w - 0.14, v.hx, 'half width', hi === 'half') + WID7(i, 'rhalf', 0.58, v.rx, 'roof half-width', hi === 'rhalf'); };
const K7B = ['roof', 'waist', 'keel', 'half', 'rhalf'];
const PAGE07B = { num: '07', short: 'Body', title: 'One section shapes the whole body',
  picture: { w: 1300, le: 0, xle: 0, ppm: 142.45 },
  images: { j: 'body_j_y.webp', keel: 'body_keel_y.webp', kr: 'body_kr_y.webp' },
  planes: { sec: { sec: { vb: [700, 500], layers: [REF7(0, 'j'), REF7(1, 'keel', 'keel'), REF7(2, 'kr', 'rhalf')], side: ['j', 'keel', 'kr'], cut: 26.1 } } },
  legend: [
    { icon: 'dash', color: AMB, key: 'the cut', def: 'the cabin, where the body takes the reference section' },
    { icon: 'dash', color: INK, key: 'heights', def: 'the roof, the waist, the keel' },
    { icon: 'arr', color: INK, key: 'widths', def: 'centre to side: at the waist, and at the roof' },
    { icon: 'sw', color: '#e8962a', key: 'the other frames', def: 'follow it: change it and the whole body changes' } ],
  steps: [
    { kind: 'show', name: 'The reference section', dur: 9, scene: 'sect', plane: 'sec', hand: { icon: 'none' }, ly: [1, 0, 0],
      keys: { zt: Object.fromEntries(K7B.map((k, j) => ['0.' + k, UP7(0.8 + j * 0.9)])) } },
    { kind: 'fix', name: 'Deeper keel', dur: 7, scene: 'sect', plane: 'sec', hand: { icon: 'slider', ends: ['flat', 'deep'] },
      zon: [...ON7(0, K7B), ...ON7(1, K7B)],
      keys: { slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 0: [[0, 1], [1.4, 1], [2.6, 0]], 1: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Narrower roof', dur: 7, scene: 'sect', plane: 'sec', hand: { icon: 'slider', ends: ['wide', 'thin'] },
      zon: [...ON7(1, K7B), ...ON7(2, K7B)],
      keys: { slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 1: [[0, 1], [1.4, 1], [2.6, 0]], 2: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Back to the start', dur: 6, scene: 'sect', plane: 'sec', hand: { icon: 'slider', ends: ['start', 'new'] },
      zon: [...ON7(2, K7B), ...ON7(0, K7B)],
      keys: { slider: [[0, 1], [1.0, 1], [2.6, -1]], ly: { 2: [[0, 1], [1.4, 1], [2.6, 0]], 0: [[0, 0], [1.4, 0], [2.6, 1]] } } } ] };
// 07C: the waist line and the widest span of each card; the waist band pointed out on the side view
const WST7 = (i, n) => { const v = SEC7[n];
  return (i ? S7.gh(SEC7.j.d) : '') + S7.cl + S7.ol(v.d) + HGT7(i, 'waist', v.w, 'waist height', 1) + WID7(i, 'wide', v.w - 0.14, v.hx, 'widest', 0, 1); };
const K7C = ['waist', 'wide', 'band'];
const NOTE7 = n => [{ key: 'band', x: 62, y: SEC7[n].band, label: 'waist band', dn: 1 }];
const PAGE07C = { num: '07', short: 'Body', title: 'The waist is where the body is widest',
  picture: { w: 1300, le: 0, xle: 0, ppm: 142.45 },
  images: { j: 'body_j_y.webp', waist: 'body_waist_y.webp', wlow: 'body_wlow_y.webp' },
  planes: { sec: { sec: { vb: [700, 500], layers: [WST7(0, 'j'), WST7(1, 'waist'), WST7(2, 'wlow')], side: ['j', 'waist', 'wlow'], cut: 26.1, notes: [NOTE7('j'), NOTE7('waist'), NOTE7('wlow')] } } },
  legend: [
    { icon: 'dash', color: AMB, key: 'waist height', def: 'where the sides stop leaning in' },
    { icon: '', key: 'above the waist', def: 'the sides lean in to the roof' },
    { icon: '', key: 'below the waist', def: 'they drop straight to the keel: the widest part' },
    { icon: 'sw', color: '#16130f', key: 'waist band', def: 'the stripe painted along the waist' } ],
  steps: [
    { kind: 'show', name: 'The waist', dur: 8, scene: 'sect', plane: 'sec', hand: { icon: 'none' }, ly: [1, 0, 0],
      keys: { zt: { '0.waist': UP7(0.8), '0.wide': UP7(1.8), '0.band': UP7(2.8) } } },
    { kind: 'fix', name: 'Raise the waist', dur: 7, scene: 'sect', plane: 'sec', hand: { icon: 'slider', ends: ['mid', 'high'] },
      zon: [...ON7(0, K7C), ...ON7(1, K7C)],
      keys: { slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 0: [[0, 1], [1.4, 1], [2.6, 0]], 1: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Lower the waist', dur: 7, scene: 'sect', plane: 'sec', hand: { icon: 'slider', ends: ['low', 'high'] },
      zon: [...ON7(1, K7C), ...ON7(2, K7C)],
      keys: { slider: [[0, 1], [1.0, 1], [2.6, -1]], ly: { 1: [[0, 1], [1.4, 1], [2.6, 0]], 2: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Back to the middle', dur: 6, scene: 'sect', plane: 'sec', hand: { icon: 'slider', ends: ['low', 'mid'] },
      zon: [...ON7(2, K7C), ...ON7(0, K7C)],
      keys: { slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 2: [[0, 1], [1.4, 1], [2.6, 0]], 0: [[0, 0], [1.4, 0], [2.6, 1]] } } } ] };

/* 07D - each section sets its own length (the rows: Nose length, Cabin length "aft of the windscreen", bay length, taper
   length, Boom length, cone length). Cards: noseL = noseLen 0.48 -> 0.9 (cage; +0.29 m), nb = + boomLen 3.98 -> 4.8 (+0.56 m).
   Measured in the renders: the cabin and the wing stay where they are; a longer nose carries the engine forward, a longer boom
   carries the tail aft. Zones from cageBodyZones (zones.js / export7.py), each card its own mask. */
const L7D_J = [['nose', [13.79, 17.37], 66.2], ['cabin', [17.37, 28.96], 68.8], ['pax', [28.96, 42.62], 66.6], ['boom', [42.62, 72.3], 58.2], ['tail', [72.3, 73.57], 52.2]];
const L7D_N = [['nose', [10.66, 17.37], 66.2], ['cabin', [17.37, 28.96], 68.8], ['pax', [28.96, 42.62], 66.6], ['boom', [42.62, 72.3], 58.2], ['tail', [72.3, 73.57], 52.2]];
const L7D_NB = [['nose', [10.66, 17.37], 66.2], ['cabin', [17.37, 28.96], 68.8], ['pax', [28.96, 42.62], 66.6], ['boom', [42.62, 78.38], 58.2], ['tail', [78.38, 79.64], 52.2]];
const ZL7D = [{ img: 'one', mask: 'oneM', zones: Z7(L7D_J, 1) }, { img: 'nose', mask: 'noseM', zones: Z7(L7D_N, 1) }, { img: 'nb', mask: 'nbM', zones: Z7(L7D_NB, 1) }];
const PAGE07D = { num: '07', short: 'Body', title: 'Each section sets its own length',
  picture: { w: 1300, le: 0, xle: 0, ppm: 142.45 },
  images: { one: 'body_j_y.webp', oneM: 'body_j_m.webp', nose: 'body_noseL_y.webp', noseM: 'body_noseL_m.webp', nb: 'body_nb_y.webp', nbM: 'body_nb_m.webp' },
  planes: { body: { zl: ZL7D } },
  legend: [
    { icon: 'sw', color: '#7fd6a8', key: 'nose length', def: 'longer: the engine sits further forward' },
    { icon: 'sw', color: '#6fb2ff', key: 'cabin length', def: 'aft of the windscreen' },
    { icon: 'sw', color: '#b69cff', key: 'bay length', def: 'each passenger bay' },
    { icon: 'sw', color: '#ff92b4', key: 'boom length', def: 'longer: the tail sits further aft' },
    { icon: 'sw', color: '#f3e27a', key: 'cone length', def: 'the very end' } ],
  steps: [
    { kind: 'show', name: 'One length per section', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'none' }, ly: [1, 0, 0],
      keys: { zt: { '0.nose': UP7(0.6), '0.cabin': UP7(1.3), '0.pax': UP7(2.0), '0.boom': UP7(2.7), '0.tail': UP7(3.4) } } },
    { kind: 'fix', name: 'Longer nose', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['short', 'long'] },
      keys: { zt: SWAP7(0, ALL1, 1, ALL1), slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 0: [[0, 1], [1.4, 1], [2.6, 0]], 1: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Longer boom', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['short', 'long'] },
      keys: { zt: SWAP7(1, ALL1, 2, ALL1), slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 1: [[0, 1], [1.4, 1], [2.6, 0]], 2: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Back to the start', dur: 6, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['start', 'long'] },
      keys: { zt: SWAP7(2, ALL1, 0, ALL1), slider: [[0, 1], [1.0, 1], [2.6, -1]], ly: { 2: [[0, 1], [1.4, 1], [2.6, 0]], 0: [[0, 0], [1.4, 0], [2.6, 1]] } } } ] };

/* 07E - frames and pillars. A frame = the body's ring shape where two sections meet (the garage's rows: windscreen frame, cabin
   frame, passenger frame, boom frame, tail frame; the door-post frame is an expert row and is left out, as the user asked: from
   the windscreen to the cabin pillar straight). A pillar = the short band of skin there (cabPillarW, paxPillarW). Each frame row
   "follows" (null in the card: the value derived from the reference section) until it is unticked. Rings read with rings.js
   (world m): the windscreen's foot 2.298; the cabin pillar 1.308..1.240; the passenger pillar 0.046..-0.005; the tail pillar
   -2.715..-2.769. Bands under 1 % of the picture are drawn 1 % wide so they show. Cards: paxB = frPaxBotY -0.88 (follows:
   -0.656), pbt = + frPaxTopY 0.85 (follows: 0.678): the body holds its depth back to the passenger frame, then tapers into the
   boom (the boom frame still follows). */
const B7 = (c, w) => [+(c - Math.max(w, 1) / 2).toFixed(2), +(c + Math.max(w, 1) / 2).toFixed(2)];
const F7 = [['ws', B7(17.37, 0), 67.4, 'windscreen frame'], ['cab', B7(28.74, 1.04), 69.3, 'cabin frame'], ['pax', B7(42.33, 0.56), 63.9, 'passenger frame'], ['tail', B7(72.6, 0.59), 52.2, 'tail frame']];
const F7L = (ybPax) => F7.map(([key, x, yb, label]) => ({ key, x, yb: key === 'pax' ? ybPax : yb, label, tint: 'frame', row: { ws: 1, cab: 0, pax: 2, tail: 0 }[key] }));
const ZL7E = [{ img: 'one', mask: 'oneM', zones: F7L(63.9) }, { img: 'pb', mask: 'pbM', zones: F7L(66.6) }, { img: 'pbt', mask: 'pbtM', zones: F7L(66.6) }];
const K7E = ['ws', 'cab', 'pax', 'tail'];
const PAGE07E = { num: '07', short: 'Body', title: 'Each frame follows, until you untick it',
  picture: { w: 1300, le: 0, xle: 0, ppm: 142.45 },
  images: { one: 'body_j_y.webp', oneM: 'body_j_m.webp', pb: 'body_paxB_y.webp', pbM: 'body_paxB_m.webp', pbt: 'body_pbt_y.webp', pbtM: 'body_pbt_m.webp' },
  planes: { body: { zl: ZL7E } },
  legend: [
    { icon: 'sw', color: '#8fd3ff', key: 'frame', def: 'the body\'s shape where two sections meet; its pillar is the short band of skin there' },
    { icon: 'sw', color: '#8fd3ff', key: 'follows (ticked)', def: 'it takes its shape from the reference section' },
    { icon: 'sw', color: '#8fd3ff', key: 'own (unticked)', def: 'set its top, its waist or its bottom yourself' } ],
  steps: [
    { kind: 'show', name: 'Frames join the sections', dur: 8, scene: 'body', plane: 'body', hand: { icon: 'none' }, ly: [1, 0, 0],
      keys: { zt: { '0.ws': UP7(0.6), '0.cab': UP7(1.5), '0.pax': UP7(2.4), '0.tail': UP7(3.3) } } },
    { kind: 'fix', name: 'Passenger frame: own bottom', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['tick', 'own'] },
      keys: { zt: SWAP7(0, K7E, 1, K7E), slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 0: [[0, 1], [1.4, 1], [2.6, 0]], 1: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Passenger frame: own top', dur: 7, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['tick', 'own'] },
      keys: { zt: SWAP7(1, K7E, 2, K7E), slider: [[0, -1], [1.0, -1], [2.6, 1]], ly: { 1: [[0, 1], [1.4, 1], [2.6, 0]], 2: [[0, 0], [1.4, 0], [2.6, 1]] } } },
    { kind: 'fix', name: 'Ticked again: it follows', dur: 6, scene: 'body', plane: 'body', hand: { icon: 'slider', ends: ['tick', 'own'] },
      keys: { zt: SWAP7(2, K7E, 0, K7E), slider: [[0, 1], [1.0, 1], [2.6, -1]], ly: { 2: [[0, 1], [1.4, 1], [2.6, 0]], 0: [[0, 0], [1.4, 0], [2.6, 1]] } } } ] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE07A, { id: '07A', topic: 'build' }), Object.assign(PAGE07B, { id: '07B', topic: 'build' }), Object.assign(PAGE07C, { id: '07C', topic: 'build' }), Object.assign(PAGE07D, { id: '07D', topic: 'build' }), Object.assign(PAGE07E, { id: '07E', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE07A, PAGE07B, PAGE07C, PAGE07D, PAGE07E };
})();

/* 08 - Fin (series 3: how the fin is drawn in the garage). The garage's own words (tools/_cage_parts.js, part "Fin & rudder";
   tools/_cage_design.js, the "Tail stereotype" starter and FIN_ARCH):
     08A  the five stereotypes - Rounded, Straight taper, Swept, Broad slab, Tall & slender - each writes the whole tail (fin and
          tailplane: an outline and the size that goes with it) ONCE; the size rows and the expert rows reshape it from there.
     08B  the size rows: height (x the drawn), tip chord (of the root), sweep (deg, the post rakes), rudder chord (of the root).
     08C  three expert rows: the leading edge's root length (forward point), the corner sharpness (0 rounded .. 3 crisp, corner
          by corner), the mid row = the horn cut's line (finMidY: the rudder's top reaching forward over the fin, finCut 2).
   Cards: the handbook Cub (CLAIMS.md) through the join, one row changed each (fin/p/e_*.json). Measured through the join (spec.tail Sv,
   spec.controls.rudder.chord = the cut's area share):
     the Cub      Sv 0.983 m2, rudder 0.607      | height 1.3   Sv 1.233 | tip chord 0.5  Sv 0.838 | sweep 25 deg  Sv 0.991
     rudder chord 0.35 (from 0.207): rudder 0.731 | root forward 0.5  Sv 1.093 | all corners sharp 3  Sv 0.991
     horn cut lower (mid row -0.70): rudder 0.688 | higher (-0.36): rudder 0.578
     the stereotypes on the Cub: rudder 0.601 / 0.429 / 0.405 / 0.594 / 0.393 (Rounded / Straight / Swept / Broad / Tall).
   Pictures: quickshot side views, two fixed frames (A, the stereotypes: side [1.40, 3.90, -0.40, 2.22]; S, the rows:
   [1.40, 3.80, -0.40, 1.72]), keyed, 900 px wide, then cropped to the fin (S: x 14-92 %, y 4-92 %; A: x 14-92 %, y 5-93 %); the body fades out to the
   left (CSS mask). */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
// the pictures are cropped to the fin (frame S: x 14-92 %, y 4-92 % of the 900 px render): notes are written in the render's
// % and mapped here; a leader's length (cqw of the picture) grows with the crop
const CR8 = ns => ns.map(L => L.map(n => ({ ...n, x: +((n.x - 14) / 0.78).toFixed(2), y: +((n.y - 4) / 0.88).toFixed(2), h: n.h != null ? +(n.h / 0.78).toFixed(2) : n.h })));
const UP8 = t => [[0, 0], [t, 0], [t + 0.4, 1]];
// a row moved and moved back inside one step: the Cub, the change (1.4-2.4 s), held, then back (5.2-6.2 s)
const THERE8 = (k) => ({ 0: [[0, 1], [1.4, 1], [2.4, 0], [5.2, 0], [6.2, 1]], [k]: [[0, 0], [1.4, 0], [2.4, 1], [5.2, 1], [6.2, 0]] });
// its notes: the Cub's go out before each cross-fade and come back after it, the change's show only while it is held (no two
// layers' notes ever stand together, as SWAP7)
const NOTE8 = (k, key) => ({ ['0.' + key]: [[0, 1], [1.0, 1], [1.35, 0], [6.25, 0], [6.6, 1]], [k + '.' + key]: [[0, 0], [2.45, 0], [2.8, 1], [4.85, 1], [5.2, 0]] });
const KNOB8 = [[0, -1], [1.2, -1], [2.4, 1], [5.2, 1], [6.2, -1]];

const ST8 = [['rounded', 'Rounded'], ['straight', 'Straight taper'], ['swept', 'Swept'], ['broad', 'Broad slab'], ['tall', 'Tall & slender']];
const PAGE08A = { num: '08', short: 'Fin', title: 'A stereotype is a whole tail to start from',
  picture: { w: 702, le: 0, xle: 0, ppm: 1 },
  // every picture named in full: the packer and the game's media check find them by their names
  images: { rounded: 'finA_rounded_y.webp', straight: 'finA_straight_y.webp', swept: 'finA_swept_y.webp', broad: 'finA_broad_y.webp', tall: 'finA_tall_y.webp' },
  planes: { tail: { lay: { side: ST8.map(([k]) => k) } } },
  legend: [
    { icon: 'sw', color: '#f0b36a', key: 'stereotype', def: 'an outline and the size that goes with it, for the fin and the tailplane' },
    { icon: 'sw', color: '#f0b36a', key: 'picked once', def: 'the size rows and the expert rows reshape it from there' } ],
  steps: ST8.map(([k, name], i) => ({ kind: 'show', name, dur: 5, scene: 'tailp', plane: 'tail', hand: { icon: 'tiles', n: 5, on: i },
    ly: ST8.map((_, j) => j === i ? 1 : 0) })) };

// 08B notes, % of the picture (frame S), measured off each render
const N8B = [
  [{ key: 'height', x: 56.5, y: 20.5, label: 'height', dir: 'r', h: 6 }, { key: 'tip', x: 69.7, y: 31, label: 'tip chord', dir: 'r', h: 6 },
   { key: 'sweep', x: 37.2, y: 45, label: 'sweep', dir: 'l', h: 7 }, { key: 'rud', x: 59.2, y: 45, label: 'rudder chord', dir: 'r', h: 18 }],
  [{ key: 'height', x: 56.5, y: 8.4, label: 'height', dir: 'r', h: 11 }],   // past the beacon
  [{ key: 'tip', x: 66, y: 31, label: 'tip chord', dir: 'r', h: 6 }],
  [{ key: 'sweep', x: 44.6, y: 45, label: 'sweep', dir: 'l', h: 7 }],
  [{ key: 'rud', x: 52.6, y: 45, label: 'rudder chord', dir: 'r', h: 25 }] ];
const PAGE08B = { num: '08', short: 'Fin', title: 'The size rows reshape the whole fin',
  picture: { w: 702, le: 0, xle: 0, ppm: 1 },
  images: { j: 'finS_j_y.webp', h: 'finS_h13_y.webp', tip: 'finS_tip5_y.webp', sw: 'finS_sw25_y.webp', rud: 'finS_hg35_y.webp' },
  planes: { tail: { lay: { side: ['j', 'h', 'tip', 'sw', 'rud'], notes: CR8(N8B) } } },
  legend: [
    { icon: 'sw', color: '#f3c969', key: 'height', def: 'how tall, as a share of the drawn fin' },
    { icon: 'sw', color: '#f3c969', key: 'tip chord', def: 'the top\'s length, as a share of the root\'s' },
    { icon: 'sw', color: '#f3c969', key: 'sweep', def: 'how far the fin leans back' },
    { icon: 'sw', color: '#f3c969', key: 'rudder chord', def: 'the moving part\'s share of the root' } ],
  steps: [
    { kind: 'show', name: 'Four size rows', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'none' }, ly: [1, 0, 0, 0, 0],
      keys: { zt: { '0.height': UP8(0.6), '0.tip': UP8(1.4), '0.sweep': UP8(2.2), '0.rud': UP8(3.0) } } },
    { kind: 'fix', name: 'Taller', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['short', 'tall'] },
      keys: { zt: NOTE8(1, 'height'), slider: KNOB8, ly: THERE8(1) } },
    { kind: 'fix', name: 'Smaller tip', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['wide', 'narrow'] },
      keys: { zt: NOTE8(2, 'tip'), slider: KNOB8, ly: THERE8(2) } },
    { kind: 'fix', name: 'More sweep', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['upright', 'raked'] },
      keys: { zt: NOTE8(3, 'sweep'), slider: KNOB8, ly: THERE8(3) } },
    { kind: 'fix', name: 'Wider rudder', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['narrow', 'wide'] },
      keys: { zt: NOTE8(4, 'rud'), slider: KNOB8, ly: THERE8(4) } } ] };

// 08C notes: the leading edge at mid height, the tip's leading corner, the horn cut's line (left of the fin, one above the other)
const N8C = [
  [{ key: 'corner', x: 49.2, y: 24, label: 'corner', dir: 'l', h: 7 }, { key: 'horn', x: 46, y: 35.8, label: 'horn cut', dir: 'l', h: 10 },
   { key: 'le', x: 34.6, y: 50, label: 'leading edge', dir: 'l', h: 7 }],
  [{ key: 'le', x: 16, y: 58, label: 'leading edge', dir: 'up', h: 9 }],   // up, not left: on a phone a left label runs off the screen
  [{ key: 'corner', x: 48.1, y: 24, label: 'corner', dir: 'l', h: 7 }],
  [{ key: 'horn', x: 46, y: 43, label: 'horn cut', dir: 'l', h: 10 }],
  [{ key: 'horn', x: 46, y: 33, label: 'horn cut', dir: 'l', h: 10 }] ];
const PAGE08C = { num: '08', short: 'Fin', title: 'Expert rows move one point at a time',
  picture: { w: 702, le: 0, xle: 0, ppm: 1 },
  images: { j: 'finS_j_y.webp', le: 'finS_le3_y.webp', sh: 'finS_sh3_y.webp', lo: 'finS_mD2_y.webp', hi: 'finS_mU2_y.webp' },
  planes: { tail: { lay: { side: ['j', 'le', 'sh', 'lo', 'hi'], notes: CR8(N8C) } } },
  legend: [
    { icon: 'sw', color: '#f3c969', key: 'leading edge', def: 'its root can run forward along the body' },
    { icon: 'sw', color: '#f3c969', key: 'corner', def: 'each corner from rounded to crisp' },
    { icon: 'sw', color: '#f3c969', key: 'horn cut', def: 'where the rudder\'s top reaches forward over the fin' } ],
  steps: [
    { kind: 'show', name: 'One point at a time', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'none' }, ly: [1, 0, 0, 0, 0],
      keys: { zt: { '0.corner': UP8(0.6), '0.horn': UP8(1.4), '0.le': UP8(2.2) } } },
    { kind: 'fix', name: 'Longer leading edge', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['short', 'long'] },
      keys: { zt: NOTE8(1, 'le'), slider: KNOB8, ly: THERE8(1) } },
    { kind: 'fix', name: 'Sharp corners', dur: 8, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['round', 'sharp'] },
      keys: { zt: NOTE8(2, 'corner'), slider: KNOB8, ly: THERE8(2) } },
    { kind: 'fix', name: 'Move the horn cut', dur: 10, scene: 'tail', plane: 'tail', hand: { icon: 'slider', ends: ['low', 'high'] },
      keys: { zt: { '0.horn': [[0, 1], [1.0, 1], [1.35, 0], [9.05, 0], [9.4, 1]], '3.horn': [[0, 0], [2.45, 0], [2.8, 1], [4.25, 1], [4.6, 0]], '4.horn': [[0, 0], [5.65, 0], [6.0, 1], [7.65, 1], [8.0, 0]] }, slider: [[0, 0], [1.2, 0], [2.4, -1], [4.6, -1], [5.6, 1], [8, 1], [9, 0]],
              ly: { 0: [[0, 1], [1.4, 1], [2.4, 0], [8, 0], [9, 1]], 3: [[0, 0], [1.4, 0], [2.4, 1], [4.6, 1], [5.6, 0]], 4: [[0, 0], [4.6, 0], [5.6, 1], [8, 1], [9, 0]] } } } ] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE08A, { id: '08A', topic: 'build' }), Object.assign(PAGE08B, { id: '08B', topic: 'build' }), Object.assign(PAGE08C, { id: '08C', topic: 'build' }));
  if (typeof module !== 'undefined') module.exports = { PAGE08A, PAGE08B, PAGE08C };
})();

/* 09-12 - Piloting (series 4, its own accent: page.theme 'pilot'). Take-off and landing technique, told as a friend would.
   What the game simulates (flyDiy/src/core, read 2026-12-16; the claims table names the lines):
     the propeller's four effects - reaction torque, gyroscopic precession, P-factor, slipstream swirl on the tail
     (30_solver.js propMoments, PAR.propFx on by default; engines[i].sense +1 = clockwise from behind, the Cub's);
     every tyre's side force against its slip angle, and any other part scraping (30_solver.js ~4899-4957): a swerve on a
     taildragger grows by itself and ends in a ground loop; the tailwheel steered by the rudder (twMode 1, 0.5 x the rudder)
     and the rudder working in the propeller's wash.
   09A - the take-off, seen from above (03C's runway): the Cub rolls, the tail comes up at 3 s, the nose swings left; the right
         pedal catches it and it flies off. Feet off: the swing grows into a ground loop and a wingtip touches. */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis, SH = G.HANDBOOK_SHARED || (G.HANDBOOK_SHARED = {});
const TOP9 = { picture: { w: 1000, le: 0, xle: 0, ppm: 1 }, images: { top: 'cub_top.webp' }, planes: { top: { img: 'top' } } };
const PIV9 = '50% 28%';
// the roll from the threshold: the runway comes down the screen (plane widths)
const ROLL9 = [[0, 9.3], [0.8, 9.3], [2, 9.5], [3, 10.6], [4, 12.2], [5, 14.3], [6, 16.9], [7, 20], [8, 23.6], [9, 27.6]];
const SWING_DEF = { icon: 'arr', color: '#9fd2f5', key: 'swing', def: 'as the tail comes up, the propeller pulls the nose to the left' };
const PEDAL_DEF = { icon: 'sw', color: '#9fd2f5', key: 'right pedal', def: 'the rudder pushes the nose back' };
const LOOP_DEF = { icon: 'sw', color: '#ea6a4a', key: 'ground loop', def: 'a swing left alone grows until the plane spins round' };
const FEET9 = (on, name) => ({ kind: 'fix', dur: 4, scene: 'xwind', xwind: 'calm', plane: 'top', pivot: PIV9, verdictAt: 0.6, name, mark: on ? '→' : '→',
  hand: { icon: 'slider', ends: ['on', 'off'] }, keys: { rwy: [[0, 9.3]], slider: [[0, on ? 1 : -1], [0.8, on ? 1 : -1], [2.6, on ? -1 : 1]] } });
const PAGE09A = { num: '09', short: 'Take-off', theme: 'pilot', title: 'Catch the swing with your feet', ...TOP9,
  legend: [SWING_DEF, PEDAL_DEF, LOOP_DEF],
  steps: [
    { kind: 'good', name: 'Feet on the pedals', dur: 9, scene: 'xwind', xwind: 'calm', shadow: true, plane: 'top', pivot: PIV9, verdictAt: 6.8,
      ok: { at: 6.6, pos: 'r' }, hand: { icon: 'pedals' }, arc: [25, -19],
      keys: { rwy: [ROLL9, 'linear'], shadow: [[[0, [0, 0]], [6.2, [0, 0]], [9, [9, 15]]], 'ease-in'],
              pitch: [[0, 0], [3.0, 0], [3.7, -13], [4.5, -4], [5.1, 0]], arc: [[0, 0], [2.9, 0], [3.2, 1], [4.4, 1], [4.8, 0]], pedal: [[0, 0], [3.2, 0], [3.6, 1], [4.6, 1], [5.2, 0.2]] } },
    FEET9(false, 'Feet off the pedals'),
    { kind: 'bad', name: 'Feet off', dur: 9, scene: 'xwind', xwind: 'calm', shadow: true, plane: 'top', pivot: PIV9, verdictAt: 5.4,
      crash: { at: 5.2 }, fail: { at: 5.2, pos: 'r' }, hand: { icon: 'pedals' }, arc: [25, -19],
      keys: { rwy: [[[0, 9.3], [0.8, 9.3], [2, 9.5], [3, 10.6], [4, 11.8], [5, 12.6], [5.7, 12.9], [6.6, 13]], 'linear'],
              pitch: [[[0, 0], [3.0, 0], [3.6, -8], [4.2, -25], [4.7, -60], [5.2, -115], [5.7, -165], [6.2, -190], [6.6, -196]], 'linear'],
              move: [[[0, [0, 0]], [3.6, [0, 0]], [4.2, [-0.1, 0]], [4.7, [-0.35, 0.02]], [5.2, [-0.65, 0.06]], [5.7, [-0.9, 0.1]], [6.2, [-1.02, 0.12]], [6.6, [-1.05, 0.12]]], 'linear'],
              arc: [[0, 0], [2.9, 0], [3.2, 1], [5.0, 1], [5.3, 0]], pedal: [[0, 0]] } },
    FEET9(true, 'Feet back on the pedals') ] };
/* 09B - the landing, side view (06A's runway and picture: cub_side.webp is drawn level; pitch 0 = the picture's own three-point attitude,
   -11 = level, tail up; + = nose up). Good: a slow approach, the flare ends in the three-point attitude as the wheels touch, the roll-out. Bad:
   fast and level, the main wheels touch first; the tail drops (the centre of gravity is behind them), the wing's angle grows,
   the plane balloons, stalls and comes down hard: the legs give and it pitches onto its nose. The game: no rule for this - it comes out of the tyre and leg springs, the
   tail's contact and the wing's polar (30_solver.js ~4814, 1004-1021); a leg yields at 1.5 x its limit load. */
const SIDE9 = { picture: { w: 1551, le: 378, xle: 0.285, ppm: 216 }, wheels: '20.97% 96.62%', images: { side: 'cub_side.webp' }, planes: { cub: { img: 'side' } } };
const PIV9B = '20.97% 96.62%';
const THREE_DEF = { icon: 'sw', color: '#9fd2f5', key: 'three-point', def: 'the main wheels and the tailwheel touch together, the wing near its stall' };
const BOUNCE_DEF = { icon: 'sw', color: '#ea6a4a', key: 'bounce', def: 'fast on the main wheels, the tail drops and the wing lifts the plane back up' };
const SPEED9 = (fast, name) => ({ kind: 'fix', dur: 4, scene: 'flight', plane: 'cub', pivot: PIV9B, verdictAt: 0.6, name, mark: '→',
  hand: { icon: 'slider', ends: ['slow', 'fast'] }, keys: { pitch: [[0, -9]], slider: [[0, fast ? -1 : 1], [0.8, fast ? -1 : 1], [2.6, fast ? 1 : -1]] } });
const PAGE09B = { num: '09', short: 'Landing', theme: 'pilot', title: 'Land slow, on all three wheels', ...SIDE9,
  legend: [THREE_DEF, BOUNCE_DEF],
  steps: [
    { kind: 'good', name: 'Slow, three wheels', dur: 10, scene: 'ground', plane: 'cub', pivot: PIV9B, verdictAt: 5.8, ok: { at: 5.6, pos: 'r' }, hand: { icon: 'stick' },
      keys: { up: [[[0, -120], [3.4, -14], [4.2, 0]], 'ease-out'], pitch: [[[0, -9], [3.0, -8], [4.2, 0]], 'ease-in-out'],
              roll: [[[0, -304], [4.2, -136], [5, -112], [6, -95], [7, -85], [8, -81], [10, -80]], 'linear'], stick: [[0, 2], [3, 4], [4.2, 22], [10, 22]] } },
    SPEED9(true, 'Come in faster'),
    { kind: 'bad', name: 'Fast, on the mains', dur: 10, scene: 'ground', plane: 'cub', pivot: PIV9B, verdictAt: 5.7, dig: true, crash: { at: 5.5 }, fail: { at: 5.5, pos: 'r' }, hand: { icon: 'stick' },
      keys: { up: [[[0, -110], [3.6, 0], [4.1, -45], [4.7, -55], [5.2, -30], [5.5, 0], [5.75, 7], [10, 7]], 'ease-in-out'],   // the hard arrival: the legs give, it sinks
              pitch: [[[0, -11], [3.6, -11], [3.8, -2], [4.4, 4], [5.0, -3], [5.5, -13], [5.8, -19], [10, -19]], 'ease-in-out'],   // and pitches onto its nose
              roll: [[[0, -420], [3.6, -144], [4.7, -95], [5.5, -70], [6, -62], [7, -58], [10, -58]], 'linear'], stick: [[0, 0], [3.6, 4], [10, 4]] } },
    SPEED9(false, 'Come in slower') ] };
/* 10A - the nose-wheel landing, side view (06B's Cessna: c172_side.webp stands on all three wheels, pitch 0; the mains at 33.75%, the nose
   wheel at 14.02%, both at 89.17%; 1.64 m apart; the propeller's tip 0.33 m off the ground). Good: slow, the flare holds the nose up, the
   main wheels touch first and the nose wheel is held off and lowered as the speed goes. Bad: fast and flat, the nose wheel touches first,
   bounces, touches again, the nose leg folds and the propeller hits the runway (the pivot is then the nose wheel: the mains come down with
   it 12 deg nose-down). The game: no rule - the tyres' and legs' springs and the wing's polar; the nose fork is a gear member that yields
   in compression past 1.5 x its limit load and gives over its own travel (66_gen_cert.js leg.nose, 30_solver.js gear bracket ~1004). */
const SIDE10 = { picture: { w: 1551, le: 0, xle: 0, ppm: 187 }, wheels: '33.75% 89.17%', images: { c: 'c172_side.webp' }, planes: { c172: { img: 'c' } } };
const PIV10 = '33.75% 89.17%', PIV10N = '14.02% 89.17%';
const MAINS10_DEF = { icon: 'sw', color: '#9fd2f5', key: 'mains first', def: 'the nose held up, the main wheels touch, the nose wheel comes down as the speed goes' };
const NOSE10_DEF = { icon: 'sw', color: '#ea6a4a', key: 'nose first', def: 'fast and flat, the light nose leg takes the blow' };
const SPEED10 = (fast, name) => ({ kind: 'fix', dur: 4, scene: 'flight', plane: 'c172', pivot: PIV10, verdictAt: 0.6, name, mark: '→',
  hand: { icon: 'slider', ends: ['slow', 'fast'] }, keys: { pitch: [[0, fast ? 2 : -1]], slider: [[0, fast ? -1 : 1], [0.8, fast ? -1 : 1], [2.6, fast ? 1 : -1]] } });
const PAGE10A = { num: '10', short: 'Nose wheel', theme: 'pilot', title: 'Land on the main wheels, nose up', ...SIDE10,
  legend: [MAINS10_DEF, NOSE10_DEF],
  steps: [
    { kind: 'good', name: 'Mains first', dur: 10, scene: 'ground', plane: 'c172', pivot: PIV10, verdictAt: 7.0, ok: { at: 6.8, pos: 'r' }, hand: { icon: 'stick' },
      keys: { up: [[[0, -110], [3.2, -12], [4.0, 0]], 'ease-out'], pitch: [[[0, 1], [2.8, 2], [4.0, 7], [5.3, 6], [6.6, 0]], 'ease-in-out'],
              roll: [[[0, -304], [4.0, -140], [5, -114], [6, -96], [7, -86], [8, -81], [10, -80]], 'linear'],
              stick: [[0, 2], [2.8, 4], [4.0, 20], [5.3, 18], [6.6, 4], [10, 4]] } },
    SPEED10(true, 'Come in fast and flat'),
    { kind: 'bad', name: 'Nose first', dur: 10, scene: 'ground', plane: 'c172', pivot: PIV10N, verdictAt: 4.9, dig: true, crash: { at: 4.7 }, fail: { at: 4.7, pos: 'r' }, hand: { icon: 'stick' },
      keys: { up: [[[0, -110], [3.5, 0], [3.85, -9], [4.25, 0], [4.7, 11], [10, 11]], 'ease-in-out'],   // touch, rebound, touch, the leg folds
              pitch: [[[0, -2], [3.5, -2], [3.85, 1], [4.25, -3], [4.7, -12], [10, -12]], 'ease-in-out'],   // and the mains come down on it
              roll: [[[0, -420], [3.5, -150], [4.25, -110], [4.7, -92], [5.2, -84], [6, -80], [10, -80]], 'linear'], stick: [[0, 0], [10, 0]] } },
    SPEED10(false, 'Come in slower') ] };
/* 11A - the short take-off, side view (02A's strip and hedge, the Cub). Good: the tail comes up, the plane lifts off and climbs with the
   nose just high enough - the steepest climb - and clears the hedge. Bad: the nose pulled high from the start: the wing flies near its
   stall, its drag eats the power and the climb flattens; it hangs over the strip and flies into the hedge. The game: nothing named - the
   climb's angle is the power left over the drag (the polar, the induced drag, the propeller's thrust: 30_solver.js); the game measures
   no best-angle speed (its sheet's Vx is a fixed ratio of Vy) and grows no hedge at a strip's end (02A's note). */
const ROLL11 = [[0, 0], [0.5, 0], [2.1, 30], [3.6, 110], [5.1, 240], [6.6, 400], [9.05, 680], [12.4, 1062]];
const BEST_DEF = { icon: 'sw', color: '#9fd2f5', key: 'best climb', def: 'the nose just high enough: the steepest climb' };
const HANG_DEF = { icon: 'sw', color: '#ea6a4a', key: 'nose too high', def: 'the wing drags, the climb flattens' };
const NOSE11 = (up, name) => ({ kind: 'fix', dur: 4, scene: 'flight', plane: 'cub', pivot: PIV9B, verdictAt: 0.6, name, mark: up ? '↑' : '↓',
  hand: { icon: 'stick' }, keys: { pitch: [[[0, up ? -6 : 5], [0.8, up ? -6 : 5], [2.6, up ? 5 : -6]], 'ease-in-out'], stick: [[0, up ? 4 : 24], [0.8, up ? 4 : 24], [2.6, up ? 24 : 4]] } });
const PAGE11A = { num: '11', short: 'Short take-off', theme: 'pilot', title: 'Pull too high and it climbs less', ...SIDE9,
  legend: [BEST_DEF, HANG_DEF],
  steps: [
    { kind: 'good', name: 'Best climb', dur: 12.4, scene: 'ground', plane: 'cub', pivot: PIV9B, verdictAt: 9.4, ok: { at: 9.2, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: ROLL11, stick: [[0, 0], [1.8, 0], [2.3, -10], [4.0, -10], [4.4, 14], [5.2, 14], [5.8, 6]],
              pitch: [[0, 0], [2.2, 0], [3.0, -10], [4.1, -10], [4.9, -6]], up: [[0, 0], [4.3, 0], [5.5, -15], [6.9, -32], [9.05, -58], [12.4, -76]] } },
    NOSE11(true, 'Pull the nose higher'),
    { kind: 'bad', name: 'Nose too high', dur: 12.4, scene: 'ground', plane: 'cub', pivot: PIV9B, verdictAt: 9.0, dig: true, crash: { at: 8.75 }, fail: { at: 8.75, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: [[[0, 0], [0.5, 0], [2.1, 30], [3.6, 110], [5.1, 238], [6.6, 395], [8.1, 570], [8.75, 652], [9.0, 662], [9.3, 664]], 'linear'],
              stick: [[0, 0], [2.0, 0], [2.6, 18], [8.75, 26], [9.2, 4]],
              pitch: [[[0, 0], [3.0, 0], [3.8, 4], [4.6, 6], [8.75, 6], [9.3, -34], [12.4, -34]], 'ease-in-out'],   // hangs nose-high, then into the hedge
              up: [[[0, 0], [3.9, 0], [5.0, -9], [6.2, -15], [7.4, -18], [8.75, -18], [9.3, 0], [12.4, 0]], 'ease-in-out'] } },
    NOSE11(false, 'Lower the nose') ] };
/* 11B - the short landing, a field between two hedges (02B's glide scene, a size down). Good: slow and steep over the near hedge, onto the
   first part of the field, a short roll. Bad: fast: the plane floats just above the ground (the ground effect cuts the wing's drag:
   30_solver.js ~3819, McCormick), touches far down and rolls into the far hedge. The game: the float comes out of the ground effect and
   the speed; the brakes and the field's length are the game's own (club.spot is a spot-landing challenge, 73c_mission_run.js). */
const FIELD11 = { ground: 82, field: [68, 18], far: true };
const SLOW11_DEF = { icon: 'sw', color: '#9fd2f5', key: 'slow and steep', def: 'over the hedge, onto the first part of the field' };
const FLOAT11_DEF = { icon: 'sw', color: '#ea6a4a', key: 'too fast', def: 'the plane floats just above the ground and eats the field' };
const SPEED11 = (fast, name) => ({ ...SPEED9(fast, name) });
const PAGE11B = { num: '11', short: 'Short landing', theme: 'pilot', title: 'Short fields: arrive slow and steep', ...SIDE9,
  legend: [SLOW11_DEF, FLOAT11_DEF],
  steps: [
    { kind: 'good', name: 'Slow and steep', dur: 9, scene: 'glide', small: true, glide: FIELD11, plane: 'cub', pivot: PIV9B, verdictAt: 6.4, ok: { at: 6.2, pos: 'r' }, hand: { icon: 'stick' },
      keys: { path: [[[0, [102, 46]], [3.4, [72, 72]], [4.4, [62, 82]], [5.0, [55, 82]], [5.6, [50.5, 82]], [6.2, [48, 82]], [6.8, [47.2, 82]], [9, [47, 82]]], 'linear'],
              pitch: [[[0, -7], [3.6, -7], [4.4, 0], [9, 0]], 'ease-in-out'], stick: [[0, 6], [3.6, 6], [4.4, 22], [9, 22]] } },
    SPEED11(true, 'Come in faster'),
    { kind: 'bad', name: 'Too fast', dur: 9, scene: 'glide', small: true, glide: FIELD11, plane: 'cub', pivot: PIV9B, verdictAt: 7.2, dig: true, crash: { at: 7.0 }, fail: { at: 7.0, pos: 'r' }, hand: { icon: 'stick' },
      keys: { path: [[[0, [102, 58]], [2.6, [72, 71]], [3.4, [62, 79]], [4.6, [46, 80]], [5.6, [33, 81]], [6.2, [27, 82]], [6.7, [22, 82]], [7.0, [20, 82]], [9, [20, 82]]], 'linear'],
              pitch: [[[0, -11], [3.4, -10], [5.6, -8], [6.2, -7], [7.0, -7], [7.4, -34], [9, -34]], 'ease-in-out'], stick: [[0, 0], [3.4, 4], [5.6, 10], [9, 10]] } },
    SPEED11(false, 'Come in slower') ] };
/* 12A - the take-off on floats, side view on a lake (the handbook Cub on the official Cub-on-floats rows: tools/handbook/cub_floats_rows.json; the
   picture cut at the surface, pivot = the floats' step). Good: full power, stick back - the nose rises, the floats push water (the hump),
   then the stick eases forward: the floats climb onto the step, skim, the speed comes and the plane lifts off over the trees.
   Bad: the stick held back: the nose stays high, the floats stay at the hump, the speed never comes and the lake ends.
   The game: 32_hydro.js hydroPanels - planing (Savitsky), the step and the wake, the hump. MEASURED (2026-12-16, GATE HYDROTRIM's run,
   tools/hydro_trim_table.js, the stick held, calm, 542 kg): stick back 0.45 or full back -> not off the water in 90 s; eased to 0.15 ->
   off at 45 s, 504 m; the gate's own technique (back, then the step attitude) -> off at 54 s, 515 m. No bow wave (kWave 0), no spray. */
const FLOATS12 = { picture: { w: 1551, le: 0, xle: 0, ppm: 216 }, wheels: '38.7% 96.8%', images: { fl: 'cub_side_floats.webp' }, planes: { fl: { img: 'fl' } } };
const PIV12 = '38.7% 96.8%';
const STEP_DEF = { icon: 'sw', color: '#9fd2f5', key: 'on the step', def: 'the floats skim on their front half, like a speedboat' };
const HUMP_DEF = { icon: 'sw', color: '#ea6a4a', key: 'the hump', def: 'nose high, the floats push the water and the speed stops growing' };
const HOLD12 = (back, name) => ({ kind: 'fix', dur: 4, scene: 'flight', plane: 'fl', pivot: PIV12, verdictAt: 0.6, name, mark: back ? '↑' : '↓',
  hand: { icon: 'stick' }, keys: { pitch: [[[0, back ? 3 : 11], [0.8, back ? 3 : 11], [2.6, back ? 11 : 3]], 'ease-in-out'], stick: [[0, back ? 4 : 22], [0.8, back ? 4 : 22], [2.6, back ? 22 : 4]] } });
const PAGE12A = { num: '12', short: 'Floats', theme: 'pilot', title: 'Ease the nose down onto the step', ...FLOATS12,
  legend: [STEP_DEF, HUMP_DEF],
  steps: [
    { kind: 'good', name: 'Onto the step', dur: 12.4, scene: 'ground', water: true, dig: true, plane: 'fl', pivot: PIV12, verdictAt: 9.2, ok: { at: 9.0, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: [[[0, 0], [0.5, 0], [2, 15], [3.5, 45], [5, 95], [6.2, 170], [7.4, 270], [8.6, 400], [10, 560], [12.4, 860]], 'linear'],
              pitch: [[[0, 0], [0.6, 0], [2.0, 8], [3.4, 11], [4.3, 11], [5.3, 3], [7.6, 3], [8.4, 6], [12.4, 5]], 'ease-in-out'],
              up: [[[0, 7], [0.6, 7], [2, 6], [3.4, 5], [4.3, 5], [5.3, 1], [7.6, 0], [8.6, -10], [10, -34], [11, -48], [12.4, -60]], 'ease-in-out'],
              stick: [[0, 0], [0.4, 0], [1, 22], [4.2, 22], [5.0, 4], [7.4, 4], [8.0, 12], [12.4, 8]] } },
    HOLD12(true, 'Hold the stick back'),
    { kind: 'bad', name: 'Stuck at the hump', dur: 12.4, scene: 'ground', water: true, dig: true, plane: 'fl', pivot: PIV12, verdictAt: 11.8, crash: { at: 11.6 }, fail: { at: 11.6, pos: 'r' }, hand: { icon: 'stick' },
      keys: { roll: [[[0, 0], [0.5, 0], [2, 15], [3.5, 45], [5, 100], [6.5, 180], [8, 280], [9.5, 392], [10.8, 507], [11.6, 590], [11.8, 594]], 'linear'],
              pitch: [[[0, 0], [0.6, 0], [2.0, 8], [3.4, 11], [6, 12], [8, 11], [10, 12], [11.6, 11], [12.0, -16], [12.4, -16]], 'ease-in-out'],
              up: [[[0, 7], [0.6, 7], [2, 6], [3.4, 5], [11.6, 5], [12.0, 3], [12.4, 3]], 'ease-in-out'],
              stick: [[0, 0], [0.4, 0], [1, 22], [11.6, 22], [12.0, 4]] } },
    HOLD12(false, 'Ease the stick forward') ] };
  (G.HANDBOOK_PAGES || (G.HANDBOOK_PAGES = [])).push(Object.assign(PAGE09A, { id: '09A', topic: 'fly' }), Object.assign(PAGE09B, { id: '09B', topic: 'fly' }), Object.assign(PAGE10A, { id: '10A', topic: 'fly' }), Object.assign(PAGE11A, { id: '11A', topic: 'fly' }), Object.assign(PAGE11B, { id: '11B', topic: 'fly' }), Object.assign(PAGE12A, { id: '12A', topic: 'fly' }));
  if (typeof module !== 'undefined') module.exports = { PAGE09A, PAGE09B, PAGE10A, PAGE11A, PAGE11B, PAGE12A };
})();

// boot_hb.js - THE BUILDER'S HANDBOOK ON THE LOADING SCREEN (BUILDERS-HANDBOOK-1, 2026-12-16)
//
// The user's brief: "Screens that could be shown during loading, explaining the basics of airplane design ... for
// people who try to get an airplane off the ground, rather than studying aerodynamics." It takes the place of the
// carousel's cards, hidden since G3589 ("we'll redo that properly at some point").
//
// HANDBOOK-5 (20 Dec): this file is the last of handbook.<h8>.js, the handbook's own file beside the page, asked for by
// hb_loader.js with an ASYNC tag (index.html carries none of it: GATE MEDIA's 7 MiB). It may therefore run after the
// first screen came up, or after the loading is over: it joins the screen showing (not the settings one) and does
// nothing when none is; the lessons hidden, the file is not fetched until 'show lessons' (this file then takes the
// loader's button over). In dev.html the sources are tagged one by one, right after boot.js. A fault here never touches the boot.
// window.HANDBOOK is the page kit (handbook.js), window.HANDBOOK_PAGES the chapters (page*.js, each pushes its own),
// each a stand-alone loop of CSS animations (transform and opacity only: the compositor plays them while a build
// step holds the main thread). What this file does:
//   - each time the screen comes up (BOOT.onShow; the page's first screen at once), it shows ONE chapter: a random
//     one this browser has not seen yet (flydiy.hb.seen; all seen -> the list starts over). A chapter counts as seen
//     once it was on screen for MIN_MS, or picked by hand;
//   - the picker (#bootHbPick, bottom right): the previous / next chapter, the chapter's number and topic;
//   - the screen lifts (BOOT.onHide): the chapter is taken out of the page, so nothing animates under the game;
//   - while a chapter shows, #boot carries .hbOn: the progress is ONE line (the user, 16 Dec: "keep only the global
//     bar, not the detailed bars. Ensure you keep showing progress when loading, feedback about activity is
//     important, but in a single line") - handbook.css hides #bootWhy, #bootTick, the shaders' block and the card.
// The pictures are media/handbook/<name>.webp (the pages name them bare): the shown chapter's, loaded and decoded before
// it shows (prepare), and the next one's behind it. A changed picture takes a NEW NAME (sw.js keeps media/ by name). Not on the settings screen (a few seconds, the pictures of the scene stay).
// HANDBOOK-4 (the user, 20 Dec: "an option for not showing the tutorial, that would be remembered during the loading screens. In this
// case, we go back to the backgrounds"): 'hide lessons' by the picker, 'show lessons' in its place afterwards, and the same choice on the
// graphics menu's Interface page; kept in flydiy.hb.off. Hidden, the loading screen is the one without the handbook, its full progress too.
// Off with ?handbook=0 (and in GATE UISMOKE's vm, which has no #bootHb).
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : null;
  const doc = typeof document !== 'undefined' ? document : null;
  const B = W && W.BOOT, K = W && W.HANDBOOK, ALL = (W && Array.isArray(W.HANDBOOK_PAGES)) ? W.HANDBOOK_PAGES : [];
  // HANDBOOK-7 (the user, 23 Dec: "The tuto for the labs should only concern building, not piloting"): every chapter says
  // its topic (page*.js: topic 'build' | 'fly'); in the Lab - the garage-only boots, FLYDIY_MODE 'garage' (the welcome's
  // "Garage only", the phone always) or the profile's garage boot - the deck is the 'build' chapters alone. Read at each
  // screen (deck()): the mode is chosen after this file may have run
  const lab = () => { try { return W.FLYDIY_MODE === 'garage' || !!(W.PROFILE && W.PROFILE.is && W.PROFILE.is('boot', 'garage')); } catch (e) { return false; } };
  const deckOf = inLab => (inLab ? ALL.filter(p => p.topic === 'build') : ALL);
  let PAGES = deckOf(lab());
  const $ = id => (doc && doc.getElementById) ? doc.getElementById(id) : null;
  const host = $('bootHb'), boot = $('boot');
  let off = false; try { off = /[?&]handbook=0\b/.test(W.location.search); } catch (e) {}
  if (!B || !B.hasUI || !K || !host || !boot || !ALL.length || off) return;

  const BASE = 'media/handbook/', SKEY = 'flydiy.hb.seen', OKEY = 'flydiy.hb.off', MIN_MS = 8000;
  const now = () => ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now());
  let store = null; try { store = W.localStorage; } catch (e) {}
  const seenList = () => { try { const v = JSON.parse((store && store.getItem(SKEY)) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const markSeen = id => { const s = seenList(); if (s.indexOf(id) < 0) { s.push(id); try { if (store) store.setItem(SKEY, JSON.stringify(s)); } catch (e) {} } };

  host.innerHTML = '<div class="bootHbPage"></div><div id="bootHbPick"><button type="button" class="hbPrev" aria-label="previous chapter">&#8249;</button>' +
    '<span class="hbWhich"><span class="hbTopic"></span><span class="hbN"></span></span><button type="button" class="hbNext" aria-label="next chapter">&#8250;</button><button type="button" class="hbHide">hide lessons</button></div>';
  // the 'show lessons' button: hb_loader.js's when the lessons were hidden at boot (HANDBOOK-5), else made here
  let back = $('bootHbShow');
  if (!back) { back = doc.createElement('button'); back.type = 'button'; back.id = 'bootHbShow'; back.textContent = 'show lessons'; back.hidden = true; host.after(back); }
  let hid = false; try { hid = !!store && store.getItem(OKEY) === '1'; } catch (e) {}
  // WS-775 (A0 28 Dec, the HP at 1280 x 593): the chapter keeps clear of the progress panel by its MEASURED height - the
  // panel grows (the shaders' count, two ticker lines, the music, CONTINUE ANYWAY) and a fixed 112 px let the legend
  // ("mains first ... nose first") fall on its lines. #boot's --hbPanelH: the panel's top to the screen's bottom, in px
  // (handbook.css reads it, desktop only); kept by a ResizeObserver and the window's resize
  { const panel = $('bootPanel');
    const fit = () => { try { const b = boot.getBoundingClientRect(), p = panel.getBoundingClientRect(); const h = Math.round(b.bottom - p.top);
      if (h > 0 && h < b.height) boot.style.setProperty('--hbPanelH', h + 'px'); } catch (e) {} };
    if (panel) { try { if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(panel); } catch (e) {}
      if (W.addEventListener) W.addEventListener('resize', fit); fit(); } }
  let pageEl = host.firstElementChild; const topic = host.querySelector('.hbTopic'), count = host.querySelector('.hbN');
  let cur = -1, shownAt = 0, manual = false;

  // the chapter on screen long enough (or picked by hand) is seen
  function settle() { if (cur >= 0 && (manual || now() - shownAt >= MIN_MS)) markSeen(PAGES[cur].id); }
  // a random chapter not seen yet; all seen: the list starts over (the one just shown is not dealt again)
  function pick() {
    const s = seenList();
    let pool = PAGES.map((p, i) => i).filter(i => s.indexOf(PAGES[i].id) < 0 && i !== cur);
    if (!pool.length) { try { if (store) store.setItem(SKEY, '[]'); } catch (e) {} pool = PAGES.map((p, i) => i).filter(i => i !== cur); }
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : 0;
  }
  const wrap = i => ((i % PAGES.length) + PAGES.length) % PAGES.length;

  // A CHAPTER IS BUILT OUTSIDE THE PAGE AND SHOWN WHOLE (HANDBOOK-2, the user, 18 Dec: "the picture of the plane is not yet
  // loaded when the animation beginning, with an empty plane"): render() into an element that is not in the document (its
  // ids and keyframes are the same from one chapter to the next, so two never stand in the page together), every picture
  // of it loaded and decoded, and only then does it take the page's place: its animations start at that moment, at 0.
  const isIn = m => m.complete && m.naturalWidth > 0;
  const loaded = m => (m.decode ? m.decode().then(() => true, () => isIn(m)) : new Promise(r => { if (isIn(m)) r(true); else { m.onload = () => r(true); m.onerror = () => r(false); } }));
  function prepare(i, low) {
    const p = PAGES[i], im = {}, el = doc.createElement('div'), c = { i, el, ready: false, dead: false };
    el.className = 'bootHbPage';
    for (const k in (p.images || {})) im[k] = (window.FLYDIY_ADDR ? window.FLYDIY_ADDR(BASE + p.images[k]) : BASE + p.images[k]);   // (PICADDR: the one address)
    // each file once, first and by itself: the masks are css (no <img> of their own), and the priority is said here
    const first = Object.keys(im).map(k => { const m = new W.Image(); m.decoding = 'async'; try { m.fetchPriority = low ? 'low' : 'high'; } catch (e) {} m.src = im[k]; return m; });
    c.keep = first;
    c.done = Promise.all(first.map(loaded)).then(ok => {
      if (ok.some(x => !x)) throw new Error('a picture did not load');
      K.render(el, Object.assign({}, p, { images: im }));
      const all = Array.from(el.querySelectorAll('img'));
      all.forEach(m => { m.decoding = 'sync'; });   // painted with the rest of the chapter, never a frame later
      return Promise.all(all.map(loaded));
    }).then(ok => { if (ok.some(x => !x)) throw new Error('a picture did not load'); c.ready = true; return c; })
      .catch(e => { c.dead = true; if (typeof console !== 'undefined') console.warn('handbook ' + p.id + ': ' + (e && e.message)); return c; });
    return c;
  }
  let up = false, want = null, next = null, tries = 0, nextT = 0, upAt = 0;
  // FROM THE PICTURE TO THE PICTURE WITH A CHAPTER OVER IT (the user, 19 Dec: "first show the normal image, as before, waiting
  // for everything to have loaded, then transition into it, ensuring that the background picture is the same"): the loading
  // picture first, on its own for PIC_MS at least; the carousel stands still from then on (boot.js _cardHold), so the picture the chapter
  // fades in over is the one that was there; handbook.css fades the dark and the chapter in (.hbIn)
  const PIC_MS = 1500, PIC_MAX = 6000;
  const pic = () => { const f = B._shotWant, m = f && f.firstElementChild; return m && m.getAttribute && m.getAttribute('src') ? m : null; };
  function pictureFirst() {
    const t0 = now();
    return new Promise(res => { (function look() {
      if (!up) return res();
      const m = pic(), t = now();
      if (t - upAt >= PIC_MS && (!m || isIn(m) || t - t0 > PIC_MAX)) { B._cardHold = true; return res(); }
      setTimeout(look, 100);
    })(); });
  }
  function show(c, byHand) {
    settle();
    want = null; tries = 0; cur = c.i; manual = !!byHand; shownAt = now();
    c.el.classList.add(host.hidden ? 'hbIn' : 'hbSwap');
    pageEl.replaceWith(c.el); pageEl = c.el;
    const p = PAGES[cur];
    topic.textContent = p.num + ' \u00b7 ' + p.short; count.textContent = (cur + 1) + ' / ' + PAGES.length;
    host.hidden = false; boot.classList.add('hbOn');
    if (byHand) markSeen(p.id);
    // the one after it, ahead of time (low priority, two or three small files): the next screen, or the picker's next
    clearTimeout(nextT); nextT = setTimeout(() => { if (!next) next = prepare(byHand ? wrap(cur + 1) : pick(), true); }, 1500);
  }
  // until the chapter is whole the screen stays as it is: the loading picture, or the chapter before it
  function open(i, byHand) {
    i = wrap(i);
    if (!up) { up = true; upAt = now(); boot.classList.add('hbLine'); }
    const c = next && next.i === i && !next.dead ? next : prepare(i, false);
    next = null; want = c;
    const over = host.hidden ? Promise.all([c.done, pictureFirst()]) : c.done;   // a chapter after another one: at once
    if (c.ready && !host.hidden) { show(c, byHand); return; }
    over.then(() => {
      if (want !== c || !up) return;   // another chapter was asked for, or the screen has lifted
      if (c.ready) show(c, byHand);
      else if (++tries < 3) open(pick(), false);   // a picture is missing: another chapter, never this one without its plane
      else { want = null; B._cardHold = false; boot.classList.remove('hbLine'); }   // none to be had: the loading screen as it was
    });
  }
  function close() {
    settle(); up = false; want = null; cur = host.hidden ? cur : -1; clearTimeout(nextT);
    pageEl.innerHTML = ''; host.hidden = true; boot.classList.remove('hbOn', 'hbLine'); B._cardHold = false;
  }
  const step = d => open((want ? want.i : cur) + d, true);
  host.querySelector('.hbPrev').addEventListener('click', () => step(-1));
  host.querySelector('.hbNext').addEventListener('click', () => step(1));

  // the chapter made ready under the last screen, if there is one
  // the deck for this screen (HANDBOOK-7): the Lab's or the whole; a change of deck drops the indices of the old one
  function deck() { const d = deckOf(lab()); if (d.length && (d.length !== PAGES.length || d.some((p, i) => p !== PAGES[i]))) { if (!host.hidden) close(); PAGES = d; cur = -1; next = null; want = null; } }
  const deal = () => { deck(); back.hidden = !hid; if (hid || !PAGES.length) close(); else open(next && !next.dead ? next.i : pick(), false); };
  let screen = null;   // the set on screen: null = none up
  B.onShow = set => { screen = set || 'boot'; if (set === 'settings') { close(); back.hidden = true; } else deal(); };
  B.onHide = () => { screen = null; back.hidden = true; close(); };
  // the one door of the choice: the two buttons and the menu's row (gfx_settings 'lessons') both end here
  function setOff(v, fromMenu) {
    v = !!v; if (v === hid) return hid;
    hid = v; try { if (store) { if (v) store.setItem(OKEY, '1'); else store.removeItem(OKEY); } } catch (e) {}
    if (screen && screen !== 'settings') deal();
    if (!fromMenu && W.GFX && W.GFX.set) { try { W.GFX.set('lessons', v ? 'off' : 'on'); } catch (e) {} }
    return hid;
  }
  host.querySelector('.hbHide').addEventListener('click', () => setOff(true));
  back.addEventListener('click', () => setOff(false));
  B.hb = { setOff, off: () => hid, open, close, prepare, get pages() { return PAGES; }, all: ALL, inLab: lab, current: () => (host.hidden || cur < 0 ? null : PAGES[cur].id) };
  // A SCREEN ALREADY UP (HANDBOOK-5: the file arrives when it arrives): the page's first screen, or any later one - join
  // it (the settings screen shows no lesson); none up: nothing, the next BOOT.show deals
  if (B.state !== 'gone' && !boot.hidden && !boot.classList.contains('gone')) {
    screen = B.set || 'boot';
    if (screen === 'settings') back.hidden = true; else deal();
  } else back.hidden = true;
})();

//# sourceURL=handbook.js
