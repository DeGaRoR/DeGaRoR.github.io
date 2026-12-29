#!/bin/bash
# REDS count runner (c30tv, 30 Dec night: the TV2b tree d8d0841379 (tv2b-src2, sources: each list builds first, never committed), every gate with no read verdict on TV2b yet, A0 30 Dec). From the REPO ROOT: bash ci/c30tv/run.sh <N = worker number> <abs out dir>
# Runs every line of ci/c30tv/c30tv-W<N>.txt in order (each from flyDiy/), one log a line, and keeps summary.txt:
# each line's exit, every GATE line and every FAIL row word for word; at the end one row per gate of the list
# (PASS / FAIL / NO VERDICT = no GATE line) and one per DERIVED aeroplane. Never commits anything under flyDiy/.
N="$1"; OUT="$2"; L="ci/c30tv/c30tv-W$N.txt"
[ -f "$L" ] && [ -n "$OUT" ] || { echo "usage: bash ci/c30tv/run.sh <N> <abs out dir>  (from the repo root)"; exit 2; }
mkdir -p "$OUT"; S="$OUT/summary.txt"; START="${START:-1}"
[ "$START" = 1 ] && echo "c30tv-W$N HEAD $(git rev-parse HEAD) start $(date -u +%FT%TZ)" > "$S"
i=0
while IFS= read -r cmd; do
  case "$cmd" in ''|'#'*) continue;; esac
  i=$((i+1)); if [ "$i" -lt "$START" ]; then case "$cmd" in *writeFileSync*run_gates_long*) ( cd flyDiy && bash -c "$cmd" ) > /dev/null 2>&1 ;; esac; continue; fi
  echo "== line $i start $(date -u +%T): ${cmd:0:220}" >> "$S"
  ( cd flyDiy && bash -c "$cmd" ) > "$OUT/line$i.log" 2>&1; rc=$?
  echo "   line $i exit $rc $(date -u +%T)" >> "$S"
  grep -hE "^GATE [A-Z0-9_-]+|^\s+FAIL|^## (DERIVED|exit)|^[A-Z0-9_-]+ +(PASS|FAIL|SKIP[A-Z-]*|TIMEOUT|CUT|CRASH)\b|Killed|out of memory" "$OUT/line$i.log" | cut -c1-500 >> "$S"
done < "$L"
# one row per gate: its own GATE line(s) from the logs, else NO VERDICT
echo "== per gate (c30tv-W$N, $(date -u +%T))" >> "$S"
P=0; F=0; V=0
for g in $(grep -oE -- "--only=[A-Z0-9_,-]+" "$L" | cut -d= -f2 | tr ',' '\n'); do
  v=$(cat "$OUT"/line*.log 2>/dev/null | grep -hE "^GATE $g(:| \[)" | sed -E 's/^GATE [^:]*: //' | sort | uniq -c | tr '\n' ';')
  if [ -z "$v" ]; then echo "$g NO VERDICT (no GATE line)" >> "$S"; V=$((V+1));
  elif echo "$v" | grep -qiE "SKIP|TIMEOUT|CUT"; then echo "$g NOT READ (skipped / timed out: never a pass) $v" >> "$S"; V=$((V+1));
  elif echo "$v" | grep -q FAIL; then echo "$g FAIL $v" >> "$S"; F=$((F+1));
  else echo "$g PASS $v" >> "$S"; P=$((P+1)); fi
done
D=$(cat "$OUT"/line*.log 2>/dev/null | grep -A100000 -hE "^## DERIVED" | awk '/^## DERIVED/{n=$3} /^## exit/{print n, ($3==0?"PASS":"FAIL (exit " $3 ")")}')
[ -n "$D" ] && { echo "== DERIVED, a row per aeroplane" >> "$S"; echo "$D" >> "$S"; }
echo "REDS C30TV W $N DONE $(date -u +%T): PASS $P / FAIL $F / NO VERDICT $V (run_gates gates; DERIVED rows above)" >> "$S"
cat "$S"
