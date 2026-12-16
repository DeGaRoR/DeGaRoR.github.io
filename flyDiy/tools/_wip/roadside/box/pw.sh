O=D:/Dev/_tmp/world/box
cd D:/Dev/_wt/world-mapreds-stills/flyDiy && bash D:/Dev/_tmp/world/box/build_road.sh
cd D:/Dev/_wt/world-mapreds-roadside/flyDiy; node tools/build.js > $O/pw_build.txt 2>&1; echo "build $?"; node tools/_patchworker_check.js > $O/pw_new.txt 2>&1; echo "new exit $? $(date +%T)"
cd D:/Dev/_wt/world-mapreds-m/flyDiy; node tools/_patchworker_check.js > $O/pw_live.txt 2>&1; echo "live exit $? $(date +%T)"
