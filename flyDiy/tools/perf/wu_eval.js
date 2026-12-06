// REVEAL-HITCH: the hook's records (wu_hook.js) and the recorder's reveal mark
(() => ({ wu: window.__WU || null, revealAt: window.FLIGHT_REC && window.FLIGHT_REC.header ? (window.FLIGHT_REC.header() || {}).revealAt : null, now: performance.now() }))()
