#!/bin/bash
# Coste por efecto, de uno en uno. bash tools/shots/bench.sh <mundo> "x ssgi ssr sss blur bloom shafts" [q]
for o in $2; do echo "m$1 sin_$o $(timeout 45 node --no-warnings tools/shots/shots.ts 0 215 --q ${3:-2} --mundo $1 --off $o --tag _bench 2>&1 | head -1 | grep -o '"ms":[0-9.]*,"gpu":[0-9.]*')"; done
