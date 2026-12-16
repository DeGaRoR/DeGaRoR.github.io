O=D:/Dev/_tmp/world/box; cd D:/Dev/_wt/world-mapreds-m/flyDiy; node tools/_obstacle_check_mr.js > $O/obst_live.txt 2>&1; echo "live exit $?"
cd D:/Dev/_wt/world-mapreds-cars2/flyDiy; node tools/build.js > $O/cars_build.txt 2>&1; echo "build $?"; node tools/_obstacle_check.js > $O/obst_new.txt 2>&1; echo "new exit $?"
node --max-old-space-size=6000 tools/_wip/page_obst.js > $O/page_obst.txt 2>&1; echo "page exit $? $(date +%T)"
