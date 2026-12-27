for n in 10; do echo "## DERIVED list:$n"; node --max-old-space-size=6144 tools/_derived_check.js --planes list:$n; echo "## exit $?"; done
