#!/bin/bash
# REDS walk printer: GATE FREIGHT's outcome word only - the 'at' crash (the drum on the crate refused, line ~453), else the gate's own verdict
node tools/_freight_check.js 2>&1 | grep -oE "reading 'at'|GATE FREIGHT: (PASS|FAIL)" | head -1
