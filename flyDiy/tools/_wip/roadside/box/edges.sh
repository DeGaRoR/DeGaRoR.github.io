O=D:/Dev/_tmp/world/box; cd D:/Dev/_wt/world-mapreds-sw/flyDiy; [ "$(git rev-parse --short=9 HEAD)" = 6f355b2e1 ] || { echo "wrong tree"; exit 1; }
node tools/_simworker_edges_check.js --builds=cessna > $O/edges_cessna.txt 2>&1; echo "cessna exit $? $(date +%T)"
node tools/_simworker_edges_check.js --builds=cub > $O/edges_cub.txt 2>&1; echo "cub exit $? $(date +%T)"
node tools/_simworker_edges_check.js --builds=cub --only=pause,skip,manualAir,manualAirOff --plant=airhand > $O/edges_plant.txt 2>&1; echo "plant exit $? $(date +%T)"
