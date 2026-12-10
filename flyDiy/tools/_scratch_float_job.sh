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
 listed|chooser) $N tools/_scratch_float_fleet.js --part=$1 --fix --fly ;;
esac
echo "JOB END $1"
