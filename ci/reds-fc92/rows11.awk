# REDS: Garage's 11 FRAMECOST rows (+ stand terrainH) with baseline / now, the plane from the section header ("  cub · ...")
/^  (cub|cessna) · / { split($0, h, " "); plane = h[1] }
{ line = $0; sub(/^ +/, "", line); split(line, f, /  +/) }
f[1] ~ /^boot\/garage:(firstFrame|landing)\/(draws\.total|three\.frustumTests)$/ ||
f[1] == "boot/garage:landing/gl.calls" || f[1] == "boot/garage:restore/three.updateMatrixWorld" ||
f[1] == "boot/garage:firstFrame/bytes.uniforms" || f[1] == "stand/world.terrainH" { printf "%-7s %-46s %10s %10s %s\n", plane, f[1], f[2], f[3], f[4] }
