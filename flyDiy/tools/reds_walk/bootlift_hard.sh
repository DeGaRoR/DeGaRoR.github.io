#!/bin/bash
# REDS walk printer: GATE BOOTLIFT's 'hard' row, the verdict word only (ok/FAIL) - no virtual-second count, no fail list
node tools/_bootlift_check.js --only hard | grep "hard: hard = 1 ms" | awk '{print $1}'
