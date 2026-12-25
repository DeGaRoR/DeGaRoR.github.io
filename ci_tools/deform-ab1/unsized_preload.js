// DIAG ONLY (Deform 25 Dec): every build in this process (and its children, via NODE_OPTIONS) flies UNSIZED - the card's
// spec.sizing ignored (genSizeMapSet(null)) - to tell a red the sizing moved from one something else moved
const path = require('path');
const C = require(path.join(process.cwd(), 'tools', 'flight_core.js'));
C.genSizeMapSet(null);
