#!/bin/bash
# SCRATCH, never for master. The float-switch runs as cloud jobs: bash tools/_scratch_float_job.sh rows|listed|chooser   (from flyDiy/)
N="node --max-old-space-size=4096"; D=/tmp/floatspecs; mkdir -p $D
S="$N tools/_scratch_float_switch.js --norest --dump=$D --tmax=60"
case $1 in
 rows)
  $S --only=B,B+edo1320,B+fltPreset,B+propPitch
  $N tools/_scratch_float_tow.js --spec=$D/B+edo1320.json,$D/B+fltPreset.json,$D/B.json --kg=590
  $S --kg=590 --only=B+edo1320+rotax,B+propPitch,B+2100+seaprop,B+wip1450+seaprop
  $S --kg=590 --only=B+edo1320+seaprop --hump=60 --back=0.15
  $S --kg=570 --only=B+propPitch,B+edo1320+seaprop
  $S --only=B+climb,B+2100,B+2100+seaprop,B+fwd.15,B+aft.15,B+inc+2,B+inc-2
  $S --only=T-engPreset,T-propPitch,T-fltPreset,B+stSpan,B+wgVG,B+wgCons
  $N tools/_scratch_float_switch.js --only=cub-chooser --tmax=60 ;;
 tow)
  # EDO 1320 first, then the two floats that fly well (the control), then the size check, then the other two. Trim 11.7: what the pilot held, stuck at 590 kg
  $S --tmax=1 --only=B+edo1320,pa18_floats,cessna_floats,B+fltPreset,B
  T="$N tools/_scratch_float_tow.js --cv=2.5,3,3.25,3.5,3.75,4 --trim=4,6,8,10,11.7,14"
  $T --spec=$D/B+edo1320.json@590
  $T --spec=$D/pa18_floats.json@own,$D/cessna_floats.json@own,$D/pa18_floats.json@C1.25,$D/cessna_floats.json@C1.25
  $T --spec=$D/B+edo1320.json@590@B*1.05,$D/B+edo1320.json@590@B*0.95,$D/B+edo1320.json@590@L*1.05,$D/B+edo1320.json@590@L*0.95
  $T --spec=$D/B+fltPreset.json@590,$D/B.json@590,$D/B+edo1320.json@C0.9,$D/B+edo1320.json@C1.8 ;;
 listed|chooser) $N tools/_scratch_float_fleet.js --part=$1 --fix --fly ;;
esac
echo "JOB END $1"
