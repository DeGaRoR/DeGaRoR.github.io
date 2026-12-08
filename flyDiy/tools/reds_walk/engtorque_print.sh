#!/bin/bash
# prints GATE ENGTORQUE's SIGN rows and its verdict (run in flyDiy) - for digest_walk
node tools/_engtorque_check.js 2>&1 | grep -E "SIGN|GATE ENGTORQUE|INERT|SHAFT" | sed 's/[0-9.]* s)//'
