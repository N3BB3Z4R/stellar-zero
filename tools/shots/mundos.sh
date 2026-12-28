#!/bin/bash
# Láminas de varios mundos: bash tools/shots/mundos.sh "1 2 3" "200,560" [nivel]
O=tools/shots/out; F=""; for w in $1; do timeout 85 node --no-warnings tools/shots/shots.ts ${3:-0} $2 --mundo $w --tag _m$w --size 1280x720 2>&1 | grep -vE "pieza|trackTime|powerPref|404|Multiple" | cut -c1-240 | head -5 | sed "s/^/m$w /" & for s in ${2//,/ }; do F="$F $O/${3:-0}_${s}_m$w.jpg"; done; done; wait
uv run -q --with pillow python tools/shots/sheet.py $O/sheet.jpg 1600 2 $F
