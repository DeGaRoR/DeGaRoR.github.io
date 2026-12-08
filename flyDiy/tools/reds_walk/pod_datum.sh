#!/bin/bash
# GATE POD's "datums are the join's" rows only, verdict words (no numbers) - for digest_walk
node tools/_pod_check.js 2>&1 | grep -E "datums are the join" | sed -E 's/ \(zFw.*$//'
