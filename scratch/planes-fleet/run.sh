#!/bin/bash
# The fleet-reds cause probes (* Planes · fleet fixes, 8 Dec). Run from the repo root; prints to stdout.
#   bash scratch/planes-fleet/run.sh boom|tail|load|sink|d1|arch
# A scratch branch: never merged.
S=scratch/planes-fleet
git fetch -q --unshallow 2>/dev/null || true
cores(){ mkdir -p fc; for s in "$@"; do [ -s fc/fc_$s.js ] || git show $s:flyDiy/tools/flight_core.js > fc/fc_$s.js || echo "NO CORE $s"; done; }
case "$1" in
  boom) node $S/boom_probe.js flyDiy ;;
  tail) L="adc53b25b af8116aa9 c2ac56b39 e0457618d 1bcd01d3e b25872b51 ebc4c9edd e79a114d8 491c8afa1"; cores $L
        node $S/tail_probe.js $(for s in $L; do echo fc/fc_$s.js; done) ;;
  load) L="1bcd01d3e b25872b51 491c8afa1"; cores $L
        UNDO_B50=1 node $S/load_probe.js $(for s in $L; do echo fc/fc_$s.js; done) ;;
  sink) git fetch -q origin claude/planes-wreck-sinks && rm -rf ../wreck && git worktree add -f -q ../wreck FETCH_HEAD &&
        node $S/sink_trace.js "$(cd ../wreck/flyDiy/tools && pwd)" cub ;;
  d1) node $S/boom_d1_probe.js flyDiy ;;
  arch) node $S/arch_trace.js flyDiy/tools chinook 12; node $S/arch_trace.js flyDiy/tools caravan 40 ;;
  members) node $S/arch_members.js flyDiy/tools chinook 1; node $S/arch_trace2.js flyDiy/tools chinook 1 ;;
  bisect) bash $S/arch_bisect.sh e6f28a133 c628c9d99 9037bee8f 0913813b1 7a9cd07be e1d95d616 f42c38308 0218a86d3 fe9a3808f 2bb926d68 7bd79d312 623959b04 b2fdfedf6 ;;
  ab) node $S/arch_ab.js flyDiy/tools chinook; node $S/arch_ab.js flyDiy/tools caravan ;;
  cmp) node $S/chinook_cmp.js flyDiy/tools ;;
  eyelamp) node $S/eye_lamp_run.js flyDiy ;;
esac
