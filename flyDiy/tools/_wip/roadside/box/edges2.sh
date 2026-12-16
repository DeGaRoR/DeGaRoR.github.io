O=D:/Dev/_tmp/world/box; cd D:/Dev/_wt/world-mapreds-sw/flyDiy; [ "$(git rev-parse --short=9 HEAD)" = 9d7905d31 ] || { echo "wrong tree"; exit 1; }
node tools/build.js > $O/edges2_build.txt 2>&1; echo "build $? - files changed by it: $(git status --short | grep -vc '^??')"
node tools/_simworker_edges_check.js --builds=cessna > $O/edges2_cessna.txt 2>&1; echo "cessna exit $? $(date +%T)"
