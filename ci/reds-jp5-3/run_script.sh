#!/bin/bash
S=/tmp/claude-0/s/667929134728/scratchpad; W=$S/jp53; SHA=8dec759d69ab53a0ca2d5745bd10ef3e4429c302
cd /workspace/DeGaRoR.github.io; git fetch -q origin master; git worktree prune; rm -rf $W; git worktree add -q --detach $W $SHA > $S/jp53_wt.err 2>&1; cd $W || exit 1
echo "HEAD $(git rev-parse HEAD)" > $S/jp53_meta.part; echo "start $(date -u +%FT%TZ)" >> $S/jp53_meta.part
nice -n 5 bash -c 'mkdir -p ci/reds-jp5-3 && cd flyDiy && node tools/join_parity_page.js --only twinFloats --jobs 1 > ../ci/reds-jp5-3/page.log 2>&1; echo "page exit $?" >> ../ci/reds-jp5-3/page.log; cp tools/fixtures/join_parity_page.json ../ci/reds-jp5-3/; git diff --stat > ../ci/reds-jp5-3/diffstat.txt; git checkout -q -- tools/fixtures/join_parity_page.json; echo "END 0" >> ../ci/reds-jp5-3/page.log'
git status --porcelain > $S/jp53_status_after.txt
echo "end $(date -u +%FT%TZ)" >> $S/jp53_meta.part; touch $S/jp53.done
