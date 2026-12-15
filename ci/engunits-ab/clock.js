// the A/B's clock (node --require): stopped in the load door's child, so what turns with the time (the rotating beacon, _cage_light.js
// nowSec) stands the same in both trees. _scene_headless.js gives the page process.hrtime; the core's own timers read performance
if (process.argv.includes('--child')) { process.hrtime.bigint = () => 1000000000n; Object.defineProperty(globalThis.performance, 'now', { value: () => 1000, configurable: true }); }
