// REDS (never to land): preloaded by NODE_OPTIONS=--require, sets the solver's AEROSTEP K for this process and its children
if (process.env.AEROK) globalThis.FLYDIY_AEROSTEP = +process.env.AEROK;
