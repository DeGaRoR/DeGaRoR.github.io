#!/bin/bash
S=/tmp/claude-0/s/234689479037/scratchpad; Q=$S/qp; P=$S/lsp; w=$1; part=$2
cd $S/$w/flyDiy; a=$(date -u +%FT%TZ)
# one process per build (a certificate's memory), resumable
while IFS= read -r f; do
  k=$(echo -n "$f" | md5sum | cut -c1-10); o=$Q/fl_${w}_$k.json
  [ -s $o ] && continue
  node --max-old-space-size=4000 $Q/pc6lock_probe.js hash "$f" > $o.tmp 2> $Q/fl_${w}_$k.err < /dev/null && mv $o.tmp $o
done < <(cat $P/fpart_$part)
echo "$w part $part | exit 0 | $a | $(date -u +%FT%TZ)" >> $Q/steps.txt
