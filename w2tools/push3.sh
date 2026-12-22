#!/bin/bash
# push3.sh <id> <out> <base-sha> <srcdir> [extra]: commit <srcdir> as ci/<id>/ on top of <out> (or <base-sha>) with a private index; no worktree used
ID=$1; OUT=$2; BASE=$3; SRC=$4; X=$5; G=/workspace/DeGaRoR.github.io; cd $G
exec 8>${W2S:?}/push3.$ID.lock; flock 8
if git ls-remote --exit-code -q origin refs/heads/$OUT >/dev/null; then git fetch -q origin $OUT; P=$(git rev-parse FETCH_HEAD); else P=$BASE; fi
export GIT_INDEX_FILE=${W2S:?}/idx.$ID; rm -f $GIT_INDEX_FILE
git read-tree $P; git rm -q -r --cached --ignore-unmatch ci/$ID >/dev/null
( cd $SRC && find . -type f | sed 's#^\./##' ) | while read f; do h=$(git hash-object -w "$SRC/$f"); git update-index --add --cacheinfo 100644,$h,ci/$ID/$f; done
T=$(git write-tree); NP=$(tail -n +2 $SRC/summary.txt 2>/dev/null | grep -cE "^(L[0-9]+ +)?\S+ +PASS"); NF=$(tail -n +2 $SRC/summary.txt 2>/dev/null | grep -cE "^(L[0-9]+ +)?\S+ +FAIL"); NV=$(tail -n +2 $SRC/summary.txt 2>/dev/null | grep -cE "^(L[0-9]+ +)?\S+ +NO VERDICT")
H=$(head -1 $SRC/summary.txt 2>/dev/null | grep -oE "PASS [0-9]+ / FAIL [0-9]+ / NO VERDICT [0-9]+"); [ -n "$H" ] && { NP=$(echo "$H"|awk '{print $2}'); NF=$(echo "$H"|awk '{print $5}'); NV=$(echo "$H"|awk '{print $9}'); }
C=$(printf 'CI %s: %s %s pass %s fail %s no-verdict%s\n\n%s\n' "$ID" "${BASE:0:9}" "$NP" "$NF" "$NV" "$X" "${W2FOOT:?}" | git commit-tree $T -p $P)
for i in 1 2 3 4; do git push -q origin $C:refs/heads/$OUT 2>/dev/null && break; sleep $((i*3)); done; rm -f $GIT_INDEX_FILE; echo "$(git rev-parse --short $C) CI $ID$X"
true
