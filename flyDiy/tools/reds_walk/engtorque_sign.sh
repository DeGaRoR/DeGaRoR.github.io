#!/bin/bash
# GATE ENGTORQUE's swirl verdicts only (PASS/FAIL words, no numbers) - for digest_walk over long ranges
node tools/_engtorque_check.js 2>&1 | grep -E "SIGN swirl" | sed -E 's/ - .*$//'
