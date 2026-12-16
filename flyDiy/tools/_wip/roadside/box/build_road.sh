cd D:/Dev/_wt/world-mapreds-stills/flyDiy && node tools/build.js 2>&1 | tail -4; git status --short | grep -v '^??'
git add dev.html index.html sw.js version.json tools/flight_core.js; git commit -q -m "rev 40 + road border, the kept heights (built), for the pictures only" ; git log -1 --format=%h
