O=D:/Dev/_tmp/world/box; cd D:/Dev/_wt/world-mapreds-cars2/flyDiy; node tools/_obstacle_check.js > $O/obst_new2.txt 2>&1; echo "gate exit $?"; node tools/build.js > /dev/null 2>&1; echo "build $?"
node --max-old-space-size=6000 tools/_wip/page_obst.js > $O/page_obst2.txt 2>&1; echo "page exit $? $(date +%T)"
