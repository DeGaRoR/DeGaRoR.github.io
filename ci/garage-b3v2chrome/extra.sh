# B3 cabin-fold A/B strips (Garage 28 Dec): golden, 8 frames every 15; ON vs OFF (?cabinfold=0) outside and in the cockpit, + an ON/ON control
F="$OUT/frames"; mkdir -p "$F"
node tools/craftshadow_frames.js --out "$F" --hour golden --frames 8 --every 15 --tag on_out; echo "on_out exit $?"
node tools/craftshadow_frames.js --out "$F" --hour golden --frames 8 --every 15 --tag off_out --query cabinfold=0; echo "off_out exit $?"
node tools/craftshadow_frames.js --out "$F" --hour golden --frames 8 --every 15 --tag on_pit --view cockpit; echo "on_pit exit $?"
node tools/craftshadow_frames.js --out "$F" --hour golden --frames 8 --every 15 --tag off_pit --view cockpit --query cabinfold=0; echo "off_pit exit $?"
node tools/craftshadow_frames.js --out "$F" --hour golden --frames 8 --every 15 --tag on_out2; echo "on_out2 exit $?"
ls -la "$F"
node ../ci/garage-b3v2chrome/cmp.js "$F" "on_out:off_out,on_pit:off_pit,on_out:on_out2"
