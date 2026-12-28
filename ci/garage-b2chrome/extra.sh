# B2 identical-frame pair (Garage 28 Dec): SwiftShader, deterministic; one --out dir for all five strips
F="$OUT/frames"; mkdir -p "$F"
node tools/craftshadow_frames.js --out "$F" --hour golden --tag auto --frames 6 --every 15; echo "auto exit $?"
node tools/craftshadow_frames.js --out "$F" --hour golden --tag dial --frames 6 --every 15 --js "(SHADOW_NEAR.S.boxCraftAuto = false, 'dial')"; echo "dial exit $?"
node tools/craftshadow_frames.js --out "$F" --hour golden --tag auto2 --frames 6 --every 15; echo "auto2 exit $?"
node tools/craftshadow_frames.js --out "$F" --hour noon --taxi 1 --tag tauto --frames 6 --every 15; echo "tauto exit $?"
node tools/craftshadow_frames.js --out "$F" --hour noon --taxi 1 --tag tdial --frames 6 --every 15 --js "(SHADOW_NEAR.S.boxCraftAuto = false, 'dial')"; echo "tdial exit $?"
ls -la "$F"
node ../ci/garage-b2chrome/cmp.js "$F"
