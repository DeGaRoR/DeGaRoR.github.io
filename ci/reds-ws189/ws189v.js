// REDS probe (never to land): preloaded by NODE_OPTIONS=--require; WS189V picks the side-law variant, the trace goes to WS189OUT
if (process.env.WS189V) globalThis.FLYDIY_WS189V = +process.env.WS189V;
if (process.env.WS189K) globalThis.FLYDIY_WS189K = +process.env.WS189K;
if (process.env.WS189P) globalThis.FLYDIY_WS189P = +process.env.WS189P;
if (process.env.WS189D) globalThis.FLYDIY_WS189D = +process.env.WS189D;
if (process.env.WS189C) globalThis.FLYDIY_WS189C = +process.env.WS189C;
globalThis.FLYDIY_WS189T = { n: 0, fyMax: 0, at: null };
process.on('exit', () => { try { require('fs').appendFileSync(process.env.WS189OUT || '/tmp/ws189t.txt', 'V' + (process.env.WS189V || 0) + ' K' + (process.env.WS189K || '-') + ' C' + (process.env.WS189C || '-') + ' P' + (process.env.WS189P || '0') + ' d0' + (process.env.WS189D || '-') + ' D' + (process.env.DRIFT || '-') + ' pid ' + process.pid + ' ' + JSON.stringify(Object.assign({}, globalThis.FLYDIY_WS189T, { q: undefined })) + '\n'); } catch (e) {} });
