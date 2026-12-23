cd /workspace/wt/tm/flyDiy; O=../ci/deform-tailmodes
{ for v in base stabfit2 stabfit4 stabfit10; do echo "builds/player/lazair_2026-12-04.json $v lazair_${v} "; echo "builds/player/lazair_2026-12-04.json $v lazair_${v}_hold --hold"; done
  for v in base ringk4 ringk10 stabfit2 stabfit4 stabfit10; do echo "builds/archaeopteryx_2026-11-10.json $v arch_${v} --V=17.8 --watch=536,582"; done; } |
xargs -P 4 -L 1 bash -c 'f=$0; v=$1; n=$2; shift 3; timeout 900 node --max-old-space-size=4096 '$O'/tm_ring.js $f $v "$@" > '$O'/ring/$n.out 2>&1; echo "exit $?" >> '$O'/ring/$n.out'
echo ALLDONE
